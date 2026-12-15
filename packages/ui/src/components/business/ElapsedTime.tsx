'use client'

import { useFormat } from '../../i18n/use-format'
import type { StatusTone } from '../../types/dialog-header'
import { STATUS_TONE_BADGE } from '../../utils/color-presets'
import { cn } from '../../utils/cn'
import { useClock } from './clock'

export interface ElapsedTimeThreshold {
  /** From this many minutes on, the pill takes `tone`. */
  afterMinutes: number
  tone: StatusTone
}

export interface ElapsedTimeProps {
  /** When it started: a Date or an ISO string. Invalid: renders nothing. */
  since: Date | string
  /** The highest `afterMinutes` that has passed wins; below all of them the pill is `neutral`. */
  thresholds?: readonly ElapsedTimeThreshold[]
  className?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

// ponytail: same units in en, pt-BR and es ("min", "h", "d"), so no i18n messages.
function formatElapsed(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ${pad(minutes % 60)}`
  return `${Math.floor(hours / 24)} d ${hours % 24} h`
}

function toneFor(minutes: number, thresholds: readonly ElapsedTimeThreshold[]): StatusTone {
  let best: ElapsedTimeThreshold | undefined
  for (const t of thresholds) {
    if (minutes >= t.afterMinutes && (!best || t.afterMinutes > best.afterMinutes)) best = t
  }
  return best?.tone ?? 'neutral'
}

/**
 * A small pill with the time since `since` ("7 min", "1 h 05", "2 d 3 h"), colored by
 * `thresholds`. Every ElapsedTime on the page shares one clock and re-renders once a minute.
 */
export function ElapsedTime({ since, thresholds = [], className }: ElapsedTimeProps) {
  const format = useFormat()
  const start = (since instanceof Date ? since : new Date(since)).getTime()
  // Whole minutes since `start`; a start in the future (clock skew) counts as 0.
  const minutes = useClock(() => Math.max(0, Math.floor((Date.now() - start) / 60_000)))
  if (Number.isNaN(start)) return null

  const tone = toneFor(minutes, thresholds)
  return (
    <time
      dateTime={new Date(start).toISOString()}
      title={format.dateTime(start)}
      data-tone={tone}
      suppressHydrationWarning
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums',
        STATUS_TONE_BADGE[tone],
        className
      )}
    >
      {formatElapsed(minutes)}
    </time>
  )
}
