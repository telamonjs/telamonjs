'use client'

import type { ComponentType, ReactNode } from 'react'
import { flexRender, type Cell, type Row } from '@tanstack/react-table'
import { Card, CardContent, CardHeader } from '../ui/card'
import { cn } from '../utils'
import { getColumnLabel } from './column-label'
import { isOwnRowClick } from './row-click'

/** `meta.mobile` of a column: its place in the mobile card (`false` hides it). */
type MobileRole = 'title' | 'subtitle' | 'detail' | false

const roleOf = <TData,>(cell: Cell<TData, unknown>): MobileRole | undefined =>
  (cell.column.columnDef.meta as { mobile?: MobileRole } | undefined)?.mobile

const SPECIAL = new Set(['select', 'actions'])

/**
 * Where each cell goes in the default card. `meta.mobile` wins; a column
 * without it fills the free places: the title when no column claims it, and
 * the two details after it when no column claims `'detail'`. At most 3 details.
 */
function cardSlots<TData>(cells: Cell<TData, unknown>[]) {
  const data = cells.filter(
    c => !SPECIAL.has(c.column.id) && roleOf(c) !== false
  )
  const free = data.filter(c => roleOf(c) === undefined)
  const title = data.find(c => roleOf(c) === 'title') ?? free[0]
  const subtitle = data.find(c => roleOf(c) === 'subtitle')
  const claimed = data.filter(c => roleOf(c) === 'detail')
  const details = (
    claimed.length > 0 ? claimed : free.filter(c => c !== title).slice(0, 2)
  ).slice(0, 3)
  return { title, subtitle, details }
}

const renderCell = <TData,>(cell: Cell<TData, unknown>): ReactNode =>
  flexRender(cell.column.columnDef.cell, cell.getContext())

export interface InfiniteListCardProps<TData> {
  row: Row<TData>
  onRowClick?: (row: TData) => void
  cardComponent?: ComponentType<{
    data: TData
    onClick?: (data: TData) => void
  }>
}

/**
 * One row of `InfiniteList` as a card (`list.mobile: 'cards'` below md).
 * Renders the table's own cells, so `cell` renderers, the selection checkbox
 * and the row actions (the "..." menu, with their confirm dialogs) behave as
 * in the table.
 * @internal
 */
export function InfiniteListCard<TData>({
  row,
  onRowClick,
  cardComponent: CustomCard,
}: InfiniteListCardProps<TData>) {
  const cells = row.getVisibleCells()
  const select = cells.find(c => c.column.id === 'select')
  const actions = cells.find(c => c.column.id === 'actions')

  if (CustomCard) {
    return (
      <div className='flex items-start gap-2'>
        {select && <div className='pt-3'>{renderCell(select)}</div>}
        <div className='min-w-0 flex-1'>
          <CustomCard data={row.original} onClick={onRowClick} />
        </div>
        {actions && <div className='pt-2'>{renderCell(actions)}</div>}
      </div>
    )
  }

  const { title, subtitle, details } = cardSlots(cells)
  return (
    <Card
      data-testid='infinite-list-card'
      className={cn(
        'relative shadow-none',
        onRowClick && 'cursor-pointer',
        row.getIsSelected() && 'ring-2 ring-primary'
      )}
      onClick={e => {
        if (isOwnRowClick(e)) onRowClick?.(row.original)
      }}
    >
      <CardHeader className='flex-row items-start gap-2 space-y-0 p-3 pb-2'>
        {select && <div className='pt-0.5'>{renderCell(select)}</div>}
        <div className='min-w-0 flex-1'>
          {title && (
            <div
              data-testid='infinite-list-card-title'
              className='truncate text-sm font-semibold'
            >
              {renderCell(title)}
            </div>
          )}
          {subtitle && (
            <div
              data-testid='infinite-list-card-subtitle'
              className='mt-0.5 truncate text-xs text-muted-foreground'
            >
              {renderCell(subtitle)}
            </div>
          )}
        </div>
        {actions && <div className='-mr-1 -mt-1'>{renderCell(actions)}</div>}
      </CardHeader>
      {details.length > 0 && (
        <CardContent className='space-y-1 px-3 pb-3'>
          {details.map(cell => (
            <div
              key={cell.id}
              className='flex items-center justify-between gap-2 text-xs'
            >
              <span className='shrink-0 font-medium text-muted-foreground'>
                {`${getColumnLabel(cell.column.columnDef) ?? cell.column.id}:`}
              </span>
              <span className='min-w-0 truncate text-right tabular-nums'>
                {renderCell(cell)}
              </span>
            </div>
          ))}
        </CardContent>
      )}
    </Card>
  )
}
