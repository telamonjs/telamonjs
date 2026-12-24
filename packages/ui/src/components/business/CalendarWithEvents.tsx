'use client'

import { useContext, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type Ref } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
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
  set,
} from 'date-fns'
import { useTelamonjsT } from '../../i18n/use-t'
import { useDateFnsLocale } from '../../i18n/use-date-fns-locale'
import { CalendarDragProvider } from './calendar/CalendarDragProvider'
import { InsideCalendarDrag, type DragSource, type DropDay } from './calendar/drag-days'
import { eventColor } from './calendar/event-color'
import { useEventMoves } from './calendar/use-event-moves'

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
  /** `false`: this event stays where it is, also with `onEventDrop`. Default `true`. */
  draggable?: boolean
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
  /**
   * Lets the user move an event to another day, by mouse, touch (a long press) or keyboard (space
   * and the arrows). `date` is the new day with the event's own time of day. Return a promise for an
   * optimistic move: the event shows on the new day while it runs (pending, cannot be moved again)
   * and goes back if it rejects; report the error yourself. After a plain `void` the event moves when
   * `events` does. Not called when it is dropped on its own day.
   */
  onEventDrop?: (event: CalendarEvent, date: Date) => void | Promise<unknown>
  /**
   * An item from outside, a `CalendarDragItem`, was dropped on a day: its `id` and that day at local
   * midnight. Needs a `CalendarDragProvider` around the calendar and the items. While a promise runs
   * the item is pending; the new event shows when `events` has it.
   */
  onItemDrop?: (itemId: string, date: Date) => void | Promise<unknown>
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

type EventChipProps = Omit<ComponentProps<'button'>, 'onClick' | 'ref'> & {
  event: CalendarEvent
  onClick?: (event: CalendarEvent) => void
  /** Picks the event up: it is a button then, also without `onClick`. */
  dragRef?: Ref<HTMLButtonElement>
}

function EventChip({ event, onClick, dragRef, className: extra, ...props }: EventChipProps) {
  const { className: colors, style } = eventColor(event.color)
  const className = cn('block w-full truncate rounded p-1 text-left text-xs', colors, extra)
  if (!onClick && !dragRef) {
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
      ref={dragRef}
      {...props}
      onClick={
        onClick &&
        (e => {
          e.stopPropagation()
          onClick(event)
        })
      }
      className={cn(className, focusRing, onClick && 'transition-opacity hover:opacity-80')}
      style={style}
    >
      {event.title}
    </button>
  )
}

/** An event that can be moved to another day. */
function DraggableEvent({
  event,
  onClick,
  calendar,
  date,
  pending,
}: {
  event: CalendarEvent
  onClick?: (event: CalendarEvent) => void
  calendar: string
  date: Date
  pending: boolean
}) {
  const t = useTelamonjsT()
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `${calendar}:${event.id}`,
    data: { label: event.title, color: event.color, event: { calendar, event, date } } satisfies DragSource,
    disabled: pending,
  })
  return (
    <EventChip
      event={event}
      onClick={onClick}
      dragRef={setNodeRef}
      data-event-id={event.id}
      aria-roledescription={t('business.calendar.movable')}
      aria-describedby={attributes['aria-describedby']}
      aria-busy={pending || undefined}
      {...listeners}
      // space picks up and drops: the browser must not click with it
      onKeyUp={e => e.key === ' ' && e.preventDefault()}
      className={cn(
        'touch-manipulation select-none [-webkit-touch-callout:none]',
        !onClick && 'cursor-grab',
        isDragging && 'opacity-50',
        pending && 'opacity-60'
      )}
    />
  )
}

/** The cell of a day that takes drops. */
function DropCell({ day, className, ...props }: ComponentProps<'div'> & { day: DropDay }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${day.calendar}:${day.date.getTime()}`, data: day })
  return (
    <div
      {...props}
      ref={setNodeRef}
      className={cn(className, isOver && 'bg-accent ring-2 ring-inset ring-primary')}
    />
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
  onEventDrop,
  onItemDrop,
  className,
  defaultDate = new Date(),
  onMonthChange,
}: CalendarWithEventsProps) {
  const t = useTelamonjsT()
  const dateFnsLocale = useDateFnsLocale()
  const [currentMonth, setCurrentMonth] = useState(defaultDate)
  const calendar = useId()
  const insideDrag = useContext(InsideCalendarDrag)
  const takesDrops = !!onEventDrop || (insideDrag && !!onItemDrop)
  const { dateOf, isPending, move } = useEventMoves(events)

  // An event that changes day is drawn again in the other cell, and the focus it had goes with it
  const rootRef = useRef<HTMLDivElement>(null)
  const focusedEvent = useRef<string | null>(null)
  useLayoutEffect(() => {
    const id = focusedEvent.current
    focusedEvent.current = null
    if (id === null || document.activeElement !== document.body) return
    const find = (selector: string) => rootRef.current?.querySelector<HTMLElement>(selector)
    const event = events.find(e => e.id === id)
    const target =
      find(`[data-event-id=${JSON.stringify(id)}]`) ??
      // behind "+N more" now
      (event && find(`[data-day="${format(dateOf(event), 'yyyy-MM-dd')}"] [aria-haspopup]`))
    target?.focus({ preventScroll: true })
  })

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
    return events.filter(event => isSameDay(dateOf(event), date))
  }

  const dropOn = (day: Date): DropDay => ({
    calendar,
    date: day,
    accepts: ({ event, item }) => (item ? !!onItemDrop : !!onEventDrop && event?.calendar === calendar),
    drop: ({ event: dragged, item }) => {
      if (item) return item.track(onItemDrop?.(item.id, day))
      if (!dragged || !onEventDrop || isSameDay(dragged.date, day)) return
      const { event } = dragged
      const date = set(dragged.date, { year: day.getFullYear(), month: day.getMonth(), date: day.getDate() })
      move(event, date, onEventDrop(event, date), () => {
        focusedEvent.current = document.activeElement?.getAttribute('data-event-id') === event.id ? event.id : null
      })
    },
  })

  const goToMonth = (month: Date) => {
    setCurrentMonth(month)
    // "Today" while already on this month changes nothing — no refetch.
    if (!isSameMonth(month, currentMonth)) onMonthChange?.(startOfMonth(month))
  }

  const handlePrevMonth = () => goToMonth(subMonths(currentMonth, 1))

  const handleNextMonth = () => goToMonth(addMonths(currentMonth, 1))

  const handleToday = () => goToMonth(new Date())

  const card = (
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
        <div ref={rootRef} className='grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden'>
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

            const cellProps = {
              role: 'group',
              'aria-label': dateLabel,
              'data-day': format(day, 'yyyy-MM-dd'),
              // the mouse may click anywhere; the keyboard has the day number
              onClick: () => onDateClick?.(day),
              className: cn(
                'bg-background min-h-[80px] min-w-0 p-2',
                onDateClick && 'cursor-pointer hover:bg-accent transition-colors',
                !isCurrentMonth && 'text-muted-foreground bg-muted/50',
                isCurrentDay && 'bg-primary/10'
              ),
            }
            const content = (
              <>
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
                  {dayEvents.slice(0, MAX_PER_DAY).map(event =>
                    onEventDrop && event.draggable !== false ? (
                      <DraggableEvent
                        key={event.id}
                        event={event}
                        onClick={onEventClick}
                        calendar={calendar}
                        date={dateOf(event)}
                        pending={isPending(event)}
                      />
                    ) : (
                      <EventChip key={event.id} event={event} onClick={onEventClick} />
                    )
                  )}
                  {dayEvents.length > MAX_PER_DAY && (
                    <MoreEvents
                      events={dayEvents}
                      hidden={dayEvents.length - MAX_PER_DAY}
                      dateLabel={dateLabel}
                      onEventClick={onEventClick}
                    />
                  )}
                </div>
              </>
            )
            const key = day.toISOString()
            return takesDrops ? (
              <DropCell key={key} day={dropOn(day)} {...cellProps}>
                {content}
              </DropCell>
            ) : (
              <div key={key} {...cellProps}>
                {content}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )

  return onEventDrop && !insideDrag ? <CalendarDragProvider>{card}</CalendarDragProvider> : card
}
