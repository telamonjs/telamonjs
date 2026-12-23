'use client'

import React, { useRef } from 'react'
import {
  ColumnDef,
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
import { isOwnRowClick, ROW_FOCUS_CLASS, rowKeyboardProps, rowLinkProps } from '../row-click'
import { RowLinkAnchor } from '../row-link-anchor'
import { useRowNavigate } from '../use-row-navigate'
import { ViewMode } from './types'
import {
  isPinnedActions,
  PINNED_BOX_CLASS,
  PINNED_CELL_CLASS,
  usePinnedActions,
} from './pinned-actions'
import { BodyRow } from './reorder-rows'
import { useTelamonjsT } from '../../i18n/use-t'

export interface TableDesktopViewProps<TData, TValue> {
  table: TanStackTable<TData>
  /** Original (user-provided) column definitions, used by SkeletonTable. */
  columns: ColumnDef<TData, TValue>[]
  sorting: SortingState
  loading: boolean
  manualPagination: boolean
  storePageSize: number
  pageSize: number
  viewMode: ViewMode
  expandedRows: Record<string, boolean>
  enableExpandableRows: boolean
  expandableRowContent?: (row: TData) => React.ReactNode
  /** Absent: the rows are not clickable. */
  handleRowClick?: (row: TData) => void
  rowLabel?: (row: TData) => string | undefined
  /** The page a row opens, as a link (wins over `handleRowClick` for the rows it answers). */
  rowHref?: (row: TData) => string | undefined
  emptyTitle: string
  emptyDescription: string
  /** Empty-state icon (a Lucide icon name); default a list icon. */
  emptyIcon?: string
  /** Semantic level of the empty-state title (default 2). Visual size is unchanged. */
  headingLevel?: HeadingLevel
  enableAdd: boolean
  readOnly: boolean
  handleAdd: () => void
}

/**
 * Desktop table rendering: header groups with multi-sort indicators,
 * animated body rows, expandable row content, skeleton loading, and
 * the empty state with optional "add item" action.
 *
 * @internal Extracted from DataTable.tsx (desktop table render)
 */
export function TableDesktopView<TData, TValue>({
  table,
  columns,
  sorting,
  loading,
  manualPagination,
  storePageSize,
  pageSize,
  viewMode,
  expandedRows,
  enableExpandableRows,
  expandableRowContent,
  handleRowClick,
  rowLabel,
  rowHref,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  headingLevel = 2,
  enableAdd,
  readOnly,
  handleAdd,
}: TableDesktopViewProps<TData, TValue>) {
  const t = useTelamonjsT()
  const navigate = useRowNavigate()
  const Heading = `h${headingLevel}` as const
  const boxRef = useRef<HTMLDivElement>(null)
  usePinnedActions(boxRef)
  return (
    <div ref={boxRef} className={cn('overflow-x-auto', PINNED_BOX_CLASS)}>
      <Table className='min-w-full'>
        <TableHeader>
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
                      'h-12 border-b font-semibold',
                      header.column.getCanSort() && 'cursor-pointer select-none',
                      isPinnedActions(header.column) &&
                        // the header's tint is on the thead, not on its row
                        cn(PINNED_CELL_CLASS, 'before:bg-card after:bg-muted/50')
                    )}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <div className='flex items-center space-x-2'>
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
            // Widening TValue -> unknown is safe (SkeletonTable only counts columns);
            // the explicit cast avoids a check-order-dependent TS variance failure
            // on the ColumnDef union (TS2322 that appears/disappears with unrelated files).
            columns={columns as ColumnDef<TData, unknown>[]}
            rows={
              manualPagination
                ? storePageSize
                : table.getState().pagination?.pageSize || pageSize
            }
          />
        ) : (
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map(row => {
                const rowId =
                  table.options.getRowId?.(row.original, row.index) ||
                  String(row.index)
                const isExpanded = expandedRows[rowId]
                const href = rowHref?.(row.original)
                const label = rowLabel?.(row.original)

                return (
                  <React.Fragment key={row.id}>
                    {/* Main row */}
                    <BodyRow
                      id={row.id}
                      className={cn(
                        'border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted group',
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
                        <TableCell
                          key={cell.id}
                          className={cn(
                            'transition-colors whitespace-nowrap',
                            getDensityStyles(viewMode),
                            isPinnedActions(cell.column) &&
                              cn(PINNED_CELL_CLASS, 'before:bg-card')
                          )}
                        >
                          {index === 0 && href && (
                            <RowLinkAnchor href={href} label={label ?? t('common.openRecord')} />
                          )}
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </BodyRow>

                    {/* Expanded content row */}
                    {enableExpandableRows &&
                      expandableRowContent &&
                      isExpanded && (
                        <TableRow>
                          <TableCell
                            colSpan={row.getVisibleCells().length}
                            className='p-0'
                          >
                            <div className='overflow-hidden animate-in fade-in-0 duration-200 motion-reduce:animate-none'>
                              <div className='p-4 bg-muted/30'>
                                {expandableRowContent(row.original)}
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                  </React.Fragment>
                )
              })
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
                    <Heading className='mt-2 text-sm font-semibold'>
                      {emptyTitle}
                    </Heading>
                    <p className='mt-1 text-sm text-muted-foreground'>
                      {emptyDescription}
                    </p>
                    {enableAdd && !readOnly && (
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
