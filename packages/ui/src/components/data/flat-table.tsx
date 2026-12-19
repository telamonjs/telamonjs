'use client'

import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'
import { EmptyState, type EmptyStateProps } from '../crud/empty-state'
import { isOwnRowClick, ROW_FOCUS_CLASS, rowKeyboardProps, SELECTED_ROW_CLASS } from '../../data/row-click'
import { isMessageRef, type MessageRef } from '../../i18n/msg'
import { useText } from '../../i18n/use-t'

export interface FlatTableColumn<T> {
  /** Column key; without `render`, the cell shows `row[key]` (dot paths read nested values; empty is "-") */
  key: string
  /** Header text (`msg()` resolves in the active locale) or any node */
  header: ReactNode | MessageRef
  render?: (row: T, index: number) => ReactNode
  /** On the `th` and on every `td` of the column (alignment, width, `tabular-nums`) */
  className?: string
  /** On the `th` only, after `className` (e.g. the header background of a sticky column) */
  headerClassName?: string
}

export interface FlatTableProps<T> {
  data: T[]
  /** `false`/`null`/`undefined` entries are skipped: `isAdmin && { key: 'cost', … }` */
  columns: Array<FlatTableColumn<T> | false | null | undefined>
  /** Row key (default: the index) */
  rowKey?: (row: T, index: number) => string
  /**
   * What a row click does (e.g. open the view). The row is focusable and Enter/Space
   * activate it; a click on a button, link or field inside the row keeps its own meaning.
   */
  onRowClick?: (row: T) => void
  /** Accessible name of a clickable row ("Open INV-42"). Default: the row's text */
  rowLabel?: (row: T) => string
  rowClassName?: (row: T) => string | undefined
  /**
   * The row shown as selected (the open record of a master-detail list): it gets
   * `aria-selected="true"`, `data-state="selected"` and the selected background.
   */
  isRowSelected?: (row: T) => boolean
  /** No rows: the `EmptyState` with these props. Without `empty`, an empty table renders nothing */
  empty?: EmptyStateProps
  /** Header stays visible while the table scrolls. Default: `true` */
  stickyHeader?: boolean
  /** Below the rows, inside the box (a "list truncated" note, a "load more") */
  footer?: ReactNode
  /** Classes of the scroll box (default `max-h-full`: the table scrolls inside its parent's height) */
  className?: string
}

const cellValue = (row: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], row)

/**
 * A plain table without paging or sorting, for lists the app builds itself (an import preview,
 * the items of a record, an audit trail): `ReportTable`'s columns, a sticky header, a row click
 * that works from the keyboard and the `EmptyState` when there are no rows. For server-side
 * paging, sorting and row actions, use `ListPage`/`DataTable`.
 *
 * @category Data
 */
export function FlatTable<T>({
  data,
  columns,
  rowKey,
  onRowClick,
  rowLabel,
  rowClassName,
  isRowSelected,
  empty,
  stickyHeader = true,
  footer,
  className,
}: FlatTableProps<T>) {
  const text = useText()
  if (!data.length) return empty ? <EmptyState className='py-16' {...empty} /> : null
  const cols = columns.filter((c): c is FlatTableColumn<T> => !!c)
  return (
    <div className={cn('max-h-full overflow-auto rounded-lg border bg-card', className)}>
      <table className='w-full text-sm'>
        <thead className={cn('text-left text-xs text-muted-foreground', stickyHeader && 'sticky top-0 z-10 bg-card')}>
          <tr className='border-b bg-muted/40'>
            {cols.map((c) => (
              <th key={c.key} className={cn('px-3 py-2 font-medium', c.className, c.headerClassName)}>
                {isMessageRef(c.header) ? text(c.header) : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => {
            const selected = isRowSelected?.(row) || undefined
            return (
            <tr
              key={rowKey ? rowKey(row, i) : i}
              aria-selected={selected}
              data-state={selected && 'selected'}
              className={cn(
                'border-b align-top last:border-0',
                onRowClick && cn('cursor-pointer hover:bg-muted/40', ROW_FOCUS_CLASS),
                selected && SELECTED_ROW_CLASS,
                rowClassName?.(row)
              )}
              onClick={onRowClick && ((e) => isOwnRowClick(e) && onRowClick(row))}
              {...rowKeyboardProps(onRowClick && (() => onRowClick(row)), rowLabel?.(row))}
            >
              {cols.map((c) => (
                <td key={c.key} className={cn('px-3 py-2', c.className)}>
                  {c.render ? c.render(row, i) : String(cellValue(row, c.key) ?? '-')}
                </td>
              ))}
            </tr>
            )
          })}
        </tbody>
      </table>
      {footer}
    </div>
  )
}
