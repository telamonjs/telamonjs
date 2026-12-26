'use client'

import { useMemo, useRef, useState } from 'react'
import { useHoverPopover } from '../../hooks/use-hover-popover'
import {
  format,
  subHours,
  subDays,
  differenceInHours,
  differenceInDays
} from 'date-fns'
import { cn } from '../../utils/cn'
import { Calendar as CalendarIcon, ChevronsUpDown, Clock as ClockIcon } from 'lucide-react'
import { Button } from '../../ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { useTelamonjsT } from '../../i18n/use-t'
import { useDateFnsLocale } from '../../i18n/use-date-fns-locale'
import { isoFromDate } from '../../hooks/url-filters'
import { firstMonth, toDate, toDays, toWall, type RangeDraft } from './day-range'
import { RangeCalendar, RangeTimes } from './RangeCalendar'
import { useRangeHint } from './use-range-text'

// ============================================================================
// Types
// ============================================================================

export interface DateRange {
  start: Date
  end: Date | null
}

export interface DateRangeLabels {
  startTime: string
  endTime: string
  now: string
}

export interface DateRangePickerDialogProps {
  /** Instants, shown in the browser's local time */
  value: DateRange
  /** Called on close when something changed; a choice left halfway, or that does not fit, is discarded */
  onChange: (range: DateRange) => void
  minDate?: Date
  maxDate?: Date
  /** Longest period, in days of 24 hours (default 7). Longer ones cannot be chosen */
  maxDays?: number
  labels?: Partial<DateRangeLabels>
}

// ============================================================================
// Presets
// ============================================================================

type PresetKey = '6h' | '12h' | '24h' | '3d' | '7d'

const PRESETS: Array<{
  key: PresetKey
  label: string
  getRange: () => DateRange
}> = [
  {
    key: '6h',
    label: '6h',
    getRange: () => ({ start: subHours(new Date(), 6), end: new Date() })
  },
  {
    key: '12h',
    label: '12h',
    getRange: () => ({ start: subHours(new Date(), 12), end: new Date() })
  },
  {
    key: '24h',
    label: '24h',
    getRange: () => ({ start: subHours(new Date(), 24), end: new Date() })
  },
  {
    key: '3d',
    label: '3d',
    getRange: () => ({ start: subDays(new Date(), 3), end: new Date() })
  },
  {
    key: '7d',
    label: '7d',
    getRange: () => ({ start: subDays(new Date(), 7), end: new Date() })
  }
]

const presetHours = (preset: (typeof PRESETS)[number]) => {
  const { start, end } = preset.getRange()
  return end ? differenceInHours(end, start) : 0
}

function getActivePreset(range: DateRange): PresetKey | null {
  if (!range.end) return null
  const now = new Date()
  const diffH = (now.getTime() - range.start.getTime()) / (1000 * 60 * 60)
  const endDiffMin = Math.abs(now.getTime() - range.end.getTime()) / (1000 * 60)
  if (endDiffMin > 5) return null
  if (Math.abs(diffH - 6) < 0.5) return '6h'
  if (Math.abs(diffH - 12) < 0.5) return '12h'
  if (Math.abs(diffH - 24) < 1) return '24h'
  if (Math.abs(diffH - 72) < 2) return '3d'
  if (Math.abs(diffH - 168) < 6) return '7d'
  return null
}

// ============================================================================
// Helpers
// ============================================================================

function formatDuration(start: Date, end: Date | null): string {
  if (!end) return '--'
  const hours = differenceInHours(end, start)
  if (hours < 24) return `${hours}h`
  const days = differenceInDays(end, start)
  const remainingHours = hours - days * 24
  if (remainingHours === 0) return `${days}d`
  return `${days}d ${remainingHours}h`
}

// ============================================================================
// Component
// ============================================================================

export function DateRangePickerDialog({
  value,
  onChange,
  minDate,
  maxDate,
  maxDays = 7,
  labels: labelsProp
}: DateRangePickerDialogProps) {
  const t = useTelamonjsT()
  const dateFnsLocale = useDateFnsLocale()
  const defaultLabels: DateRangeLabels = {
    startTime: t('pickers.start'),
    endTime: t('pickers.end'),
    now: t('pickers.now'),
  }
  const labels = { ...defaultLabels, ...labelsProp }

  const limits = { min: toWall(minDate), max: toWall(maxDate), maxDays, withTime: true }
  const rangeHint = useRangeHint()

  /** The choice in progress; `null` until something is touched */
  const [draft, setDraft] = useState<RangeDraft | null>(null)
  const [opened, setOpened] = useState<RangeDraft>({})
  const [month, setMonth] = useState(value.start)
  const openRef = useRef(false)
  const byPresetRef = useRef(false)
  const shown = draft ?? opened
  const hint = rangeHint(shown, limits)
  const draftStart = toDate(shown.from) ?? value.start
  const draftEnd = toDate(shown.to) ?? value.start
  // Halfway, or with hours that do not fit: closing discards it
  const unfinished = draft !== null && hint !== undefined

  const duration = useMemo(
    () => formatDuration(value.start, value.end),
    [value.start, value.end]
  )
  const activePreset = getActivePreset(value)

  const handleOpenStateChange = (nextOpen: boolean) => {
    if (nextOpen === openRef.current) return // the pointer coming back asks to open again
    openRef.current = nextOpen
    if (nextOpen) {
      byPresetRef.current = false
      const current = toDays({ from: value.start, to: value.end ?? new Date() }, true)
      setOpened(current)
      setMonth(firstMonth(current, current.to as string, 1))
    } else if (draft && !unfinished && !byPresetRef.current) {
      const from = toDate(draft.from)
      const to = toDate(draft.to)
      if (from && to) onChange({ start: from, end: to })
    }
    setDraft(null)
  }

  const { open, setOpen, triggerProps, contentProps } = useHoverPopover({
    onOpenChange: handleOpenStateChange,
    keepOpen: () => unfinished
  })

  const handlePresetClick = (preset: (typeof PRESETS)[number]) => {
    byPresetRef.current = true
    onChange(preset.getRange())
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          {...triggerProps}
          className={cn(
            'h-10 md:h-8 justify-between gap-2 text-xs font-medium min-w-[280px] max-w-[400px]'
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-blue-600" />
          <span
            className="truncate flex-1 text-left tabular-nums"
            suppressHydrationWarning
          >
            {format(value.start, 'dd MMM HH:mm', { locale: dateFnsLocale })}
            {' → '}
            {value.end
              ? format(value.end, 'dd MMM HH:mm', { locale: dateFnsLocale })
              : labels.now}
          </span>
          {duration !== '--' && (
            <span className="shrink-0 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 px-1.5 py-0.5 text-[10px] font-semibold">
              {duration}
            </span>
          )}
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        className="max-h-[var(--radix-popover-content-available-height)] w-[342px] max-w-[calc(100vw-1rem)] overflow-y-auto p-0"
        align="start"
        collisionPadding={8}
        {...contentProps}
      >
        <div className="p-3 space-y-3 select-none">
          {/* Presets */}
          <div className="flex gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => handlePresetClick(preset)}
                aria-pressed={activePreset === preset.key}
                // +1: a daylight saving change inside the period
                disabled={presetHours(preset) > maxDays * 24 + 1}
                className={cn(
                  'flex-1 h-7 rounded-md text-xs font-medium transition-colors',
                  activePreset === preset.key
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted hover:bg-accent text-muted-foreground hover:text-foreground',
                  'disabled:pointer-events-none disabled:opacity-50'
                )}
                data-testid={`date-range-preset-${preset.key}`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="h-px bg-border" />

          {/* min-h keeps the hours in place from a 5 to a 6 week month */}
          <div className="min-h-[296px]">
            <RangeCalendar
              {...limits}
              draft={shown}
              today={isoFromDate(new Date()) as string}
              months={1}
              month={month}
              onMonthChange={setMonth}
              onDraftChange={setDraft}
            />
          </div>

          <div className="h-px bg-border" />

          <RangeTimes draft={shown} onDraftChange={setDraft} labels={labels} />

          {/* Summary footer */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1 border-t">
            <ClockIcon className="h-3 w-3 shrink-0" />
            <span
              className="tabular-nums"
              aria-live="polite"
              suppressHydrationWarning
            >
              {hint ??
                `${format(draftStart, 'dd/MM HH:mm')} → ${format(draftEnd, 'dd/MM HH:mm')}`}
            </span>
            {!hint && (
              <span className="ml-auto font-medium text-foreground">
                ({formatDuration(draftStart, draftEnd)})
              </span>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
