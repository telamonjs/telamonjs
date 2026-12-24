'use client'

import { useId, useMemo, useRef, useState } from 'react'
import { cn } from '../../utils'
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card'
import { Button } from '../../ui/button'
import { Badge } from '../../ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
  isToday,
} from 'date-fns'
import { useTelamonjsT } from '../../i18n/use-t'
import { useDateFnsLocale } from '../../i18n/use-date-fns-locale'
import { eventColor } from './calendar/event-color'

/**
 * Calendar event
 */
export interface CalendarEvent {
  id: string
  title: string
  date: Date
  /**
   * `'blue'`, `'green'`, `'gray'`, `'orange'`, `'red'`, `'yellow'` or `'purple'`; or any other CSS
   * color (`'#3b82f6'`, `'teal'`, `'hsl(var(--chart-1))'`), shown as a light tint of itself with
   * readable text in the light and the dark theme. Default: the primary color.
   */
  color?: string
  allDay?: boolean
  description?: string
}

/**
 * CalendarWithEvents props
 */
export interface CalendarWithEventsProps {
  events: CalendarEvent[]
  /** A click on a day (anywhere in its cell); its number is a button for the keyboard. */
  onDateClick?: (date: Date) => void
  /** Makes each event a button, also in the list that "+N more" opens. */
  onEventClick?: (event: CalendarEvent) => void
  className?: string
  defaultDate?: Date
  /**
   * Called with the first day of the newly shown month whenever the user
   * navigates (previous/next/today) — fetch that month's events here. Not
   * called on mount: load the `defaultDate` month yourself
   */
  onMonthChange?: (month: Date) => void
}

/** Events a day of the month shows; the others are behind "+N more". */
const MAX_PER_DAY = 2

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function EventChip({ event, onClick }: { event: CalendarEvent; onClick?: (event: CalendarEvent) => void }) {
  const { className: colors, style } = eventColor(event.color)
  const className = cn('block w-full truncate rounded p-1 text-left text-xs', colors)
  if (!onClick) {
    return (
      <div className={className} style={style}>
        {event.title}
      </div>
    )
  }
  return (
    <button
      type='button'
      data-testid='calendar-event'
      onClick={e => {
        e.stopPropagation()
        onClick(event)
      }}
      className={cn(className, focusRing, 'transition-opacity hover:opacity-80')}
      style={style}
    >
      {event.title}
    </button>
  )
}

/** "+N more": a button that opens every event of the day. */
function MoreEvents({
  events,
  hidden,
  dateLabel,
  onEventClick,
}: {
  events: CalendarEvent[]
  hidden: number
  dateLabel: string
  onEventClick?: (event: CalendarEvent) => void
}) {
  const t = useTelamonjsT()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const more = t('business.calendar.more', { count: hidden })

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          ref={triggerRef}
          type='button'
          aria-label={`${more}, ${dateLabel}`}
          onClick={e => e.stopPropagation()}
          className={cn(
            'block w-full rounded text-center text-xs text-muted-foreground hover:text-foreground hover:underline',
            focusRing
          )}
        >
          {more}
        </button>
      </PopoverTrigger>
      {/* a click in here bubbles, through React, to the day's cell */}
      <PopoverContent aria-labelledby={titleId} className='space-y-2 p-3' onClick={e => e.stopPropagation()}>
        <p id={titleId} className='text-sm font-semibold first-letter:uppercase'>
          {dateLabel}
        </p>
        <div className='-m-1 max-h-60 space-y-1 overflow-y-auto p-1'>
          {events.map(event => (
            <EventChip
              key={event.id}
              event={event}
              onClick={
                onEventClick &&
                (clicked => {
                  // a dialog the app opens gives the focus back to what had it
                  triggerRef.current?.focus()
                  setOpen(false)
                  onEventClick(clicked)
                })
              }
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/**
 * CalendarWithEvents - Calendar with events and navigation
 *
 * @example
 * ```tsx
 * <CalendarWithEvents
 *   events={[
 *     {
 *       id: '1',
 *       title: 'Meeting',
 *       date: new Date(),
 *       color: 'blue'
 *     }
 *   ]}
 *   onDateClick={(date) => console.log('Clicked:', date)}
 * />
 * ```
 */
export function CalendarWithEvents({
  events,
  onDateClick,
  onEventClick,
  className,
  defaultDate = new Date(),
  onMonthChange,
}: CalendarWithEventsProps) {
  const t = useTelamonjsT()
  const dateFnsLocale = useDateFnsLocale()
  const [currentMonth, setCurrentMonth] = useState(defaultDate)

  const monthStart = startOfMonth(currentMonth)
  const monthEnd = endOfMonth(currentMonth)
  const calendarStart = startOfWeek(monthStart, { locale: dateFnsLocale })
  const calendarEnd = endOfWeek(monthEnd, { locale: dateFnsLocale })

  const days = useMemo(() => {
    const daysArray: Date[] = []
    let day = calendarStart

    while (day <= calendarEnd) {
      daysArray.push(day)
      day = addDays(day, 1)
    }

    return daysArray
  }, [calendarStart, calendarEnd])

  // First 7 days of the grid are the weekday header (calendarStart = start of week).
  const weekdayLabels = useMemo(
    () => days.slice(0, 7).map(day => format(day, 'EEEEEE', { locale: dateFnsLocale })),
    [days, dateFnsLocale]
  )

  const getEventsForDay = (date: Date) => {
    return events.filter(event => isSameDay(event.date, date))
  }

  const goToMonth = (month: Date) => {
    setCurrentMonth(month)
    // "Today" while already on this month changes nothing — no refetch.
    if (!isSameMonth(month, currentMonth)) onMonthChange?.(startOfMonth(month))
  }

  const handlePrevMonth = () => goToMonth(subMonths(currentMonth, 1))

  const handleNextMonth = () => goToMonth(addMonths(currentMonth, 1))

  const handleToday = () => goToMonth(new Date())

  return (
    <Card className={className}>
      <CardHeader>
        <div className='flex items-center justify-between'>
          <CardTitle className='text-xl'>
            {format(currentMonth, 'MMMM yyyy', { locale: dateFnsLocale })}
          </CardTitle>
          <div className='flex items-center gap-2'>
            <Button
              variant='outline'
              size='sm'
              onClick={handleToday}
              data-testid='calendar-today-button'
            >
              {t('common.today')}
            </Button>
            <div className='flex items-center gap-1'>
              <Button
                variant='outline'
                size='icon'
                onClick={handlePrevMonth}
                aria-label={t('business.calendar.prevMonth')}
              >
                <ChevronLeft className='w-4 h-4' />
              </Button>
              <Button
                variant='outline'
                size='icon'
                onClick={handleNextMonth}
                aria-label={t('business.calendar.nextMonth')}
              >
                <ChevronRight className='w-4 h-4' />
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className='grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden'>
          {/* Weekday header */}
          {weekdayLabels.map((day, index) => (
            <div
              key={`${day}-${index}`}
              className='bg-muted p-2 text-center text-sm font-semibold'
            >
              {day}
            </div>
          ))}

          {/* Calendar cells */}
          {days.map(day => {
            const dayEvents = getEventsForDay(day)
            const isCurrentMonth = isSameMonth(day, currentMonth)
            const isCurrentDay = isToday(day)
            const dateLabel = format(day, 'PPPP', { locale: dateFnsLocale })
            const DayNumber = onDateClick ? 'button' : 'span'

            return (
              <div
                key={day.toISOString()}
                role='group'
                aria-label={dateLabel}
                // the mouse may click anywhere; the keyboard has the day number
                onClick={() => onDateClick?.(day)}
                className={cn(
                  'bg-background min-h-[80px] min-w-0 p-2',
                  onDateClick && 'cursor-pointer hover:bg-accent transition-colors',
                  !isCurrentMonth && 'text-muted-foreground bg-muted/50',
                  isCurrentDay && 'bg-primary/10'
                )}
              >
                <div className='flex items-center justify-between mb-1'>
                  <DayNumber
                    {...(onDateClick && { type: 'button', 'aria-label': dateLabel })}
                    aria-current={isCurrentDay ? 'date' : undefined}
                    className={cn(
                      'text-sm',
                      onDateClick && cn('rounded-full', focusRing),
                      isCurrentDay &&
                        'bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center font-semibold'
                    )}
                  >
                    {format(day, 'd')}
                  </DayNumber>
                  {dayEvents.length > 0 && (
                    <Badge variant='secondary' className='text-xs h-5'>
                      {dayEvents.length}
                    </Badge>
                  )}
                </div>

                <div className='space-y-1'>
                  {dayEvents.slice(0, MAX_PER_DAY).map(event => (
                    <EventChip key={event.id} event={event} onClick={onEventClick} />
                  ))}
                  {dayEvents.length > MAX_PER_DAY && (
                    <MoreEvents
                      events={dayEvents}
                      hidden={dayEvents.length - MAX_PER_DAY}
                      dateLabel={dateLabel}
                      onEventClick={onEventClick}
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
