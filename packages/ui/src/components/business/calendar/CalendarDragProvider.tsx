'use client'

import { useId, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
} from '@dnd-kit/core'
import { format, isSameDay } from 'date-fns'
import { cn } from '../../../utils'
import { useTelamonjsT } from '../../../i18n/use-t'
import { useDateFnsLocale } from '../../../i18n/use-date-fns-locale'
import {
  InsideCalendarDrag,
  centerOnPointer,
  dayOf,
  dayUnder,
  sourceOf,
  stepByDay,
  type DragSource,
  type DropDay,
} from './drag-days'
import { eventColor } from './event-color'

export interface CalendarDragProviderProps {
  /** The `CalendarWithEvents` and, anywhere beside it, the `CalendarDragItem`s. */
  children: ReactNode
}

/**
 * CalendarDragProvider - One drag context for a calendar and a list beside it, so that an item of
 * the list can be dropped on a day. Without it a calendar only moves its own events.
 *
 * @example
 * ```tsx
 * <CalendarDragProvider>
 *   {overdue.map(visit => (
 *     <CalendarDragItem key={visit.id} id={visit.id} label={visit.customer}>
 *       <VisitCard visit={visit} />
 *     </CalendarDragItem>
 *   ))}
 *   <CalendarWithEvents events={events} onItemDrop={(id, date) => api.plan(id, date)} />
 * </CalendarDragProvider>
 * ```
 */
export function CalendarDragProvider({ children }: CalendarDragProviderProps) {
  const t = useTelamonjsT()
  const locale = useDateFnsLocale()
  const id = useId()
  const [dragged, setDragged] = useState<DragSource | null>(null)

  const sensors = useSensors(
    // a few pixels first, so a click stays a click
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    // a long press, so the page still scrolls
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    // Enter stays the click of an event; Tab would leave with the drag still on
    useSensor(KeyboardSensor, {
      keyboardCodes: {
        start: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc, KeyboardCode.Tab],
        end: [KeyboardCode.Space, KeyboardCode.Enter],
      },
      coordinateGetter: stepByDay,
      scrollBehavior: 'auto',
    })
  )

  const itemOf = (active: Active) => sourceOf(active)?.label ?? ''
  const dateOf = (day: DropDay) => format(day.date, 'PPPP', { locale })
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('business.calendar.dragStart', { item: itemOf(active) }),
    onDragOver: ({ active, over }) => {
      const day = dayOf(over)
      return day
        ? t('business.calendar.dragOver', { item: itemOf(active), date: dateOf(day) })
        : t('business.calendar.dragOverNone', { item: itemOf(active) })
    },
    onDragEnd: ({ active, over }) => {
      const day = dayOf(over)
      const from = sourceOf(active)?.event?.date
      return day && !(from && isSameDay(from, day.date))
        ? t('business.calendar.dragEnd', { item: itemOf(active), date: dateOf(day) })
        : t('business.calendar.dragCancel', { item: itemOf(active) })
    },
    onDragCancel: ({ active }) => t('business.calendar.dragCancel', { item: itemOf(active) }),
  }

  const { className, style } = eventColor(dragged?.color)

  return (
    <InsideCalendarDrag.Provider value>
      <DndContext
        id={id}
        sensors={sensors}
        collisionDetection={dayUnder}
        // near the edge only: a page that scrolls early takes the last week from under the finger
        autoScroll={{ threshold: { x: 0, y: 0.08 } }}
        onDragStart={({ active }) => setDragged(sourceOf(active) ?? null)}
        onDragCancel={() => setDragged(null)}
        onDragEnd={({ active, over }) => {
          setDragged(null)
          const source = sourceOf(active)
          if (source) dayOf(over)?.drop(source)
        }}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t('business.calendar.dragInstructions') },
        }}
      >
        {children}
        {/* in the body: the grid cuts what leaves it, and a transformed parent moves what is fixed */}
        {dragged &&
          createPortal(
            <DragOverlay dropAnimation={null} modifiers={[centerOnPointer]}>
              <div className='flex h-full w-full items-center justify-center'>
                <span className='max-w-48 shrink-0 rounded bg-background shadow-lg'>
                  <span className={cn('block truncate rounded px-2 py-1 text-xs', className)} style={style}>
                    {dragged.label}
                  </span>
                </span>
              </div>
            </DragOverlay>,
            document.body
          )}
      </DndContext>
    </InsideCalendarDrag.Provider>
  )
}
