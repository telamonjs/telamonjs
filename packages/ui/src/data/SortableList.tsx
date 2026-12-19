'use client'

import type { KeyboardEvent, ReactNode } from 'react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { useTelamonjsT, useText } from '../i18n/use-t'
import type { I18nText } from '../i18n/msg'
import { cn } from '../utils/cn'
import { useReorder, type ReorderHandler } from './use-reorder'

/** What `renderItem` gets besides the item. */
export interface SortableItemControls {
  /** The drag handle (a grip button): place it where the item should be grabbed. */
  handle: ReactNode
  index: number
  isFirst: boolean
  isLast: boolean
  /** Move one place up or down and save, for buttons of your own (a pointer-only way to reorder). */
  moveUp: () => void
  moveDown: () => void
}

export interface SortableListProps<T> {
  items: readonly T[]
  getId: (item: T) => string
  /** The item's name in the handle's label and the announcements. Default: its id. */
  getLabel?: (item: T) => string
  renderItem: (item: T, controls: SortableItemControls) => ReactNode
  /**
   * Saves the new order (every id, in order). The list shows it at once; a
   * rejection puts the order of `items` back and toasts the error.
   */
  onReorder: ReorderHandler
  /** Turns reordering off; a text says why (the handles' tooltip). */
  disabled?: boolean | I18nText
  /** Accessible name of the list. */
  label?: I18nText
  className?: string
  /** Classes on each item (`<li>`). */
  itemClassName?: string
}

/**
 * A list the user reorders by dragging a handle (mouse or touch) or, with the
 * handle focused, with the up and down arrow keys. Each move is announced and
 * saved through `onReorder`, optimistically.
 */
export function SortableList<T>({
  items,
  getId,
  getLabel,
  renderItem,
  onReorder,
  disabled,
  label,
  className,
  itemClassName,
}: SortableListProps<T>) {
  const t = useTelamonjsT()
  const text = useText()
  const { ordered, ids, labelOf, moveTo, moveBy, announcement } = useReorder({ items, getId, getLabel, onReorder })
  const off = disabled !== undefined && disabled !== false
  const reason = typeof disabled === 'boolean' ? undefined : text(disabled)
  // the pointer moves only after a few pixels, so a click on the handle stays a click
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  const position = (id: string | number) => ids.indexOf(String(id)) + 1
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('data.reorderPicked', { item: labelOf(String(active.id)) }),
    onDragOver: ({ active, over }) =>
      over ? t('data.reorderMoved', { item: labelOf(String(active.id)), position: position(over.id), total: ids.length }) : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('data.reorderMoved', { item: labelOf(String(active.id)), position: position(over.id), total: ids.length })
        : t('data.reorderCancelled', { item: labelOf(String(active.id)) }),
    onDragCancel: ({ active }) => t('data.reorderCancelled', { item: labelOf(String(active.id)) }),
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over) moveTo(String(active.id), ids.indexOf(String(over.id)))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t('data.reorderInstructions') } }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy} disabled={off}>
        <ul aria-label={text(label)} className={cn('flex flex-col gap-2', className)}>
          {ordered.map((item, index) => {
            const id = ids[index]
            return (
              <SortableItem
                key={id}
                id={id}
                name={labelOf(id)}
                disabled={off}
                reason={reason}
                onArrow={delta => moveBy(id, delta)}
                className={itemClassName}
              >
                {handle =>
                  renderItem(item, {
                    handle,
                    index,
                    isFirst: index === 0,
                    isLast: index === ordered.length - 1,
                    moveUp: () => moveBy(id, -1),
                    moveDown: () => moveBy(id, 1),
                  })
                }
              </SortableItem>
            )
          })}
        </ul>
      </SortableContext>
      <div role='status' aria-live='polite' className='sr-only'>
        {announcement}
      </div>
    </DndContext>
  )
}

function SortableItem({
  id,
  name,
  disabled,
  reason,
  onArrow,
  className,
  children,
}: {
  id: string
  name: string
  disabled: boolean
  reason?: string
  onArrow: (delta: number) => void
  className?: string
  children: (handle: ReactNode) => ReactNode
}) {
  const t = useTelamonjsT()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  })

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    onArrow(e.key === 'ArrowUp' ? -1 : 1)
  }

  const handle = (
    <button
      type='button'
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      // a real button, so the role dnd-kit sets on a div is not needed
      role={undefined}
      aria-label={t('data.reorderHandle', { item: name })}
      aria-keyshortcuts='ArrowUp ArrowDown'
      aria-disabled={disabled || undefined}
      title={reason}
      onKeyDown={onKeyDown}
      className={cn(
        'inline-flex h-7 w-7 shrink-0 touch-none items-center justify-center rounded text-muted-foreground outline-none',
        'hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring',
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-grab active:cursor-grabbing'
      )}
    >
      <GripVertical className='h-4 w-4' aria-hidden='true' />
    </button>
  )

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative', isDragging && 'z-10 opacity-70', className)}
    >
      {children(handle)}
    </li>
  )
}
