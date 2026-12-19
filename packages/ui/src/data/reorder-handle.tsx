'use client'

import type { KeyboardEvent } from 'react'
import type { useSortable } from '@dnd-kit/sortable'
import { GripVertical } from 'lucide-react'
import { useTelamonjsT } from '../i18n/use-t'
import { cn } from '../utils/cn'

type Sortable = ReturnType<typeof useSortable>

/**
 * The grip button of a reorderable item: dragged with the pointer (dnd-kit's
 * listeners), moved with the up and down arrow keys while focused.
 * @internal shared by `SortableList` and the reorderable `DataTable`
 */
export function ReorderHandle({
  activatorRef,
  attributes,
  listeners,
  name,
  disabled,
  reason,
  onArrow,
}: {
  activatorRef: Sortable['setActivatorNodeRef']
  attributes: Sortable['attributes']
  listeners: Sortable['listeners']
  name: string
  disabled: boolean
  reason?: string
  onArrow: (delta: number) => void
}) {
  const t = useTelamonjsT()
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    e.stopPropagation() // not the row's own keys
    onArrow(e.key === 'ArrowUp' ? -1 : 1)
  }
  return (
    <button
      type='button'
      ref={activatorRef}
      {...attributes}
      {...listeners}
      // a real button, so the role dnd-kit sets on a div is not needed
      role={undefined}
      aria-label={t('data.reorderHandle', { item: name })}
      aria-keyshortcuts='ArrowUp ArrowDown'
      aria-disabled={disabled || undefined}
      title={reason || undefined}
      onKeyDown={onKeyDown}
      // the handle is not a click on the row
      onClick={e => e.stopPropagation()}
      className={cn(
        'inline-flex h-7 w-7 shrink-0 touch-none items-center justify-center rounded text-muted-foreground outline-none',
        'hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring',
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-grab active:cursor-grabbing'
      )}
    >
      <GripVertical className='h-4 w-4' aria-hidden='true' />
    </button>
  )
}
