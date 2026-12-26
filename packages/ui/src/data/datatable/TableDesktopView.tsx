'use client'

import { useRef, type ReactNode } from 'react'
import {
  type Column,
  type Row,
  SortingState,
  Table as TanStackTable,
  flexRender,
} from '@tanstack/react-table'
import { ArrowUpDown, ArrowUp, ArrowDown, List, Plus } from 'lucide-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../ui/table'
import { Button } from '../../ui/button'
import { Badge } from '../../ui/badge'
import { cn } from '../../utils'
import { renderIcon } from '../../utils/icon'
import type { HeadingLevel } from '../../ui/heading-level'
import { SkeletonTable } from '../../components/skeletons/SkeletonTable'
import { getDensityStyles } from './density'
import { isOwnRowClick, ROW_FOCUS_CLASS, rowKeyboardProps, rowLinkProps, SELECTED_ROW_CLASS } from '../row-click'
import { RowLinkAnchor } from '../row-link-anchor'
import { useRowNavigate } from '../use-row-navigate'
import { columnAlign, columnWidth } from '../column-width'
import { ViewMode } from './types'
import {
  isPinnedActions,
  PINNED_BOX_CLASS,
  PINNED_CELL_CLASS,
  usePinnedActions,
} from './pinned-actions'
import { LIST_LOOK } from '../list-look'
import { useListDefaults } from '../../providers/ListDefaultsProvider'
import { BodyRow, ReorderCell } from './reorder-rows'
import {
  expandCellClass,
  OPEN_ROW_CLASS,
  useRowBoxWidth,
  type RowExpandState,
} from '../row-expand'
import { OpenRow } from '../row-expand-parts'
import { useTelamonjsT } from '../../i18n/use-t'
import { GREY_ON_TINT_HOVER } from '../../utils/grey-on-tint'

export interface TableDesktopViewProps<TData> {
  table: TanStackTable<TData>
  /** Inside DataTable's card; without it, on the page background. */
  framed: boolean
  /** The look of an infinite list, in a scroll box of its own (needs a height-bounded flex column). */
  listLook?: boolean
  sorting: SortingState
  loading: boolean
  manualPagination: boolean
  storePageSize: number
  pageSize: number
  viewMode: ViewMode
  /** Rows that open in place. */
  rowExpand?: RowExpandState<TData>
  /** Absent: the rows are not clickable. */
  handleRowClick?: (row: TData) => void
  rowLabel?: (row: TData) => string | undefined
  /** The page a row opens, as a link (wins over `handleRowClick` for the rows it answers). */
  rowHref?: (row: TData) => string | undefined
  emptyTitle: string
  emptyDescription: string
  /** Empty-state icon (a Lucide icon name); default a list icon. */
  emptyIcon?: string
  /** Replaces the "Add item" button; `null` shows none. */
  emptyAction?: ReactNode
  /** Semantic level of the empty-state title (default 2). Visual size is unchanged. */
  headingLevel?: HeadingLevel
  enableAdd: boolean
  readOnly: boolean
  handleAdd: () => void
}

/** A list's handle column: as narrow as the handle, which does not make the row taller. */
const handleCellClass = <T,>(column: Column<T, unknown>) =>
  column.columnDef.cell === ReorderCell ? 'w-px py-0 pl-2 pr-0' : undefined

/**
 * Desktop table rendering: header groups with multi-sort indicators,
 * body rows, the content of open rows, skeleton loading, and
 * the empty state with optional "add item" action.
 *
 * @internal Extracted from DataTable.tsx (desktop table render)
 */
export function TableDesktopView<TData>({
  table,
  framed,
  listLook = false,
  sorting,
  loading,
  manualPagination,
  storePageSize,
  pageSize,
  viewMode,
  rowExpand,
  handleRowClick,
  rowLabel,
  rowHref,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  emptyAction,
  headingLevel = 2,
  enableAdd,
  readOnly,
  handleAdd,
}: TableDesktopViewProps<TData>) {
  const t = useTelamonjsT()
  const navigate = useRowNavigate()
  const Heading = `h${headingLevel}` as const
  const { uppercaseHeaders = true } = useListDefaults()
  const boxRef = useRef<HTMLDivElement>(null)
  usePinnedActions(boxRef)
  useRowBoxWidth(boxRef, Boolean(rowExpand))

  const cellClass = (column: Column<TData, unknown>) =>
    cn(
      listLook ? LIST_LOOK.cell : cn('transition-colors whitespace-nowrap', getDensityStyles(viewMode)),
      columnAlign(column.columnDef).cell,
      listLook && handleCellClass(column),
      // The "..." of Move up and Move down is taller than the other buttons: the row stays as high
      listLook && isPinnedActions(column) && 'h-10 py-1',
      isPinnedActions(column) && cn(PINNED_CELL_CLASS, framed && 'before:bg-card'),
      expandCellClass(column)
    )

  const renderRow = (row: Row<TData>, rowClass?: string) => {
    const href = rowHref?.(row.original)
    const label = rowLabel?.(row.original)
    return (
      <BodyRow
        key={row.id}
        id={row.id}
        className={cn(
          listLook
            ? cn(LIST_LOOK.row, LIST_LOOK.zebra, 'group', row.getIsSelected() && SELECTED_ROW_CLASS)
            : cn('border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted group', GREY_ON_TINT_HOVER),
          rowClass,
          (handleRowClick || href) && cn('cursor-pointer', ROW_FOCUS_CLASS)
        )}
        data-state={row.getIsSelected() && 'selected'}
        onClick={e => {
          if (handleRowClick && isOwnRowClick(e)) handleRowClick(row.original)
        }}
        {...rowKeyboardProps(
          handleRowClick && (() => handleRowClick(row.original)),
          label
        )}
        {...(href && rowLinkProps(href, navigate, label ?? t('common.openRecord')))}
      >
        {row.getVisibleCells().map((cell, index) => (
          <TableCell key={cell.id} className={cellClass(cell.column)} style={columnWidth(cell.column.columnDef)}>
            {index === 0 && href && (
              <RowLinkAnchor href={href} label={label ?? t('common.openRecord')} />
            )}
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </TableCell>
        ))}
      </BodyRow>
    )
  }

  const rows = table.getRowModel().rows
  return (
    <div
      ref={boxRef}
      {...(listLook && { tabIndex: 0, role: 'region', 'aria-label': t('list.recordsRegion') })}
      className={cn(
        listLook ? LIST_LOOK.box : 'overflow-x-auto',
        PINNED_BOX_CLASS,
        // the surface of the pinned cells, whatever the table sits on
        !framed && 'data-[pin-actions]:bg-background'
      )}
    >
      <Table className={listLook ? LIST_LOOK.table : 'min-w-full'}>
        <TableHeader className={listLook ? LIST_LOOK.header : undefined}>
          {table.getHeaderGroups().map(headerGroup => (
            <TableRow key={headerGroup.id} className='hover:bg-transparent'>
              {headerGroup.headers.map(header => {
                // Get sort index for multi-sort indicator
                const sortIndex = sorting.findIndex(
                  s => s.id === header.column.id
                )
                const isSorted = sortIndex !== -1
                const sortDirection = isSorted
                  ? sorting[sortIndex].desc
                    ? 'desc'
                    : 'asc'
                  : false

                return (
                  <TableHead
                    key={header.id}
                    data-pinned={isPinnedActions(header.column) || undefined}
                    className={cn(
                      // no bg here: TableHeader already paints bg-muted/50 —
                      // a second layer drops the header text below 4.5:1
                      listLook
                        ? cn(LIST_LOOK.head, uppercaseHeaders && LIST_LOOK.headUppercase, handleCellClass(header.column))
                        : 'h-12 border-b font-semibold',
                      columnAlign(header.column.columnDef).cell,
                      header.column.getCanSort() && 'cursor-pointer select-none',
                      isPinnedActions(header.column) &&
                        // the header's tint is on the thead, not on its row
                        cn(PINNED_CELL_CLASS, framed && 'before:bg-card', !listLook && 'after:bg-muted/50'),
                      expandCellClass(header.column)
                    )}
                    style={columnWidth(header.column.columnDef)}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <div className={cn('flex items-center gap-2', columnAlign(header.column.columnDef).head)}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                      {header.column.getCanSort() && (
                        <div className='flex items-center gap-1'>
                          {/* Sort indicator */}
                          {sortDirection === 'desc' ? (
                            <ArrowDown className='h-3 w-3' />
                          ) : sortDirection === 'asc' ? (
                            <ArrowUp className='h-3 w-3' />
                          ) : (
                            <ArrowUpDown className='h-3 w-3 opacity-50' />
                          )}
                          {/* Multi-sort badge (numbered indicator) */}
                          {isSorted && sorting.length > 1 && (
                            <Badge
                              variant='secondary'
                              className='h-4 w-4 p-0 flex items-center justify-center text-xs'
                            >
                              {sortIndex + 1}
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        {loading ? (
          <SkeletonTable
            // the columns of the header above, so that each bar sits under its own
            columns={table.getVisibleLeafColumns().map(column => column.columnDef)}
            rows={
              manualPagination
                ? storePageSize
                : table.getState().pagination?.pageSize || pageSize
            }
          />
        ) : rowExpand && rows.length > 0 ? (
          // One <tbody> per item: the row and what it opened
          rows.map(row => {
            const open = rowExpand.isOpen(row)
            return (
              <tbody
                key={row.id}
                id={open && rowExpand.layout === 'rows' ? rowExpand.contentId(row) : undefined}
                className='border-b last:border-b-0'
              >
                {renderRow(row, cn('border-b-0', open && OPEN_ROW_CLASS))}
                {open && <OpenRow row={row} cellClass={cellClass} />}
              </tbody>
            )
          })
        ) : (
          <TableBody>
            {rows.length ? (
              rows.map(row => renderRow(row))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={table.getAllColumns().length}
                  className='h-32'
                >
                  <div className='flex flex-col items-center justify-center text-center'>
                    {emptyIcon ? (
                      renderIcon(emptyIcon, 'h-8 w-8 text-muted-foreground/50')
                    ) : (
                      <List className='h-8 w-8 text-muted-foreground/50' />
                    )}
                    <Heading className='mt-2 text-sm font-semibold [overflow-wrap:anywhere]'>
                      {emptyTitle}
                    </Heading>
                    <p className='mt-1 text-sm text-muted-foreground'>
                      {emptyDescription}
                    </p>
                    {emptyAction && <div className='mt-4'>{emptyAction}</div>}
                    {emptyAction === undefined && enableAdd && !readOnly && (
                      <Button
                        variant='outline'
                        size='sm'
                        className='mt-4'
                        onClick={handleAdd}
                        data-testid='table-empty-add-item'
                      >
                        <Plus className='mr-2 h-4 w-4' />
                        {t('list.addItem')}
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        )}
      </Table>
    </div>
  )
}
