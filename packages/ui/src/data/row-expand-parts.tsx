'use client'

import type { ReactNode } from 'react'
import type { CellContext, Column, Row } from '@tanstack/react-table'
import { ChevronDown } from 'lucide-react'
import { cn } from '../utils'
import { useTelamonjsT } from '../i18n/use-t'
import { RowExpandContext, SubRowContext, useRowExpandState, type RowExpandState } from './row-expand'

/** @internal */
export function RowExpandProvider<T>({ value, children }: { value: RowExpandState<T> | undefined; children: ReactNode }) {
  return (
    <RowExpandContext.Provider value={value as RowExpandState<unknown> | undefined}>{children}</RowExpandContext.Provider>
  )
}

/**
 * The touch area of an arrow on a card below md, 44x44 around the same 32 px button. It grows up,
 * down and to the left: the "..." menu is at its right. Not in a table row, which is lower than that.
 */
const CARD_TOUCH_CLASS =
  "relative max-md:after:absolute max-md:after:-inset-y-1.5 max-md:after:-left-3 max-md:after:right-0 max-md:after:content-['']"

/** The arrow of a row; nothing on a row that cannot open. @internal */
export function RowExpandArrow<T>({ row, inCard = false }: { row: Row<T>; inCard?: boolean }) {
  const t = useTelamonjsT()
  const expand = useRowExpandState<T>()
  if (!expand?.canExpand(row)) return null
  const open = expand.isOpen(row)
  const label = expand.rowLabel(row.original)
  return (
    <button
      type='button'
      aria-expanded={open}
      aria-controls={open ? expand.contentId(row) : undefined}
      aria-label={label ? t('list.rowDetailsOf', { label }) : t('list.rowDetails')}
      onClick={() => expand.toggle(row)}
      // negative margins: the hit area does not make the row taller
      className={cn(
        '-m-1 block rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-expanded:text-primary max-md:-m-2 max-md:p-2',
        inCard && CARD_TOUCH_CLASS
      )}
    >
      <ChevronDown
        aria-hidden='true'
        className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', !open && '-rotate-90')}
      />
    </button>
  )
}

/** Cell of the arrow column, a stable component (see `ReorderCell`). @internal */
export function ExpandCell<TData, TValue>({ row }: CellContext<TData, TValue>) {
  return <RowExpandArrow row={row} />
}

const columnsOf = <T,>(row: Row<T>) => ({
  columns: row.getVisibleCells().map(cell => cell.column as Column<unknown, unknown>),
  knownIds: row.getAllCells().map(cell => cell.column.id),
})

/**
 * What an open row shows, as the table rows after it. `cellClass`: the classes of the
 * parent row's cells.
 * @internal
 */
export function OpenRow<T>({ row, cellClass }: { row: Row<T>; cellClass: (column: Column<T, unknown>) => string }) {
  const expand = useRowExpandState<T>()!
  const content = expand.render(row.original)
  if (expand.layout === 'rows') {
    return (
      <SubRowContext.Provider value={{ ...columnsOf(row), cellClass: cellClass as (c: Column<unknown, unknown>) => string }}>
        {content}
      </SubRowContext.Provider>
    )
  }
  return (
    <tr id={expand.contentId(row)}>
      <td colSpan={row.getVisibleCells().length} className='p-0'>
        {/* sticky, and as wide as the scroll box (useRowBoxWidth): a wide table scrolls behind it.
            z-0 keeps z-indexes of the content under the sticky header */}
        <div className='sticky left-0 z-0 w-[var(--row-box,100%)] overflow-x-auto whitespace-normal border-l-[3px] border-primary bg-muted/30 py-3 pl-9 pr-3'>
          {content}
        </div>
      </td>
    </tr>
  )
}

/** What an open row shows inside its card; nothing while it is closed. @internal */
export function OpenCardContent<T>({ row, className }: { row: Row<T>; className?: string }) {
  const expand = useRowExpandState<T>()
  if (!expand?.isOpen(row)) return null
  return (
    <div
      id={expand.contentId(row)}
      // a click in here is not a click on the card (isOwnRowClick)
      data-row-content=''
      className={cn('cursor-auto overflow-x-auto border-l-[3px] border-primary bg-muted/30 p-3 text-sm', className)}
    >
      <CardContent row={row} expand={expand} />
    </div>
  )
}

function CardContent<T>({ row, expand }: { row: Row<T>; expand: RowExpandState<T> }) {
  const content = expand.render(row.original)
  if (expand.layout === 'content') return content
  return <SubRowContext.Provider value={columnsOf(row)}>{content}</SubRowContext.Provider>
}
