'use client'

import type { ReactNode } from 'react'
import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useText } from '../i18n/use-t'
import type { I18nText } from '../i18n/msg'
import { cn } from '../utils/cn'
import { ReorderHandle } from './reorder-handle'
import { useReorder, useReorderDnd, type ReorderHandler } from './use-reorder'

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
  const text = useText()
  const state = useReorder({ items, getId, getLabel, onReorder })
  const { ordered, ids, labelOf, moveBy, announcement } = state
  const dnd = useReorderDnd(state)
  const off = disabled !== undefined && disabled !== false
  const reason = typeof disabled === 'boolean' ? undefined : text(disabled)

  return (
    <DndContext {...dnd} collisionDetection={closestCenter}>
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
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  })
  const handle = (
    <ReorderHandle
      activatorRef={setActivatorNodeRef}
      attributes={attributes}
      listeners={listeners}
      name={name}
      disabled={disabled}
      reason={reason}
      onArrow={onArrow}
    />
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
