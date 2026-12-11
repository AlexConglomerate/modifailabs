import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { RPCHandler } from '@orpc/server/node'
import { webhookCallback, type Bot } from 'grammy'
import type { MikroORM } from '@mikro-orm/postgresql'
import { keys } from '@app/keys'
import type { InjectorOverrides } from './container'
import { logger } from './logger'
import { realtimeHub } from './realtime/realtimeHub'
import { router } from './router'
import { serveStatic } from './staticFiles'

// Один HTTP-процесс: /rpc (oRPC), /ws (realtime), POST вебхука Telegram, /health, статика web.
export const createHttpServer = ({ orm, overrides, webhook }: {
  orm: MikroORM
  overrides?: InjectorOverrides
  webhook?: { bot: Bot; secret: string }
}) => {
  const rpc = new RPCHandler(router)
  const onWebhook = webhook
    ? webhookCallback(webhook.bot, 'http', { secretToken: webhook.secret, onTimeout: 'return', timeoutMilliseconds: 9_000 })
    : null

  const handler = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    try {
      if (url.pathname === '/health') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ok: true }))
        return
      }
      if (url.pathname.startsWith('/rpc')) {
        const { matched } = await rpc.handle(req, res, { prefix: '/rpc', context: { orm, overrides } })
        if (!matched) {
          res.writeHead(404)
          res.end('Not found')
        }
        return
      }
      if (url.pathname === keys.telegram.webhookPath && req.method === 'POST') {
        if (!onWebhook) {
          res.writeHead(404)
          res.end()
          return
        }
        await onWebhook(req, res)
        return
      }
      await serveStatic({ req, res })
    } catch (error) {
      logger.error({ error, path: url.pathname }, 'http handler failed')
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  }

  const server = createServer((req, res) => void handler(req, res))
  realtimeHub.attach({ server })
  return server
}
