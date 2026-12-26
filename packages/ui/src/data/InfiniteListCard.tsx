'use client'

import type { ComponentType, ReactNode } from 'react'
import { flexRender, type Cell, type Row } from '@tanstack/react-table'
import { Card } from '../ui/card'
import { cn } from '../utils'
import { getColumnLabel } from './column-label'
import { OpenCardContent, RowExpandArrow } from './row-expand-parts'
import { CardLine } from './SubRow'
import { isOwnRowClick, ROW_FOCUS_CLASS, rowKeyboardProps } from './row-click'

/** `meta.mobile` of a column: its place in the mobile card (`false` hides it). */
type MobileRole = 'title' | 'subtitle' | 'detail' | 'badge' | false

const roleOf = <TData,>(cell: Cell<TData, unknown>): MobileRole | undefined =>
  (cell.column.columnDef.meta as { mobile?: MobileRole } | undefined)?.mobile

/**
 * The "..." menu of a card on a phone, 44x44 around the same 32px button: it grows up, down and to the
 * right, as the arrow at its left grows to the left.
 */
const MENU_TOUCH =
  "max-md:[&_[aria-haspopup=menu]]:relative max-md:[&_[aria-haspopup=menu]]:after:absolute max-md:[&_[aria-haspopup=menu]]:after:-inset-y-1.5 max-md:[&_[aria-haspopup=menu]]:after:left-0 max-md:[&_[aria-haspopup=menu]]:after:-right-3 max-md:[&_[aria-haspopup=menu]]:after:content-['']"

const SPECIAL = new Set(['select', 'expand', 'actions'])

/**
 * Where each cell goes in the default card. `meta.mobile` wins; a column
 * without it fills the free places: the title when no column claims it, and
 * the two details after it when no column claims `'detail'`. At most 3 details.
 * Every `'subtitle'` column goes in the one line under the title.
 * `'badge'` (one column) sits in the top row, before the "..." menu.
 */
function cardSlots<TData>(cells: Cell<TData, unknown>[]) {
  const data = cells.filter(
    c => !SPECIAL.has(c.column.id) && roleOf(c) !== false
  )
  const free = data.filter(c => roleOf(c) === undefined)
  const title = data.find(c => roleOf(c) === 'title') ?? free[0]
  const subtitles = data.filter(c => roleOf(c) === 'subtitle')
  const badge = data.find(c => roleOf(c) === 'badge')
  const claimed = data.filter(c => roleOf(c) === 'detail')
  const details = (
    claimed.length > 0 ? claimed : free.filter(c => c !== title).slice(0, 2)
  ).slice(0, 3)
  return { title, subtitles, badge, details }
}

const renderCell = <TData,>(cell: Cell<TData, unknown>): ReactNode =>
  flexRender(cell.column.columnDef.cell, cell.getContext())

export interface InfiniteListCardProps<TData> {
  row: Row<TData>
  onRowClick?: (row: TData) => void
  rowLabel?: (row: TData) => string | undefined
  cardComponent?: ComponentType<{
    data: TData
    onClick?: (data: TData) => void
  }>
  /** Actions on a last line of their own: a visible button would take the room of the title */
  actionsBelow?: boolean
  /** On that line, the visible ones share the width (`display.mobileFullWidth`) */
  actionsFullWidth?: boolean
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
  rowLabel,
  cardComponent: CustomCard,
  actionsBelow,
  actionsFullWidth,
}: InfiniteListCardProps<TData>) {
  const cells = row.getVisibleCells()
  const select = cells.find(c => c.column.id === 'select')
  const expand = cells.find(c => c.column.id === 'expand')
  const actions = cells.find(c => c.column.id === 'actions')

  const actionsLine = actions && actionsBelow && (
    <div
      data-slot='card-actions'
      className={cn(
        'flex justify-end',
        MENU_TOUCH,
        // the menu keeps its size; a disabled button with a tooltip sits in a span
        actionsFullWidth &&
          '[&>div>*:not([aria-haspopup=menu])]:flex-1 [&>div>span>button]:w-full [&>div]:w-full'
      )}
    >
      {renderCell(actions)}
    </div>
  )

  if (CustomCard) {
    const card = (
      <div className='flex items-start gap-2'>
        {select && <div className='pt-3'>{renderCell(select)}</div>}
        <div className='min-w-0 flex-1'>
          <CustomCard data={row.original} onClick={onRowClick} />
        </div>
        {expand && <div className='pt-3'><RowExpandArrow row={row} inCard /></div>}
        {actions && !actionsBelow && <div className={cn('pt-2', MENU_TOUCH)}>{renderCell(actions)}</div>}
      </div>
    )
    if (!expand && !actionsLine) return card
    return (
      <div>
        {card}
        {actionsLine}
        {expand && <OpenCardContent row={row} className='mt-1 rounded-r-md' />}
      </div>
    )
  }

  const { title, subtitles, badge, details } = cardSlots(cells)
  // Compact: ~4 cards on a 390x844 screen
  return (
    <Card
      data-testid='infinite-list-card'
      className={cn(
        'relative flex flex-col gap-1 p-3 shadow-none',
        onRowClick && cn('cursor-pointer', ROW_FOCUS_CLASS),
        row.getIsSelected() && 'ring-2 ring-primary'
      )}
      onClick={e => {
        if (isOwnRowClick(e)) onRowClick?.(row.original)
      }}
      {...rowKeyboardProps(onRowClick && (() => onRowClick(row.original)), rowLabel?.(row.original))}
    >
      <div data-slot='card-top' className='flex items-start gap-2'>
        {select && <div className='pt-0.5'>{renderCell(select)}</div>}
        <div className='min-w-0 flex-1'>
          {title && (
            <div
              data-testid='infinite-list-card-title'
              className='text-sm font-semibold leading-5 [overflow-wrap:anywhere]'
            >
              {renderCell(title)}
            </div>
          )}
          {subtitles.length > 0 && (
            <div
              data-testid='infinite-list-card-subtitle'
              className={cn(
                'text-xs leading-4 text-muted-foreground [overflow-wrap:anywhere]',
                // CSS decides what is empty: only the rendered cell knows
                '[&>:not(:empty)~:not(:empty)]:before:inline-block'
              )}
            >
              {subtitles.map(cell => (
                <div
                  key={cell.id}
                  // The dot. ASCII only: dist escapes a "·", and Tailwind would not find the class
                  className="inline before:mx-1.5 before:hidden before:h-0.5 before:w-0.5 before:rounded-full before:bg-current before:align-middle before:content-['']"
                >
                  {renderCell(cell)}
                </div>
              ))}
            </div>
          )}
        </div>
        {badge && (
          <div
            data-testid='infinite-list-card-badge'
            className='max-w-[45%] shrink-0 [overflow-wrap:anywhere]'
          >
            {renderCell(badge)}
          </div>
        )}
        {expand && <div className='shrink-0 pt-0.5'><RowExpandArrow row={row} inCard /></div>}
        {actions && !actionsBelow && <div className={cn('-my-1 -mr-1 shrink-0', MENU_TOUCH)}>{renderCell(actions)}</div>}
      </div>
      {details.length > 0 && (
        <dl className='space-y-0.5'>
          {details.map(cell => (
            <CardLine key={cell.id} label={getColumnLabel(cell.column.columnDef) ?? cell.column.id}>
              {renderCell(cell)}
            </CardLine>
          ))}
        </dl>
      )}
      {actionsLine}
      {expand && <OpenCardContent row={row} className='-mx-3 -mb-3 mt-2 rounded-b-lg' />}
    </Card>
  )
}
