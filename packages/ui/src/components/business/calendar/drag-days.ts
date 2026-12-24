'use client'

import { createContext } from 'react'
import {
  pointerWithin,
  type Active,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
  type Modifier,
} from '@dnd-kit/core'
import { getEventCoordinates } from '@dnd-kit/utilities'
import { isToday } from 'date-fns'
import type { CalendarEvent } from '../CalendarWithEvents'

/** Is there a `CalendarDragProvider` above? */
export const InsideCalendarDrag = createContext(false)

/** What is being dragged: the `data` of a draggable. */
export interface DragSource {
  /** Its name in the announcements and under the pointer. */
  label: string
  color?: string
  /** An event, with the calendar it is in and the day it shows on. */
  event?: { calendar: string; event: CalendarEvent; date: Date }
  /** An item from outside. `track` gets what `onItemDrop` returned: a promise keeps it pending. */
  item?: { id: string; track: (result: unknown) => void }
}

/** A day that takes drops: the `data` of a droppable. */
export interface DropDay {
  calendar: string
  date: Date
  accepts: (source: DragSource) => boolean
  drop: (source: DragSource) => void
}

type WithData = { data: { current?: unknown } } | null | undefined
export const sourceOf = (active: Active | null) => active?.data.current as DragSource | undefined
export const dayOf = (droppable: WithData) => droppable?.data.current as DropDay | undefined

/** The day under the pointer or, by keyboard, under the middle of what is carried. */
export const dayUnder: CollisionDetection = args => {
  const source = sourceOf(args.active)
  const { left, top, width, height } = args.collisionRect
  return pointerWithin({
    ...args,
    droppableContainers: args.droppableContainers.filter(c => source && dayOf(c)?.accepts(source)),
    pointerCoordinates: args.pointerCoordinates ?? { x: left + width / 2, y: top + height / 2 },
  })
}

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

/** Left and right go day by day, up and down week by week (day by day with one week on screen). */
export const stepByDay: KeyboardCoordinateGetter = (event, { context }) => {
  const step = STEPS[event.code]
  if (!step) return undefined
  event.preventDefault()
  const { over, collisionRect, droppableContainers, droppableRects } = context
  const source = sourceOf(context.active)
  const from = dayOf(over)
  const days = droppableContainers
    .getEnabled()
    .flatMap(container => {
      const day = dayOf(container)
      if (!source || !day?.accepts(source) || (from && day.calendar !== from.calendar)) return []
      return [{ container, date: day.date }]
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime())
  const index = days.findIndex(d => d.container.id === over?.id)
  const target =
    index < 0
      ? (days.find(d => isToday(d.date)) ?? days[0])
      : days[index + (days.length > 7 ? step : Math.sign(step))]
  if (!target || !collisionRect) return undefined
  target.container.node.current?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
  const rect = droppableRects.get(target.container.id)
  return (
    rect && {
      x: rect.left + (rect.width - collisionRect.width) / 2,
      y: rect.top + (rect.height - collisionRect.height) / 2,
    }
  )
}

/** The label goes under the pointer, wherever a wide item was grabbed. */
export const centerOnPointer: Modifier = ({ activatorEvent, draggingNodeRect, transform }) => {
  const pointer = activatorEvent && getEventCoordinates(activatorEvent)
  if (!pointer || !draggingNodeRect) return transform
  return {
    ...transform,
    x: transform.x + pointer.x - draggingNodeRect.left - draggingNodeRect.width / 2,
    y: transform.y + pointer.y - draggingNodeRect.top - draggingNodeRect.height / 2,
  }
}
