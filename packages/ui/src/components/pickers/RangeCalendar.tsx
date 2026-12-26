'use client'

/** The calendar, and the hours every period picker is made of. Internal. */
import { useRef } from 'react'
import { format as formatDate } from 'date-fns'
import { Calendar } from '../../ui/calendar'
import { WheelSlider } from '../../ui/wheel-slider'
import { cn } from '../../utils'
import { isoFromDate } from '../../hooks/url-filters'
import { useTelamonjsT } from '../../i18n/use-t'
import { useDateFnsLocale } from '../../i18n/use-date-fns-locale'
import {
  DAY_END,
  dayOf,
  dayToDate,
  disabledDays,
  pickDay,
  timeOf,
  type RangeDraft,
  type RangeLimits,
} from './day-range'

const END =
  'rounded-md [&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground'
const NAV =
  'inline-flex h-9 w-9 items-center justify-center rounded-md text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-50'

const CLASS_NAMES = {
  months: 'relative flex gap-6',
  month: 'min-w-0 flex-1 space-y-2',
  month_caption: 'flex h-9 items-center justify-center',
  caption_label: 'text-sm font-medium first-letter:uppercase',
  button_previous: NAV,
  button_next: NAV,
  chevron: 'h-4 w-4 fill-current',
  week: 'mt-1 flex w-full',
  day: 'h-9 min-w-0 flex-1 p-0 text-sm',
  day_button:
    'h-9 w-full rounded-md font-normal outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none',
  today: '[&>button]:font-semibold [&>button]:underline [&>button]:underline-offset-4',
  selected: '',
  range_start: cn(END, 'rounded-r-none'),
  range_end: cn(END, 'rounded-l-none'),
  range_middle: 'bg-primary/15',
}

export interface RangeCalendarProps extends RangeLimits {
  draft: RangeDraft
  /** Today, `YYYY-MM-DD` */
  today: string
  months: 1 | 2
  month: Date
  onMonthChange: (month: Date) => void
  onDraftChange: (draft: RangeDraft) => void
  disabled?: boolean
}

export function RangeCalendar({
  draft,
  today,
  months,
  month,
  onMonthChange,
  onDraftChange,
  disabled,
  ...limits
}: RangeCalendarProps) {
  const t = useTelamonjsT()
  const locale = useDateFnsLocale()
  const start = draft.from ?? draft.to
  // Halfway, the first day alone: react-day-picker only marks the ends of a range that has both
  const end = draft.picking ? start : (draft.to ?? draft.from)
  const oneDay = start !== undefined && end !== undefined && dayOf(start) === dayOf(end)
  return (
    <Calendar
      mode='range'
      className='w-full p-0'
      classNames={{ ...CLASS_NAMES, ...(oneDay ? { range_start: END, range_end: END } : {}) }}
      showOutsideDays={false}
      locale={locale}
      numberOfMonths={months}
      month={month}
      onMonthChange={onMonthChange}
      today={dayToDate(today)}
      selected={start && end ? { from: dayToDate(start), to: dayToDate(end) } : undefined}
      // The range react-day-picker proposes is ignored: on the first click it already has both ends
      onSelect={(_, day) => onDraftChange(pickDay(draft, isoFromDate(day) as string, limits.withTime))}
      disabled={disabled || disabledDays(draft, limits)}
      labels={{
        labelPrevious: () => t('pickers.prevMonth'),
        labelNext: () => t('pickers.nextMonth'),
        labelDayButton: (date, modifiers) => {
          const day = formatDate(date, 'PPPP', { locale })
          const named = modifiers.today ? t('pickers.todayDay', { day }) : day
          return modifiers.selected ? t('pickers.selectedDay', { day: named }) : named
        },
      }}
    />
  )
}

/** Half hours of the day; the last stop of the end is 23:59. */
const LAST = 48
const stopOf = (wall: string) => {
  const [h, m] = timeOf(wall).split(':').map(Number)
  return timeOf(wall) === DAY_END ? LAST : h * 2 + (m >= 30 ? 1 : 0)
}
const timeAt = (stop: number) =>
  stop >= LAST ? DAY_END : `${String(Math.floor(stop / 2)).padStart(2, '0')}:${stop % 2 ? '30' : '00'}`

export function RangeTimes({
  draft,
  onDraftChange,
  labels,
}: {
  draft: RangeDraft
  onDraftChange: (draft: RangeDraft) => void
  labels?: { startTime: string; endTime: string }
}) {
  const t = useTelamonjsT()
  if (!draft.from || !draft.to) return null
  const row = (end: 'from' | 'to', label: string, wall: string) => (
    <TimeRow
      label={label}
      wall={wall}
      max={end === 'to' ? LAST : LAST - 1}
      onChange={time => onDraftChange({ from: draft.from, to: draft.to, picking: draft.picking, [end]: `${dayOf(wall)}T${time}` })}
    />
  )
  return (
    <div className='space-y-2.5'>
      {row('from', labels?.startTime ?? t('pickers.start'), draft.from)}
      {row('to', labels?.endTime ?? t('pickers.end'), draft.to)}
    </div>
  )
}

function TimeRow({
  label,
  wall,
  max,
  onChange,
}: {
  label: string
  wall: string
  max: number
  onChange: (time: string) => void
}) {
  const t = useTelamonjsT()
  const rowRef = useRef<HTMLDivElement>(null)
  return (
    <div ref={rowRef} className='flex items-center gap-3'>
      <span className='w-10 shrink-0 text-xs text-muted-foreground'>{label}</span>
      <WheelSlider
        aria-label={`${label}: ${t('pickers.timeLabel')}`}
        aria-valuetext={timeOf(wall)}
        value={[Math.min(stopOf(wall), max)]}
        onValueChange={([stop]) => onChange(timeAt(stop))}
        wheelContainerRef={rowRef}
        min={0}
        max={max}
        step={1}
        className='flex-1'
      />
      <span className='w-12 text-right text-xs font-semibold tabular-nums'>{timeOf(wall)}</span>
    </div>
  )
}
