import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { ServerEventName, ServerEventOf } from '@app/keys'
import { realtimeClient } from './realtimeClient'

/** Подписка на WS-событие; handler держится в ref, подписка не пересоздаётся. */
export function useRealtimeEvent<K extends ServerEventName>(type: K, handler: (event: ServerEventOf<K>) => void) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => realtimeClient.on({ type, listener: (event) => ref.current(event) }), [type])
}

/** Поднимает сокет и после переподключения перечитывает все запросы (события за разрыв потеряны). */
export function RealtimeSync() {
  const queryClient = useQueryClient()
  useEffect(() => {
    realtimeClient.connect()
    let openedBefore = false
    return realtimeClient.onStatus((status) => {
      if (status !== 'open') return
      if (openedBefore) void queryClient.invalidateQueries()
      openedBefore = true
    })
  }, [queryClient])
  return null
}
