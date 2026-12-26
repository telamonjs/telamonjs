/**
 * DateRangePicker Component
 *
 * A period in a popover: shortcuts and a calendar. The first click starts the period, the second
 * closes it (in any order) and applies it; closing halfway discards the choice.
 *
 * @example
 * <DateRangePicker
 *   value={{ from: '2026-03-02', to: '2026-03-08' }}
 *   onChange={(_dates, days) => setPeriod(days)}
 *   presets={['today', 'last7Days', 'thisMonth', 'allTime']}
 *   maxDays={366}
 * />
 */

'use client'

import { useState } from 'react'
import { useTimeZone } from 'next-intl'
import { CalendarIcon, X } from 'lucide-react'
import { Button } from '../../ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { cn } from '../../utils'
import { useMediaQuery } from '../../hooks/use-mobile'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import type { I18nText } from '../../i18n/msg'
import { resolvePreset, sameRange, toDays, type DateRange, type DayRange } from '../pickers/day-range'
import { DEFAULT_PRESETS, usePresetLabel, useRangeText } from '../pickers/use-range-text'
import { DateRangeCalendar, type DateRangeCalendarProps } from './DateRangeCalendar'

export type { DateRange, DateRangePreset, DateRangePresetId, DayRange } from '../pickers/day-range'

export interface DateRangePickerProps extends Omit<DateRangeCalendarProps, 'onCancel'> {
  /** Placeholder text */
  placeholder?: string
  /** Name shown before the period, for a toolbar: "Period: 03/02/2026 - 03/08/2026" */
  label?: I18nText
  /** Show the name of the shortcut instead of its days while the period is one ("Today", "Last 7 days") */
  showPresetName?: boolean
  /** Show the X that clears the period (default `true`). Turn it off where a period is mandatory. */
  clearable?: boolean
  /** Class name for the container */
  className?: string
  /** Class name for the button */
  triggerClassName?: string
  /** Error message */
  error?: string
  id?: string
  /** Name of the field; the button is announced as "name: period" */
  'aria-label'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

export function DateRangePicker(props: DateRangePickerProps) {
  const {
    value,
    onChange,
    placeholder,
    label,
    showPresetName = false,
    clearable = true,
    disabled = false,
    numberOfMonths,
    className,
    triggerClassName,
    error,
    id,
    'aria-label': ariaLabel,
    'aria-describedby': describedBy,
    'aria-invalid': invalid,
    ...calendar
  } = props
  const t = useTelamonjsT()
  const text = useText()
  const rangeText = useRangeText()
  const presetLabel = usePresetLabel()
  // Read here, not in the popover: it must be settled when the calendar picks its first month
  const roomForTwo = useMediaQuery('(min-width: 768px)')
  const [open, setOpen] = useState(false)
  // Without a `value` prop the picker keeps the period itself
  const [own, setOwn] = useState<DateRange | DayRange | undefined>()
  const current = 'value' in props ? value : own

  const change = (range: DateRange, days: DayRange) => {
    setOwn(range)
    onChange?.(range, days)
  }

  const timeZone = useTimeZone() ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const days = toDays(current, calendar.withTime)
  const preset =
    showPresetName &&
    (calendar.presets ?? DEFAULT_PRESETS).find(p => sameRange(resolvePreset(p, timeZone, calendar.withTime), days))
  const period = rangeText(days)
  const showClear = clearable && !disabled && period !== ''
  const name = text(label)
  const shown =
    (preset && presetLabel(preset)) ||
    period || placeholder || (calendar.presets?.includes('allTime') ? t('pickers.allTime') : t('form.selectRange'))

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className='relative'>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type='button'
              variant='outline'
              disabled={disabled}
              id={id}
              aria-label={ariaLabel && `${ariaLabel}: ${shown}`}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              data-testid='date-range-picker-trigger'
              className={cn(
                'w-full justify-start text-left font-normal',
                !period && 'text-muted-foreground',
                showClear && 'pr-9',
                error && 'border-red-500',
                triggerClassName
              )}
            >
              <CalendarIcon className='h-4 w-4 shrink-0' />
              <span className='truncate tabular-nums'>
                {name && <span className='text-muted-foreground'>{name}:</span>}
                {name && ' '}
                {shown}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align='start'
            collisionPadding={8}
            className={cn(
              'max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overscroll-contain p-0',
              (numberOfMonths ?? (roomForTwo ? 2 : 1)) === 2 ? 'w-auto' : 'w-80 max-w-[calc(100vw-1rem)]'
            )}
          >
            <DateRangeCalendar
              {...calendar}
              value={current}
              disabled={disabled}
              numberOfMonths={numberOfMonths ?? (roomForTwo ? 2 : 1)}
              onChange={(range, days) => {
                setOpen(false)
                change(range, days)
              }}
              onCancel={() => setOpen(false)}
            />
          </PopoverContent>
        </Popover>
        {showClear && (
          <button
            type='button'
            aria-label={t('common.clear')}
            data-testid='date-range-picker-clear'
            className='absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'
            onClick={() => change({ from: undefined, to: undefined }, {})}
          >
            <X className='h-4 w-4' />
          </button>
        )}
      </div>

      {error && <p className='text-sm text-red-600'>{error}</p>}
    </div>
  )
}
