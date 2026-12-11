import { WS_PATH, parseServerEvent, type ServerEvent, type ServerEventName, type ServerEventOf } from '@app/keys'

export type RealtimeStatus = 'closed' | 'connecting' | 'open'

type Listener = (event: ServerEvent) => void
type StatusListener = (status: RealtimeStatus) => void

// Один WebSocket на вкладку: ленивый коннект, переподключение с backoff,
// валидация событий по контракту из @app/keys.
class RealtimeClient {
  private socket: WebSocket | null = null
  private status: RealtimeStatus = 'closed'
  private attempts = 0
  private timer: ReturnType<typeof setTimeout> | null = null
  private listeners = new Map<ServerEventName, Set<Listener>>()
  private statusListeners = new Set<StatusListener>()

  on<K extends ServerEventName>({ type, listener }: { type: K; listener: (event: ServerEventOf<K>) => void }) {
    const set = this.listeners.get(type) ?? new Set<Listener>()
    set.add(listener as Listener)
    this.listeners.set(type, set)
    this.connect()
    return () => {
      set.delete(listener as Listener)
    }
  }

  onStatus(listener: StatusListener) {
    this.statusListeners.add(listener)
    listener(this.status)
    return () => {
      this.statusListeners.delete(listener)
    }
  }

  connect() {
    if (this.socket) return
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const socket = new WebSocket(`${protocol}://${window.location.host}${WS_PATH}`)
    this.socket = socket
    this.setStatus('connecting')
    socket.onopen = () => {
      this.attempts = 0
      this.setStatus('open')
    }
    socket.onmessage = (e) => this.dispatch(e.data)
    socket.onerror = () => socket.close()
    socket.onclose = () => {
      if (this.socket === socket) this.socket = null
      this.setStatus('closed')
      this.scheduleReconnect()
    }
  }

  private dispatch(raw: unknown) {
    let event: ServerEvent
    try {
      event = parseServerEvent(JSON.parse(String(raw)))
    } catch {
      return
    }
    this.listeners.get(event.type)?.forEach((listener) => listener(event))
  }

  private setStatus(status: RealtimeStatus) {
    if (this.status === status) return
    this.status = status
    this.statusListeners.forEach((listener) => listener(status))
  }

  private scheduleReconnect() {
    if (this.timer) return
    const delay = Math.min(1000 * 2 ** this.attempts, 15_000)
    this.attempts += 1
    this.timer = setTimeout(() => {
      this.timer = null
      this.connect()
    }, delay)
  }
}

export const realtimeClient = new RealtimeClient()
