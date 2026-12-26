'use client'

import { useId, useState } from 'react'
import { useTimeZone } from 'next-intl'
import { Button } from '../../ui/button'
import { cn } from '../../utils'
import { todayIn } from '../../hooks/url-filters'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import {
  firstMonth,
  rangeProblem,
  resolvePreset,
  sameRange,
  toDate,
  toDays,
  toWall,
  type DateRange,
  type DateRangePreset,
  type DateRangePresetId,
  type DayRange,
  type RangeDraft,
} from '../pickers/day-range'
import { RangeCalendar, RangeTimes } from '../pickers/RangeCalendar'
import { useRangeHint, useRangeText } from '../pickers/use-range-text'

const PRESET_LABEL = {
  today: 'common.today',
  yesterday: 'common.yesterday',
  last7Days: 'pickers.last7Days',
  last30Days: 'pickers.last30Days',
  thisMonth: 'pickers.thisMonth',
  lastMonth: 'pickers.lastMonth',
  last3Months: 'pickers.last3Months',
  allTime: 'pickers.allTime',
} as const satisfies Record<DateRangePresetId, string>

const DEFAULT_PRESETS: readonly DateRangePresetId[] = ['last7Days', 'last30Days', 'thisMonth', 'lastMonth']

export interface DateRangeCalendarProps {
  /** The period: `Date`s (read with the browser's local getters) or `YYYY-MM-DD` strings. */
  value?: DateRange | DayRange
  /**
   * The period was applied. The first argument has `Date`s (local midnight, or the chosen hour with
   * `withTime`); the second has the same period as `YYYY-MM-DD` (`YYYY-MM-DDTHH:mm` with `withTime`),
   * which no time zone can move. "All time" is a range without ends.
   */
  onChange?: (range: DateRange, days: DayRange) => void
  /**
   * Shortcuts, in this order: names the library computes in the provider's time zone (`'today'`,
   * `'last7Days'`, `'allTime'`...) or your own (`{ label, value }`, where `value` may be a function
   * of today). `[]` hides them. Default: 7 days, 30 days, this month, last month.
   * One that does not fit the limits is disabled.
   */
  presets?: readonly (DateRangePresetId | DateRangePreset)[]
  /** First day that can be chosen (`Date` or `YYYY-MM-DD`). */
  minDate?: Date | string
  /** Last day that can be chosen (`Date` or `YYYY-MM-DD`). */
  maxDate?: Date | string
  /** Longest period, in days (both ends count). After the first click the days too far away are disabled. */
  maxDays?: number
  /** Apply only with the "Apply" button, next to "Cancel" (default: the second click or a shortcut applies). */
  confirm?: boolean
  /** Choose the hours too. Implies `confirm`. */
  withTime?: boolean
  /** Months side by side. Default 1; with 2 the shortcuts go to the side. */
  numberOfMonths?: 1 | 2
  /** "Cancel" was pressed (`confirm`). The choice in progress is already discarded. */
  onCancel?: () => void
  disabled?: boolean
  className?: string
}

/**
 * Calendar to choose a period, to embed in any panel: two clicks in any order, shortcuts, limits,
 * hours. Nothing is applied halfway. `DateRangePicker` is this inside a popover.
 * Guide: apps/docs/content/docs/components/date-range.mdx
 */
export function DateRangeCalendar({
  value,
  onChange,
  presets = DEFAULT_PRESETS,
  minDate,
  maxDate,
  maxDays,
  confirm = false,
  withTime = false,
  numberOfMonths = 1,
  onCancel,
  disabled,
  className,
}: DateRangeCalendarProps) {
  const t = useTelamonjsT()
  const text = useText()
  const rangeText = useRangeText()
  const hint = useRangeHint()
  const labelId = useId()
  // Computed on each render (cheap): "today" follows the clock while the page stays open
  const timeZone = useTimeZone() ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = todayIn(timeZone)
  const min = toWall(minDate)
  const limits = { min, max: toWall(maxDate), maxDays, withTime }
  const needsApply = confirm || withTime
  const wide = numberOfMonths === 2

  const applied = toDays(value, withTime)
  /** The choice in progress; `null` shows `value` */
  const [draft, setDraft] = useState<RangeDraft | null>(null)
  const [month, setMonth] = useState(() => firstMonth(applied, today, numberOfMonths, min))
  const [seen, setSeen] = useState(applied)
  if (!sameRange(seen, applied)) {
    setSeen(applied)
    setDraft(null)
    setMonth(firstMonth(applied, today, numberOfMonths, min))
  }
  const shown: RangeDraft = draft ?? applied

  const apply = (range: RangeDraft) => {
    setDraft(null)
    onChange?.(range.dates ?? { from: toDate(range.from), to: toDate(range.to) }, { from: range.from, to: range.to })
  }
  const choose = (range: RangeDraft) => {
    if (needsApply || range.picking) setDraft(range)
    else apply(range)
  }
  const status = hint(shown, limits)

  return (
    <div className={cn('flex min-w-0', wide ? 'flex-row' : 'flex-col', className)} data-testid='date-range-calendar'>
      {presets.length > 0 && (
        <div
          role='group'
          aria-labelledby={labelId}
          className={cn('flex gap-1', wide ? 'w-40 shrink-0 flex-col border-r p-3' : 'flex-wrap border-b p-2')}
        >
          <p id={labelId} className={wide ? 'mb-1 px-3 text-xs font-semibold text-muted-foreground' : 'sr-only'}>
            {t('pickers.periods')}
          </p>
          {presets.map(preset => {
            const label = typeof preset === 'string' ? t(PRESET_LABEL[preset]) : (text(preset.label) ?? '')
            const range = resolvePreset(preset, timeZone, withTime)
            const active = !shown.picking && sameRange(range, shown)
            return (
              <Button
                key={typeof preset === 'string' ? preset : label}
                type='button'
                variant='ghost'
                size='sm'
                aria-pressed={active}
                disabled={disabled || rangeProblem(range, limits) !== undefined}
                className={cn('justify-start', active && 'bg-primary/15 font-semibold hover:bg-primary/20')}
                data-testid={`date-range-preset-${label}`}
                onClick={() => {
                  // Again now: the page may be open since yesterday
                  const now = resolvePreset(preset, timeZone, withTime)
                  setMonth(firstMonth(now, todayIn(timeZone), numberOfMonths, min))
                  choose(now)
                }}
              >
                {label}
              </Button>
            )
          })}
        </div>
      )}
      <div className={cn('min-w-0 space-y-3 p-3', wide && 'w-[33.5rem]')}>
        <RangeCalendar
          {...limits}
          draft={shown}
          today={today}
          months={numberOfMonths}
          month={month}
          onMonthChange={setMonth}
          onDraftChange={choose}
          disabled={disabled}
        />
        {withTime && !disabled && <RangeTimes draft={shown} onDraftChange={choose} />}
        <div className='flex min-h-5 flex-wrap items-center justify-end gap-2'>
          <p aria-live='polite' className='mr-auto text-xs text-muted-foreground'>
            {status ?? rangeText(shown)}
          </p>
          {needsApply && (
            <>
              <Button
                type='button'
                variant='outline'
                size='sm'
                data-testid='date-range-cancel'
                onClick={() => {
                  setDraft(null)
                  setMonth(firstMonth(applied, today, numberOfMonths, min))
                  onCancel?.()
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type='button'
                size='sm'
                data-testid='date-range-apply'
                disabled={disabled || shown.picking || rangeProblem(shown, limits) !== undefined}
                onClick={() => apply(shown)}
              >
                {t('common.apply')}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
