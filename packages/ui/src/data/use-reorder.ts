'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { arrayMove } from '@dnd-kit/sortable'
import { useTelamonjsT } from '../i18n/use-t'
import { getErrorMessage } from '../utils/error-message'
import { wasToasted } from '../utils/toasted-error'

/** Saves a new order: every id, in the order the user left them. A rejection puts the server's order back. */
export type ReorderHandler = (ids: string[]) => Promise<void> | void

/**
 * The order a reorderable list shows: the parent's `items`, or the order the
 * user just made while it is being saved. A new `items` (the parent refetched)
 * replaces it; a rejected save drops it, so the list shows the server's order
 * again, and toasts the error.
 * @internal shared by `SortableList` and the reorderable `DataTable`
 */
export function useReorder<T>({
  items,
  getId,
  getLabel,
  onReorder,
}: {
  items: readonly T[]
  getId: (item: T) => string
  getLabel?: (item: T) => string
  onReorder: ReorderHandler
}) {
  const t = useTelamonjsT()
  const [override, setOverride] = useState<readonly string[] | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [seenItems, setSeenItems] = useState(items)
  if (seenItems !== items) {
    setSeenItems(items)
    setOverride(null)
  }

  let ordered: readonly T[] = items
  if (override) {
    const byId = new Map(items.map(item => [getId(item), item]))
    const listed = override.flatMap(id => (byId.has(id) ? [byId.get(id) as T] : []))
    // ponytail: an item the parent added while a save is in flight goes last until the refetch
    ordered = [...listed, ...items.filter(item => !override.includes(getId(item)))]
  }
  const ids = ordered.map(getId)
  const labelOf = (id: string) => {
    const item = ordered[ids.indexOf(id)]
    return item !== undefined && getLabel ? getLabel(item) : id
  }

  /** Moves `id` to index `to` (clamped moves past either end are ignored) and saves. */
  const moveTo = (id: string, to: number) => {
    const from = ids.indexOf(id)
    if (from < 0 || to < 0 || to >= ids.length || to === from) return
    const next = arrayMove(ids, from, to)
    setOverride(next)
    setAnnouncement(t('data.reorderMoved', { item: labelOf(id), position: to + 1, total: next.length }))
    Promise.resolve()
      .then(() => onReorder(next))
      .catch((err: unknown) => {
        setOverride(null)
        if (!wasToasted(err)) toast.error(getErrorMessage(err) ?? t('data.reorderFailed'))
      })
  }
  const moveBy = (id: string, delta: number) => moveTo(id, ids.indexOf(id) + delta)

  return { ordered, ids, labelOf, moveTo, moveBy, announcement }
}
