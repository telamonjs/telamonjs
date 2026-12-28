/**
 * A month and a year, typed (`MM/YYYY`) or chosen in a panel. The value is the string `YYYY-MM`.
 *
 * @example
 * <MonthInput aria-label='Reference' value={month} onChange={setMonth} max='2026-12' />
 */

'use client'

import * as React from 'react'
import { useFormatter, useTimeZone } from 'next-intl'
import { CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { cn } from '../../utils'
import { todayIn } from '../../hooks/url-filters'
import { useFormat } from '../../i18n/use-format'
import { useTelamonjsT } from '../../i18n/use-t'
import {
  addMonths,
  clampMonth,
  FIRST_MONTH,
  LAST_MONTH,
  maskMonth,
  monthText,
  parseMonth,
  type MonthLimits,
} from '../pickers/month'

export interface MonthInputProps
  extends Omit<React.ComponentPropsWithoutRef<'input'>, 'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max'> {
  /** `YYYY-MM`; empty for none */
  value?: string | null
  /**
   * The month, `YYYY-MM`, or `''` when there is none. `typed` comes with the `''` of a text that is not
   * a month, not yet or not between `min` and `max`
   */
  onChange?: (month: string, typed?: string) => void
  /** First month that can be chosen, `YYYY-MM` */
  min?: string
  /** Last month that can be chosen, `YYYY-MM` */
  max?: string
  /** Show the X that clears the month (default `true`). Turn it off where a month is mandatory */
  clearable?: boolean
}

const ICON =
  'absolute inset-y-0 h-full w-9 rounded-md p-0 text-muted-foreground hover:bg-transparent hover:text-foreground'

export const MonthInput = React.forwardRef<HTMLInputElement, MonthInputProps>(function MonthInput(
  { value, onChange, min, max, clearable = true, disabled, readOnly, placeholder, className, onFocus, onBlur, ...props },
  ref
) {
  const t = useTelamonjsT()
  const [open, setOpen] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  // A text that is not a month is `''` for the app: it stays on screen while the value is what it gave
  const [draft, setDraft] = React.useState<{ text: string; value: string }>()
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

  const current = value ?? ''
  const text = draft && draft.value === current ? draft.text : monthText(current)
  const accepted = (typed: string) => {
    const month = parseMonth(typed)
    return month && clampMonth(month, { min, max }) === month ? month : undefined
  }
  const locked = disabled || readOnly
  const wrong = !locked && text !== '' && !accepted(text) && (!focused || text.length === 7)

  const change = (next: string) => {
    const month = accepted(next) ?? ''
    setDraft({ text: next, value: month })
    if (month || !next) onChange?.(month)
    else onChange?.(month, next)
  }

  return (
    <div className='relative'>
      <Input
        inputMode='numeric'
        autoComplete='off'
        placeholder={placeholder || t('form.monthPlaceholder')}
        {...props}
        aria-invalid={props['aria-invalid'] || wrong || undefined}
        ref={inputRef}
        type='text'
        value={text}
        disabled={disabled}
        readOnly={readOnly}
        onChange={event => change(maskMonth(event.target.value))}
        onFocus={event => {
          setFocused(true)
          onFocus?.(event)
        }}
        onBlur={event => {
          setFocused(false)
          onBlur?.(event)
        }}
        className={cn(
          'tabular-nums',
          clearable && text && !locked ? 'pr-[4.5rem]' : 'pr-9',
          wrong && 'border-red-500 focus:border-red-500',
          className
        )}
      />
      {clearable && text && !locked && (
        <Button
          type='button'
          variant='ghost'
          aria-label={t('common.clear')}
          data-testid='month-clear'
          className={cn(ICON, 'right-9')}
          onClick={() => {
            change('')
            inputRef.current?.focus()
          }}
        >
          <X className='h-4 w-4' />
        </Button>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='ghost'
            disabled={locked}
            aria-label={t('form.openMonths')}
            data-testid='month-trigger'
            className={cn(ICON, 'right-0')}
          >
            <CalendarIcon className='h-4 w-4' />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align='end'
          collisionPadding={8}
          aria-label={t('form.openMonths')}
          className='w-72 p-3'
          // The month takes the focus, not the first button
          onOpenAutoFocus={event => {
            event.preventDefault()
            ;(event.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-cursor]')?.focus()
          }}
        >
          <MonthPanel
            value={accepted(text)}
            min={min}
            max={max}
            onSelect={month => {
              change(monthText(month))
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
})

/** Months the keys go from the one in focus */
const STEP: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -3,
  ArrowDown: 3,
  PageUp: -12,
  PageDown: 12,
}

function MonthPanel({ value, onSelect, ...limits }: MonthLimits & { value?: string; onSelect: (month: string) => void }) {
  const t = useTelamonjsT()
  const format = useFormatter()
  const { month: monthName } = useFormat()
  const timeZone = useTimeZone() ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = todayIn(timeZone).slice(0, 7)
  const [cursor, setCursor] = React.useState(() => clampMonth(value ?? today, limits))
  const cursorRef = React.useRef<HTMLButtonElement>(null)
  const byKey = React.useRef(false)
  React.useEffect(() => {
    if (byKey.current) cursorRef.current?.focus()
    byKey.current = false
  }, [cursor])

  const year = cursor.slice(0, 4)
  const { min = FIRST_MONTH, max = LAST_MONTH } = limits
  const turn = (count: number) => setCursor(clampMonth(addMonths(cursor, count), limits))

  const onKeyDown = (event: React.KeyboardEvent) => {
    const to =
      event.key === 'Home'
        ? `${year}-01`
        : event.key === 'End'
          ? `${year}-12`
          : event.key in STEP && addMonths(cursor, STEP[event.key])
    if (!to) return
    event.preventDefault()
    const next = clampMonth(to, limits)
    byKey.current = next !== cursor
    setCursor(next)
  }

  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          aria-label={t('pickers.prevYear')}
          disabled={year <= min.slice(0, 4)}
          onClick={() => turn(-12)}
        >
          <ChevronLeft className='h-4 w-4' />
        </Button>
        <span aria-live='polite' className='text-sm font-medium tabular-nums'>
          {year}
        </span>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          aria-label={t('pickers.nextYear')}
          disabled={year >= max.slice(0, 4)}
          onClick={() => turn(12)}
        >
          <ChevronRight className='h-4 w-4' />
        </Button>
      </div>
      <div role='group' aria-label={year} className='grid grid-cols-3 gap-1' onKeyDown={onKeyDown}>
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${year}-${String(i + 1).padStart(2, '0')}`
          return (
            <Button
              key={month}
              ref={month === cursor ? cursorRef : undefined}
              type='button'
              variant={month === value ? 'default' : 'ghost'}
              data-cursor={month === cursor || undefined}
              tabIndex={month === cursor ? 0 : -1}
              aria-label={monthName(month, 'long')}
              aria-pressed={month === value}
              aria-current={month === today ? 'date' : undefined}
              disabled={clampMonth(month, limits) !== month}
              onClick={() => onSelect(month)}
              className={cn(
                'px-0 font-normal capitalize',
                month === today && 'font-semibold underline underline-offset-4'
              )}
            >
              {/* pt-BR and es put a dot after some of the short names */}
              {format.dateTime(new Date(month), { month: 'short', timeZone: 'UTC' }).replace('.', '')}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
