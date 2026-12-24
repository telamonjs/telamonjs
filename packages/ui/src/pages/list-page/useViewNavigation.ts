'use client'

import { useEffect, useRef, useState } from 'react'
import type { ViewDialogNavigation } from '../../components/dialog/DialogNavigation'

interface UseViewNavigationParams<TData> {
  /** `dialogs.view.navigation` */
  enabled: boolean
  /** The record in the view dialog (`null`: closed) */
  id: string | null
  /** The rows the list has loaded */
  rows: TData[]
  /** Infinite list: how to go past the last loaded row (a paginated one stops at its page) */
  nextPage?: { has: boolean; isFetching: boolean; fetch: () => void }
  onShow: (id: string) => void
}

/**
 * The neighbours of the open record among the rows of the list, `undefined` for a record that is
 * not one of them (a link).
 *
 * @internal
 */
export function useViewNavigation<TData>({
  enabled,
  id,
  rows,
  nextPage,
  onShow,
}: UseViewNavigationParams<TData>): ViewDialogNavigation | undefined {
  // Closing clears `id` first: the buttons stay for the exit animation
  const [shownId, setShownId] = useState(id)
  if (id !== null && id !== shownId) setShownId(id)

  const idAt = (i: number) => {
    const row = rows[i] as { id?: unknown } | undefined
    return row && String(row.id)
  }
  const at = enabled && shownId !== null ? rows.findIndex((_, i) => idAt(i) === shownId) : -1
  const previousId = idAt(at - 1)
  const nextId = at < 0 ? undefined : idAt(at + 1)
  const isFetching = nextPage?.isFetching ?? false

  // "Next" at the last loaded row: the record that waits for the next page
  const waiting = useRef<string | null>(null)
  const wasFetching = useRef(false)
  useEffect(() => {
    if (waiting.current !== null) {
      if (waiting.current === id && nextId !== undefined) onShow(nextId)
      // Shown, left (closed, previous) or failed: a later refresh must not move the reader
      if (waiting.current !== id || nextId !== undefined || (wasFetching.current && !isFetching))
        waiting.current = null
    }
    wasFetching.current = isFetching
  }, [id, nextId, isFetching, onShow])

  if (at < 0) return undefined
  return {
    onPrevious: previousId === undefined ? undefined : () => onShow(previousId),
    onNext:
      nextId !== undefined
        ? () => onShow(nextId)
        : nextPage?.has
          ? () => {
              waiting.current = id
              if (!isFetching) nextPage.fetch()
            }
          : undefined,
    loading: nextId === undefined && isFetching,
  }
}
