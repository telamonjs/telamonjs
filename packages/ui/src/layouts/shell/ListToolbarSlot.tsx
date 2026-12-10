'use client'

import { cn } from '../../utils'
import { useListToolbarSlot } from './SectionContext'

/**
 * The element a compact `AdminHeader` portals its actions into, at the end of
 * a `ListPage` toolbar. Renders nothing unless the ListPage is in a section.
 *
 * @internal Rendered by `ListPageToolbar` and the DataTable `TableToolbar`.
 */
export function ListToolbarSlot({ className }: { className?: string }) {
  const slot = useListToolbarSlot()
  if (!slot) return null
  const { register } = slot
  return <div ref={register} data-testid='list-toolbar-slot' className={cn('contents', className)} />
}
