'use client'

import { useSyncExternalStore } from 'react'

// One 1 s interval for the whole page, running only while something is subscribed.
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

function subscribe(listener: () => void) {
  listeners.add(listener)
  timer ??= setInterval(() => listeners.forEach(l => l()), 1000)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && timer !== undefined) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/**
 * Reads the shared clock. `read` turns `Date.now()` into a bucket (a number that only changes when
 * the display must), so React re-renders a component only when its bucket changes. The server
 * snapshot is the same `read`: the server renders a real value, and the element holding it takes
 * `suppressHydrationWarning` (the client may be a tick ahead).
 */
export function useClock(read: () => number): number {
  return useSyncExternalStore(subscribe, read, read)
}
