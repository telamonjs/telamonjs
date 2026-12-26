'use client'

import { useContext, useEffect, type MouseEvent, type ReactNode } from 'react'
import { TableCell } from '../ui/table'
import { cn } from '../utils'
import { useTelamonjsT } from '../i18n/use-t'
import { getColumnLabel } from './column-label'
import { columnWidth } from './column-width'
import { SubRowContext } from './row-expand'
import { isOwnRowClick, ROW_FOCUS_CLASS, rowKeyboardProps, rowLinkProps } from './row-click'
import { RowLinkAnchor } from './row-link-anchor'
import { useRowNavigate } from './use-row-navigate'
import { GREY_ON_TINT } from '../utils/grey-on-tint'

/** Columns the library adds: never the title or the indented cell of a sub-row. */
const SPECIAL = ['reorder', 'select', 'expand', 'actions']

const warnedIds = new Set<string>()

export type SubRowProps = {
  /** Accessible name of a sub-row that opens something, e.g. `Open Lot 12`. */
  label?: string
  /** Click, Enter or Space on the sub-row. */
  onClick?: () => void
  /** The page the sub-row opens, as a link (like `rowHref`); wins over `onClick`. */
  href?: string
} & (
  | {
      /** What goes under each column, by column id. A column without a cell stays blank. */
      cells: Record<string, ReactNode>
      children?: never
    }
  | {
      /** One line across every column: a loading text, "No lots", an error. */
      children: ReactNode
      cells?: never
    }
)

/**
 * A line under an open row, aligned to the columns of the table: what
 * `expand.render` returns with `layout: 'rows'`. On a mobile card, the first
 * filled cell is the title and the others are label and value.
 *
 * @example
 * <SubRow label='Open Lot 12' onClick={openLot} cells={{ item: 'Lot 12', balance: 44 }} />
 */
export function SubRow({ label, onClick, href, cells, children }: SubRowProps) {
  const t = useTelamonjsT()
  const navigate = useRowNavigate()
  const parent = useContext(SubRowContext)
  if (!parent) throw new Error("[telamonjs] SubRow only works inside `expand.render` with `layout: 'rows'`.")
  const { columns, knownIds, cellClass } = parent

  const unknown = cells && Object.keys(cells).filter(id => !knownIds.includes(id)).join(', ')
  const known = knownIds.join(', ')
  useEffect(() => {
    if (!unknown || process.env.NODE_ENV === 'production' || warnedIds.has(unknown)) return
    warnedIds.add(unknown)
    console.warn(`[telamonjs] SubRow: no column with id ${unknown}. The table has: ${known}.`)
  }, [unknown, known])

  const linkLabel = label ?? t('common.openRecord')
  const props = {
    ...(onClick && { onClick: (e: MouseEvent<HTMLElement>) => void (isOwnRowClick(e) && onClick()) }),
    ...rowKeyboardProps(onClick, label),
    ...(href && rowLinkProps(href, navigate, linkLabel)),
  }
  const anchor = href && <RowLinkAnchor href={href} label={linkLabel} />
  const clickable = (onClick || href) && cn('cursor-pointer', ROW_FOCUS_CLASS)

  if (!cellClass) {
    const [title, ...details] = cells ? columns.filter(c => !SPECIAL.includes(c.id) && isFilled(cells[c.id])) : []
    return (
      <div className={cn('relative border-t border-border/50 py-2 first:border-t-0 first:pt-0 last:pb-0', clickable)} {...props}>
        {anchor}
        {cells ? (
          <div className='flex items-start justify-between gap-2'>
            <div className='min-w-0 text-sm font-medium leading-5'>{title && cells[title.id]}</div>
            {cells.actions}
          </div>
        ) : (
          <div className='text-xs text-muted-foreground'>{children}</div>
        )}
        {details.length > 0 && (
          <dl className='space-y-0.5'>
            {details.map(column => (
              <CardLine key={column.id} label={getColumnLabel(column.columnDef) ?? column.id}>
                {cells?.[column.id]}
              </CardLine>
            ))}
          </dl>
        )}
      </div>
    )
  }

  const first = columns.find(c => !SPECIAL.includes(c.id))
  return (
    <tr className={cn('bg-primary/5 transition-colors', GREY_ON_TINT, clickable, clickable && 'hover:bg-primary/10')} {...props}>
      {cells ? (
        columns.map((column, index) => (
          <TableCell key={column.id} className={cn(cellClass(column), column === first && 'pl-8')} style={columnWidth(column.columnDef)}>
            {index === 0 && anchor}
            {cells[column.id]}
          </TableCell>
        ))
      ) : (
        <TableCell colSpan={columns.length} className='py-1.5 pl-9 pr-3 text-xs text-muted-foreground'>
          {anchor}
          {/* stays in view when the table is scrolled sideways */}
          <div className='sticky left-9 w-fit'>{children}</div>
        </TableCell>
      )}
    </tr>
  )
}

const isFilled = (node: ReactNode) => node !== undefined && node !== null && node !== '' && typeof node !== 'boolean'

/** A "label  value" line of a card. @internal */
export function CardLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='flex items-baseline justify-between gap-3 text-xs leading-5'>
      <dt className='max-w-[50%] shrink-0 text-muted-foreground'>{label}</dt>
      <dd className='min-w-0 text-right tabular-nums [overflow-wrap:anywhere]'>{children}</dd>
    </div>
  )
}
