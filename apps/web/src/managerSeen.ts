import { useSyncExternalStore } from 'react'

// «Новое» в разделе «Менеджеру» = создано после последнего визита на /manager.
const KEY = 'managerSeenAt'
const listeners = new Set<() => void>()

const read = (): number => Number(localStorage.getItem(KEY) ?? 0)

export const markManagerSeen = () => {
  localStorage.setItem(KEY, String(Date.now()))
  listeners.forEach((l) => l())
}

export const useManagerSeenAt = (): number =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    },
    read,
  )
