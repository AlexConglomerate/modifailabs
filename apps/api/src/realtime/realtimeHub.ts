import type { Server } from 'node:http'
import { randomUUID } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { WS_PATH, serverEvent, type ServerEvent } from '@app/keys'
import { logger } from '../logger'

// Публичный контракт хаба (как realtime/realtimeHub.ts в Bany). Отличие: входа на сайт нет,
// поэтому нет реестра по userId — хаб рассылает событие всем открытым вкладкам.
export interface Realtime {
  attach(args: { server: Server }): void
  broadcast(args: { event: ServerEvent }): void
}

class RealtimeHub implements Realtime {
  private wss = new WebSocketServer({ noServer: true })
  private sockets = new Set<WebSocket>()

  attach({ server }: { server: Server }) {
    server.on('upgrade', (req, socket, head) => {
      const url = new URL(req.url ?? '', 'http://localhost')
      if (url.pathname !== WS_PATH) {
        socket.destroy()
        return
      }
      this.wss.handleUpgrade(req, socket, head, (ws) => this.register({ socket: ws }))
    })
    logger.info({ path: WS_PATH }, 'realtime hub attached')
  }

  private register({ socket }: { socket: WebSocket }) {
    this.sockets.add(socket)
    this.deliver({ socket, event: serverEvent({ type: 'connection:ready', payload: { connectionId: randomUUID() } }) })
    socket.on('error', (error) => logger.warn({ error }, 'ws connection error'))
    socket.on('close', () => this.sockets.delete(socket))
  }

  broadcast({ event }: { event: ServerEvent }) {
    for (const socket of this.sockets) this.deliver({ socket, event })
  }

  private deliver({ socket, event }: { socket: WebSocket; event: ServerEvent }) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event))
  }
}

export const realtimeHub: Realtime = new RealtimeHub()

/** Для песочницы проверок и тестов: события никуда не уходят. */
export const silentRealtime: Realtime = { attach: () => {}, broadcast: () => {} }
