'use client'

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { PointerSensor, useSensor, useSensors, type Announcements, type DragEndEvent } from '@dnd-kit/core'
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

  // memoized: a table takes it as its data, and a new array each render would rebuild its rows
  const ordered = useMemo((): readonly T[] => {
    if (!override) return items
    const byId = new Map(items.map(item => [getId(item), item]))
    const listed = override.flatMap(id => (byId.has(id) ? [byId.get(id) as T] : []))
    // ponytail: an item the parent added while a save is in flight goes last until the refetch
    return [...listed, ...items.filter(item => !override.includes(getId(item)))]
  }, [items, override, getId])
  const ids = ordered.map(getId)
  const labelOf = (id: string) => {
    const item = ordered[ids.indexOf(id)]
    return item !== undefined && getLabel ? getLabel(item) : id
  }

  // The move functions are stable (a table builds its row menu from them) and
  // read the latest order when they run, never during a render.
  const latest = useRef({ ids, labelOf, onReorder, t })
  useLayoutEffect(() => {
    latest.current = { ids, labelOf, onReorder, t }
  })

  /** Moves `id` to index `to` (moves past either end are ignored) and saves. */
  const moveTo = useCallback((id: string, to: number) => {
    const { ids: current, labelOf: nameOf, onReorder: save, t: tr } = latest.current
    const from = current.indexOf(id)
    if (from < 0 || to < 0 || to >= current.length || to === from) return
    const next = arrayMove(current, from, to)
    // the next move, before the re-render, starts from this order
    latest.current = { ...latest.current, ids: next }
    setOverride(next)
    setAnnouncement(tr('data.reorderMoved', { item: nameOf(id), position: to + 1, total: next.length }))
    Promise.resolve()
      .then(() => save(next))
      .catch((err: unknown) => {
        setOverride(null)
        if (!wasToasted(err)) toast.error(getErrorMessage(err) ?? tr('data.reorderFailed'))
      })
  }, [])
  const moveBy = useCallback(
    (id: string, delta: number) => moveTo(id, latest.current.ids.indexOf(id) + delta),
    [moveTo]
  )

  return { ordered, ids, labelOf, moveTo, moveBy, announcement }
}

/**
 * dnd-kit's sensors, announcements and drop handler over a `useReorder` state.
 * @internal
 */
export function useReorderDnd(state: Pick<ReturnType<typeof useReorder>, 'ids' | 'labelOf' | 'moveTo'>) {
  const t = useTelamonjsT()
  const { ids, labelOf, moveTo } = state
  // the pointer moves only after a few pixels, so a click on the handle stays a click
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const position = (id: string | number) => ids.indexOf(String(id)) + 1
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('data.reorderPicked', { item: labelOf(String(active.id)) }),
    onDragOver: ({ active, over }) =>
      over ? t('data.reorderMoved', { item: labelOf(String(active.id)), position: position(over.id), total: ids.length }) : undefined,
    // a drop is announced once, by the list's own live region (moveTo), as a keyboard move is
    onDragEnd: ({ active, over }) => (over ? undefined : t('data.reorderCancelled', { item: labelOf(String(active.id)) })),
    onDragCancel: ({ active }) => t('data.reorderCancelled', { item: labelOf(String(active.id)) }),
  }
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over) moveTo(String(active.id), ids.indexOf(String(over.id)))
  }
  return {
    sensors,
    onDragEnd,
    accessibility: { announcements, screenReaderInstructions: { draggable: t('data.reorderInstructions') } },
  }
}
