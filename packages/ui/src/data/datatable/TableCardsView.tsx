'use client'

import React from 'react'
import { ColumnDef, Table } from '@tanstack/react-table'
import { Grid3X3 } from 'lucide-react'
import { SkeletonCard } from '../../components/skeletons/SkeletonCard'
import { PullToRefresh } from '../../components/utilities/PullToRefresh'
import { MobileCardImpl } from '../MobileCard'
import { OpenCardContent, RowExpandArrow } from '../row-expand-parts'
import { renderIcon } from '../../utils/icon'
import { DataTableCardActions } from './types'
import type { HeadingLevel } from '../../ui/heading-level'

export interface TableCardsViewProps<TData, TValue> {
  table: Table<TData>
  /** Original (user-provided) column definitions, used by MobileCard. */
  columns: ColumnDef<TData, TValue>[]
  loading: boolean
  manualPagination: boolean
  storePageSize: number
  pageSize: number
  emptyTitle: string
  emptyDescription: string
  /** Empty-state icon (a Lucide icon name); default a grid icon. */
  emptyIcon?: string
  emptyAction?: React.ReactNode
  /** Semantic level of the empty-state title (default 2). Visual size is unchanged. */
  headingLevel?: HeadingLevel
  onRefresh?: () => void
  cardComponent?: React.ComponentType<{
    data: TData
    onClick?: (data: TData) => void
  }>
  cardActions: DataTableCardActions<TData, TValue>
  handleRowClick?: (row: TData) => void
  rowLabel?: (row: TData) => string | undefined
  /** Rows that open in place: the arrow and the content go in the card. */
  expandable?: boolean
}

/**
 * Mobile/cards view: pull-to-refresh grid of MobileCard (or a custom card
 * component) with skeleton loading and empty state.
 *
 * @internal Extracted from DataTable.tsx (cards view render)
 */
export function TableCardsView<TData, TValue>({
  table,
  columns,
  loading,
  manualPagination,
  storePageSize,
  pageSize,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  emptyAction,
  headingLevel = 2,
  onRefresh,
  cardComponent: CustomCard,
  cardActions,
  handleRowClick,
  rowLabel,
  expandable = false,
}: TableCardsViewProps<TData, TValue>) {
  const Heading = `h${headingLevel}` as const
  return (
    <PullToRefresh
      onRefresh={async () => {
        if (onRefresh) {
          await Promise.resolve(onRefresh())
        }
      }}
    >
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4'>
        {loading ? (
          // Skeleton loading state
          Array.from({
            length: manualPagination
              ? storePageSize
              : table.getState().pagination?.pageSize || pageSize,
          }).map((_, i) => <SkeletonCard key={i} />)
        ) : table.getRowModel().rows.length === 0 ? (
          <div className='col-span-full flex flex-col items-center justify-center py-12 text-center'>
            {emptyIcon ? (
              renderIcon(emptyIcon, 'h-8 w-8 text-muted-foreground/50')
            ) : (
              <Grid3X3 className='h-8 w-8 text-muted-foreground/50' />
            )}
            <Heading className='mt-2 text-sm font-semibold [overflow-wrap:anywhere]'>{emptyTitle}</Heading>
            <p className='text-xs text-muted-foreground mt-1'>
              {emptyDescription}
            </p>
            {emptyAction && <div className='mt-4'>{emptyAction}</div>}
          </div>
        ) : (
          table.getRowModel().rows.map(row => {
            // Use custom card component if provided, otherwise use default MobileCard
            if (CustomCard) {
              const card = <CustomCard key={row.id} data={row.original} onClick={handleRowClick} />
              if (!expandable) return card
              return (
                <div key={row.id}>
                  <div className='flex items-start gap-2'>
                    <div className='min-w-0 flex-1'>{card}</div>
                    <div className='pt-3'>
                      <RowExpandArrow row={row} inCard />
                    </div>
                  </div>
                  <OpenCardContent row={row} className='mt-1 rounded-r-md' />
                </div>
              )
            }

            return (
              <MobileCardImpl
                key={row.id}
                data={row.original}
                row={row}
                columns={columns}
                onSelect={handleRowClick}
                label={rowLabel?.(row.original)}
                isSelected={row.getIsSelected()}
                actions={cardActions}
                expandArrow={expandable && <RowExpandArrow row={row} inCard />}
                openContent={expandable && <OpenCardContent row={row} className='rounded-b-lg' />}
              />
            )
          })
        )}
      </div>
    </PullToRefresh>
  )
}
