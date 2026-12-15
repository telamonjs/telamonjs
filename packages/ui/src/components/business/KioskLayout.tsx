'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '../../utils/cn'

export interface KioskLayoutProps {
  children?: ReactNode
  /** Seconds without a touch, click or key before `onIdle`. Needs `onIdle` too. */
  idleTimeoutSeconds?: number
  /** Called once when the kiosk goes idle; the next interaction re-arms the timer. */
  onIdle?: () => void
  className?: string
}

const ACTIVITY = ['pointerdown', 'keydown', 'touchstart'] as const
const LISTENER = { capture: true, passive: true } as const

/**
 * A full-screen, shell-less layout for a touch kiosk: larger text, no text selection or context
 * menu, and buttons and links at least 64px tall and wide. With `idleTimeoutSeconds` and `onIdle`,
 * `onIdle` runs after that long without input (anywhere in the document, dialogs included).
 */
export function KioskLayout({ children, idleTimeoutSeconds, onIdle, className }: KioskLayoutProps) {
  const onIdleRef = useRef(onIdle)
  useEffect(() => {
    onIdleRef.current = onIdle
  })

  const timeoutMs = onIdle && idleTimeoutSeconds && idleTimeoutSeconds > 0 ? idleTimeoutSeconds * 1000 : 0
  useEffect(() => {
    if (!timeoutMs) return
    let timer: ReturnType<typeof setTimeout> | undefined
    // One timer, restarted by every interaction; after it fires, only an interaction re-arms it.
    const arm = () => {
      clearTimeout(timer)
      timer = setTimeout(() => onIdleRef.current?.(), timeoutMs)
    }
    arm()
    for (const type of ACTIVITY) document.addEventListener(type, arm, LISTENER)
    return () => {
      clearTimeout(timer)
      for (const type of ACTIVITY) document.removeEventListener(type, arm, LISTENER)
    }
  }, [timeoutMs])

  return (
    <div
      onContextMenu={e => e.preventDefault()}
      className={cn(
        'min-h-dvh w-full select-none touch-manipulation bg-background text-xl text-foreground',
        // Touch targets: inline links ignore min-height, so give them block/flex display to honor it.
        '[&_a]:min-h-16 [&_a]:min-w-16 [&_button]:min-h-16 [&_button]:min-w-16',
        className
      )}
    >
      {children}
    </div>
  )
}
