'use client'

import { useEffect, type RefObject } from 'react'
import type { Column } from '@tanstack/react-table'
import { ActionsHeader } from './actions-header'

/**
 * Only the column built from `actionsConfig` is pinned. An app's own column with
 * the id `actions` can sit anywhere, hold anything and have any width: pinning
 * it could cover the columns after it.
 * @internal
 */
export const isPinnedActions = <TData>(column: Column<TData, unknown>) =>
  column.columnDef.header === ActionsHeader

/** The scroll box of a table with a pinned column; `isolate` keeps the z-indexes below inside it. @internal */
export const PINNED_BOX_CLASS = 'group/table isolate'

/**
 * A pinned header or body cell; every class waits for `usePinnedActions`, so a
 * table that fits is untouched. Row tints are translucent, so three layers hide
 * the text that scrolls below: the cell inherits the row's background in any
 * state, `before` covers it with the opaque surface (`before:bg-*`: the color the
 * table sits on), and `after` inherits the tint again, on top. `after` also redraws
 * the row's focus outline, which the cell covers. z-[9]: under the sticky header (z-10).
 * @internal
 */
export const PINNED_CELL_CLASS = [
  'group-data-[pin-actions]/table:sticky right-0 z-[9]',
  'group-data-[pin-actions]/table:bg-inherit bg-clip-padding transition-none',
  'before:absolute before:inset-0 before:-z-20 before:hidden before:bg-background group-data-[pin-actions]/table:before:block',
  'group-data-[more-columns]/table:before:border-l before:border-border',
  'after:absolute after:inset-0 after:-z-10 after:hidden after:bg-inherit group-data-[pin-actions]/table:after:block',
  '[tr:focus-visible>&]:after:shadow-[inset_0_2px_hsl(var(--ring)),inset_0_-2px_hsl(var(--ring)),inset_-2px_0_hsl(var(--ring))]',
].join(' ')

/**
 * Marks the scroll box: `data-pin-actions` while its table is wider than it, and
 * `data-more-columns` while some of that width is hidden behind the pinned column.
 * Written to the DOM, with no render per scroll. Not CSS: `scroll-state()` queries are
 * Chromium-only, and a scroll-driven animation needs keyframes that the app's Tailwind
 * build does not have.
 * @param shown whether the box holds the table now (loading, empty and cards do not)
 * @internal
 */
export function usePinnedActions(ref: RefObject<HTMLElement | null>, shown = true) {
  useEffect(() => {
    const box = ref.current
    const table = box?.querySelector('table')
    if (!shown || !box || !table) return
    const update = () => {
      const column = box.querySelector<HTMLElement>('th[data-pinned]')
      const hidden = box.scrollWidth - box.clientWidth
      // a column of several buttons on a narrow screen would leave no room to read the others
      const pin = !!column && hidden > 1 && column.offsetWidth <= box.clientWidth / 2
      box.toggleAttribute('data-pin-actions', pin)
      box.toggleAttribute('data-more-columns', pin && hidden - box.scrollLeft > 1)
    }
    update()
    box.addEventListener('scroll', update, { passive: true })
    const resize = new ResizeObserver(update)
    resize.observe(box)
    resize.observe(table)
    return () => {
      box.removeEventListener('scroll', update)
      resize.disconnect()
      box.removeAttribute('data-pin-actions')
      box.removeAttribute('data-more-columns')
    }
  }, [ref, shown])
}
