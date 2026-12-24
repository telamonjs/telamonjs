'use client'

import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { cn } from '../../../utils'
import { isThenable } from '../../../utils/is-thenable'
import { useTelamonjsT, useText } from '../../../i18n/use-t'
import type { I18nText } from '../../../i18n/msg'
import { InsideCalendarDrag, type DragSource } from './drag-days'

export interface CalendarDragItemProps {
  /** What `onItemDrop` receives. */
  id: string
  /** Its name for screen readers, in the announcements and under the pointer. */
  label: I18nText
  /** Cannot be picked up; what is inside keeps working. */
  disabled?: boolean
  className?: string
  /** Buttons and links in here stay clickable. */
  children: ReactNode
}

/**
 * CalendarDragItem - Something outside the calendar that can be dropped on a day, by mouse, touch (a
 * long press) or keyboard (space and the arrows). Inside a `CalendarDragProvider`.
 */
export function CalendarDragItem({ id, label, disabled, className, children }: CalendarDragItemProps) {
  const t = useTelamonjsT()
  const name = useText()(label) ?? id
  const inside = useContext(InsideCalendarDrag)
  const [pending, setPending] = useState(false)
  const off = disabled || pending || !inside

  const track = (result: unknown) => {
    if (!isThenable(result)) return
    setPending(true)
    const done = () => setPending(false)
    // the app reports the error in its own onItemDrop
    result.then(done, done)
  }
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: `item:${id}`,
    data: { label: name, item: { id, track } } satisfies DragSource,
    disabled: off,
  })

  // Planned, it usually leaves the list: a keyboard goes on with the next one
  const ref = useRef<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    return () => {
      if (!el?.contains(document.activeElement)) return
      const items = [...document.querySelectorAll<HTMLElement>('[data-calendar-drag-item][tabindex]')]
      const at = items.indexOf(el)
      ;(items[at + 1] ?? items[at - 1])?.focus()
    }
  }, [])

  return (
    <div
      ref={el => {
        ref.current = el
        setNodeRef(el)
        // only the item itself takes the keys: space on a button inside is that button's
        setActivatorNodeRef(el)
      }}
      data-calendar-drag-item=''
      aria-busy={pending || undefined}
      {...(inside &&
        !disabled && {
          // not a button: it may hold buttons
          role: 'group',
          tabIndex: 0,
          'aria-label': name,
          'aria-roledescription': t('business.calendar.movableItem'),
          'aria-describedby': attributes['aria-describedby'],
        })}
      {...listeners}
      className={cn(
        inside &&
          !disabled &&
          'cursor-grab touch-manipulation select-none rounded-md [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        (isDragging || pending) && 'opacity-50',
        className
      )}
    >
      {children}
    </div>
  )
}
