'use client'

import { useEffect, useRef } from 'react'
import { useTelamonjsT } from '../../i18n/use-t'
import { cn } from '../../utils/cn'
import { useClock } from './clock'

export interface CountdownProps {
  /** When it ends: a Date or an ISO string. Invalid: renders nothing. */
  until: Date | string
  /** Called once per `until` when the countdown reaches zero (or on mount, if already past it). */
  onExpire?: () => void
  className?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** `mm:ss` under an hour, `h:mm:ss` from one hour on. */
function formatRemaining(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const mmss = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`
  return h > 0 ? `${h}:${mmss}` : mmss
}

/**
 * A ticking `mm:ss` countdown to `until`, then the expired text. The visible text is a
 * `role="timer"`; a visually hidden polite live region announces only the milestones (each whole
 * minute, 30 s, 10 s and expiry). Every Countdown on the page shares one 1 s clock.
 */
export function Countdown({ until, onExpire, className }: CountdownProps) {
  const t = useTelamonjsT()
  const end = (until instanceof Date ? until : new Date(until)).getTime()
  // Whole seconds left, rounded up so 00:01 shows until the very end; 0 once expired.
  const seconds = useClock(() => Math.max(0, Math.ceil((end - Date.now()) / 1000)))
  const expired = seconds === 0

  const onExpireRef = useRef(onExpire)
  useEffect(() => {
    onExpireRef.current = onExpire
  })
  const firedFor = useRef<number | null>(null)
  useEffect(() => {
    if (!expired || Number.isNaN(end) || firedFor.current === end) return
    firedFor.current = end
    onExpireRef.current?.()
  }, [expired, end])

  if (Number.isNaN(end)) return null

  const text = expired ? t('business.countdown.expired') : formatRemaining(seconds)
  // The last milestone passed: whole minutes while >= 1 min, then 30 s, then 10 s.
  const announcement = expired
    ? t('business.countdown.expired')
    : seconds > 30
      ? t('business.countdown.minutesLeft', { count: Math.ceil(seconds / 60) })
      : t('business.countdown.secondsLeft', { count: seconds > 10 ? 30 : 10 })

  return (
    <span className={cn('tabular-nums', className)}>
      <span role='timer' suppressHydrationWarning>
        {text}
      </span>
      <span className='sr-only' aria-live='polite' suppressHydrationWarning>
        {announcement}
      </span>
    </span>
  )
}
