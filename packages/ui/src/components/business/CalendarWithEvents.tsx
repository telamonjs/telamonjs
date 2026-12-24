'use client'

import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type Ref } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { cn } from '../../utils'
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card'
import { Button } from '../../ui/button'
import { Badge } from '../../ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  format,
  startOfDay,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMonths,
  addWeeks,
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

/** The month in weeks, or one week with every event of each day. */
export type CalendarView = 'month' | 'week'

/** The first and the last day on screen, both at local midnight: load until the end of `to`. */
export interface CalendarRange {
  from: Date
  to: Date
  view: CalendarView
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
  /** The view on screen, controlled; change it in `onViewChange`. */
  view?: CalendarView
  /** The first view, when `view` is not given. Default `'month'`. */
  defaultView?: CalendarView
  onViewChange?: (view: CalendarView) => void
  /** `['month', 'week']` shows a switch between them. Default: no switch. */
  views?: CalendarView[]
  /**
   * Called with the days on screen when they change: on navigation and on a change of view. Not
   * called on mount. A month includes the days of its neighbors in the first and the last week.
   */
  onRangeChange?: (range: CalendarRange) => void
}

/** Events a day of the month shows; the others are behind "+N more". */
const MAX_PER_DAY = 2

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

type EventChipProps = Omit<ComponentProps<'button'>, 'onClick' | 'ref'> & {
  event: CalendarEvent
  onClick?: (event: CalendarEvent) => void
  /** Picks the event up: it is a button then, also without `onClick`. */
  dragRef?: Ref<HTMLButtonElement>
  /** The whole title, after the time of day when it has one. */
  full?: boolean
}

function EventChip({ event, onClick, dragRef, full, className: extra, ...props }: EventChipProps) {
  const locale = useDateFnsLocale()
  const { className: colors, style } = eventColor(event.color)
  const className = cn(
    'block w-full rounded p-1 text-left text-xs',
    full ? 'break-words' : 'truncate',
    colors,
    extra
  )
  const timed = full && !event.allDay && event.date.getTime() !== startOfDay(event.date).getTime()
  const content = (
    <>
      {/* the space keeps time and title apart in the button's name */}
      {timed && <><span className='font-semibold tabular-nums'>{format(event.date, 'p', { locale })}</span>{' '}</>}
      {event.title}
    </>
  )
  if (!onClick && !dragRef) {
    return (
      <div className={className} style={style}>
        {content}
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
      {content}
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
  full,
}: {
  event: CalendarEvent
  onClick?: (event: CalendarEvent) => void
  calendar: string
  date: Date
  pending: boolean
  full: boolean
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
      full={full}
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
 * CalendarWithEvents - Calendar with events and navigation, by month or by week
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
  view: controlledView,
  defaultView = 'month',
  onViewChange,
  views = [],
  onRangeChange,
}: CalendarWithEventsProps) {
  const t = useTelamonjsT()
  const dateFnsLocale = useDateFnsLocale()
  // the month or the week on screen is the one of this day
  const [current, setCurrent] = useState(defaultDate)
  const [ownView, setOwnView] = useState(defaultView)
  const view = controlledView ?? ownView
  const inWeek = view === 'week'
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

  const weekOptions = { locale: dateFnsLocale }
  const days = eachDayOfInterval({
    start: startOfWeek(inWeek ? current : startOfMonth(current), weekOptions),
    end: endOfWeek(inWeek ? current : endOfMonth(current), weekOptions),
  })
  const from = days[0]!
  const to = days.at(-1)!
  const weekdays = days.slice(0, 7)

  const range = `${view} ${from.getTime()} ${to.getTime()}`
  const reportedRange = useRef(range)
  useEffect(() => {
    if (reportedRange.current === range) return
    reportedRange.current = range
    onRangeChange?.({ from, to, view })
  })

  const getEventsForDay = (date: Date) => {
    const ofDay = events.filter(event => isSameDay(dateOf(event), date))
    return inWeek ? ofDay.sort((a, b) => dateOf(a).getTime() - dateOf(b).getTime()) : ofDay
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

  const goTo = (date: Date) => {
    setCurrent(date)
    // "Today" while already on this month changes nothing — no refetch.
    if (!isSameMonth(date, current)) onMonthChange?.(startOfMonth(date))
  }
  const step = (by: 1 | -1) => goTo(inWeek ? addWeeks(current, by) : addMonths(current, by))

  const changeView = (next: CalendarView) => {
    if (next === view) return
    setOwnView(next)
    onViewChange?.(next)
  }

  const card = (
    <Card className={className}>
      <CardHeader>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <CardTitle className='text-xl'>
            {inWeek
              ? // the server and the browser put different spaces around the dash: a hydration error
                new Intl.DateTimeFormat(dateFnsLocale.code, { dateStyle: 'long' }).formatRange(from, to).replace(/\s/g, ' ')
              : format(current, 'MMMM yyyy', { locale: dateFnsLocale })}
          </CardTitle>
          <div className='flex flex-wrap items-center gap-1.5'>
            {views.length > 1 && (
              <div role='group' aria-label={t('list.views')} className='flex items-center gap-1'>
                {views.map(option => (
                  <Button
                    key={option}
                    variant={option === view ? 'default' : 'outline'}
                    size='sm'
                    aria-pressed={option === view}
                    onClick={() => changeView(option)}
                    data-testid={`calendar-view-${option}`}
                  >
                    {t(`business.calendar.${option}`)}
                  </Button>
                ))}
              </div>
            )}
            <Button
              variant='outline'
              size='sm'
              onClick={() => goTo(new Date())}
              data-testid='calendar-today-button'
            >
              {t('common.today')}
            </Button>
            <div className='flex items-center gap-1'>
              <Button
                variant='outline'
                size='icon'
                onClick={() => step(-1)}
                aria-label={t(inWeek ? 'business.calendar.prevWeek' : 'business.calendar.prevMonth')}
              >
                <ChevronLeft className='w-4 h-4' />
              </Button>
              <Button
                variant='outline'
                size='icon'
                onClick={() => step(1)}
                aria-label={t(inWeek ? 'business.calendar.nextWeek' : 'business.calendar.nextMonth')}
              >
                <ChevronRight className='w-4 h-4' />
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      {/* its own width decides, not the screen's: the calendar may be in a column */}
      <CardContent className='[container-type:inline-size]'>
        <div
          ref={rootRef}
          className={cn(
            'grid gap-px bg-border rounded-lg overflow-hidden',
            inWeek ? 'grid-cols-1 [@container_(min-width:40rem)]:grid-cols-7' : 'grid-cols-7'
          )}
        >
          {/* Weekday header */}
          {weekdays.map(day => (
            <div
              key={day.getDay()}
              className={cn(
                'bg-muted px-1 py-2 text-center text-sm font-semibold',
                inWeek && 'hidden [@container_(min-width:40rem)]:block'
              )}
            >
              {format(day, 'EEEEEE', { locale: dateFnsLocale })}
            </div>
          ))}

          {/* Calendar cells */}
          {days.map(day => {
            const dayEvents = getEventsForDay(day)
            const isCurrentMonth = inWeek || isSameMonth(day, current)
            const shown = inWeek ? dayEvents : dayEvents.slice(0, MAX_PER_DAY)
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
                'bg-background min-w-0',
                inWeek
                  ? 'min-h-[3.5rem] p-2 [@container_(min-width:40rem)]:min-h-[12rem]'
                  : 'min-h-[80px] p-1 [@container_(min-width:30rem)]:p-2',
                onDateClick && 'cursor-pointer hover:bg-accent transition-colors',
                !isCurrentMonth && 'text-muted-foreground bg-muted/50',
                isCurrentDay && 'bg-primary/10'
              ),
            }
            const content = (
              <>
                <div className='flex items-center mb-1'>
                  {inWeek && (
                    <span
                      aria-hidden='true'
                      className='mr-1.5 text-sm font-semibold [@container_(min-width:40rem)]:hidden'
                    >
                      {format(day, 'EEEE', { locale: dateFnsLocale })}
                    </span>
                  )}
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
                    <Badge
                      variant='secondary'
                      className={cn(
                        'ml-auto h-5 text-xs',
                        !inWeek && 'hidden [@container_(min-width:30rem)]:inline-flex'
                      )}
                    >
                      {dayEvents.length}
                    </Badge>
                  )}
                </div>

                <div className='space-y-1'>
                  {shown.map(event =>
                    onEventDrop && event.draggable !== false ? (
                      <DraggableEvent
                        key={event.id}
                        event={event}
                        onClick={onEventClick}
                        calendar={calendar}
                        date={dateOf(event)}
                        pending={isPending(event)}
                        full={inWeek}
                      />
                    ) : (
                      <EventChip key={event.id} event={event} onClick={onEventClick} full={inWeek} />
                    )
                  )}
                  {dayEvents.length > shown.length && (
                    <MoreEvents
                      events={dayEvents}
                      hidden={dayEvents.length - shown.length}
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
