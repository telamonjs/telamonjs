'use client'

import { Fragment, memo, type ReactNode } from 'react'
import { Card, CardContent, CardHeader } from '../ui/card'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { MoreHorizontal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { ColumnDef, flexRender } from '@tanstack/react-table'
import type { CellContext, Row } from '@tanstack/react-table'
import { useTelamonjsT } from '../i18n/use-t'
import { cn } from '../utils'
import { getColumnLabel } from './column-label'
import { isOwnRowClick, ROW_FOCUS_CLASS, rowKeyboardProps } from './row-click'
import { DESTRUCTIVE_ITEM } from '../utils/destructive-item'

/**
 * MobileCardProps - Configuration for MobileCard component
 *
 * @category Data
 *
 * @description
 * Props for MobileCard component that displays a single table row as a mobile-friendly card.
 * Automatically used by DataTable on small screens (<768px) to replace table rows.
 */
interface MobileCardProps<TData, TValue = unknown> {
  /** Row data to display in the card */
  data: TData

  /** Table column definitions from TanStack Table. Used to extract and render data. */
  columns: ColumnDef<TData, TValue>[]

  /**
   * The table's row, when there is a table: a column's `cell` then gets its real context (`table`,
   * selection state). Without it, `cell` gets the row's data, `getValue` and `row.getValue`.
   */
  row?: Row<TData>

  /** Callback when card is clicked. Used for row selection. */
  onSelect?: (data: TData) => void

  /** Accessible name of the card when it is clickable. Default: its text. */
  label?: string

  /** Whether the card is currently selected. Shows ring border when true. */
  isSelected?: boolean

  /** Array of action buttons shown in dropdown menu (3-dot menu in top-right) */
  actions?: Array<{
    label: string
    onClick: (data: TData) => void
    variant?: 'default' | 'destructive'
  }>

  /** The arrow of a row that opens in place, from DataTable's `expand`. @internal */
  expandArrow?: ReactNode

  /** What the open row shows, at the foot of the card. @internal */
  openContent?: ReactNode
}

/**
 * The "..." menu of a card on a phone, 44x44 around the same 32px button: it grows up, down and to the
 * right, as the arrow at its left grows to the left.
 */
const MENU_TOUCH =
  "relative max-md:after:absolute max-md:after:-inset-y-1.5 max-md:after:left-0 max-md:after:-right-3 max-md:after:content-['']"

/** Columns DataTable adds for itself, or a list adds by the same name: they have no place on a card */
const TABLE_ONLY = ['select', 'expand', 'reorder']

type AnyColumn<TData> = ColumnDef<TData, unknown> & {
  accessorKey?: string
  accessorFn?: (row: TData, index: number) => unknown
}

/** A column's id by TanStack's own rule */
const columnId = <TData,>(col: AnyColumn<TData>): string | undefined =>
  col.id ?? col.accessorKey?.replaceAll('.', '_') ?? (typeof col.header === 'string' ? col.header : undefined)

function columnValue<TData>(col: AnyColumn<TData> | undefined, data: TData): unknown {
  if (col?.accessorFn) return col.accessorFn(data, 0)
  return col?.accessorKey
    ?.split('.')
    .reduce<unknown>((value, key) => (value as Record<string, unknown> | null | undefined)?.[key], data)
}

/**
 * MobileCard - Card component for mobile-responsive table data display
 *
 * @category Data
 * @status stable
 *
 * @description
 * Production-ready card component that displays a single table row as a mobile-friendly card.
 * Automatically renders the first 4 non-special columns in a structured layout: title, subtitle,
 * and detail fields. Includes actions dropdown and selection support.
 *
 * **Key Features:**
 * - **Auto column mapping:** Uses the first 4 columns (excluding select/actions/id and those hidden in the table)
 * - **Column cells:** A column's own `cell` renders as in the table
 * - **Structured layout:** Title, subtitle, and detail fields with labels
 * - **Actions dropdown:** 3-dot menu in top-right corner
 * - **Selection support:** Click to select with visual ring indicator
 * - **Boolean badges:** Automatic "Sim/Não" badges for boolean values
 * - **Long text:** Goes to more lines, never cut
 * - **Hover effect:** Shadow on hover for better UX
 *
 * **Column Mapping:**
 * - **Column 1:** Title (large, bold)
 * - **Column 2:** Subtitle (small, muted)
 * - **Columns 3-4:** Detail fields with labels
 * - **Display columns without a header** (a button, for example), from the third on: foot of the card
 *
 * **When to use:**
 * - **Automatically:** DataTable uses this automatically on mobile screens
 * - **Custom mobile views:** Build custom mobile layouts with consistent cards
 * - **List views:** Alternative to table view for any list of items
 *
 * **When NOT to use:**
 * - **Desktop only:** Use table view instead
 * - **Complex layouts:** Create custom card component
 *
 * **DataTable Integration:**
 * DataTable automatically switches to MobileCard view on screens <768px.
 * No configuration needed - it just works!
 *
 * **Best practices:**
 * - Ensure first 4 columns contain most important data
 * - Use concise column headers (appear as labels in mobile view)
 * - Limit actions to 3-5 items for better UX
 * - Use destructive variant for delete/remove actions
 *
 * @example
 * Automatic usage via DataTable (recommended):
 * ```tsx
 * import { DataTable } from '@telamonjs/ui'
 * import { ColumnDef } from '@tanstack/react-table'
 *
 * const columns: ColumnDef<User>[] = [
 *   { accessorKey: 'name', header: 'Name' },
 *   { accessorKey: 'email', header: 'Email' },
 *   { accessorKey: 'role', header: 'Role' },
 *   { accessorKey: 'status', header: 'Status' },
 * ]
 *
 * <DataTable
 *   data={users}
 *   columns={columns}
 *   enableRowSelection
 *   actions={[
 *     { label: 'Edit', onClick: (row) => editUser(row.id) },
 *     { label: 'Delete', onClick: (row) => deleteUser(row.id), variant: 'destructive' },
 *   ]}
 * />
 * ```
 *
 * @example
 * Direct usage (custom mobile view):
 * ```tsx
 * import { MobileCard } from '@telamonjs/ui'
 * import { ColumnDef } from '@tanstack/react-table'
 *
 * const columns: ColumnDef<Product>[] = [
 *   { accessorKey: 'name', header: 'Product Name' },
 *   { accessorKey: 'price', header: 'Price' },
 *   { accessorKey: 'stock', header: 'Stock' },
 *   { accessorKey: 'category', header: 'Category' },
 * ]
 *
 * export function ProductList({ products }: { products: Product[] }) {
 *   const [selected, setSelected] = useState<Product | null>(null)
 *
 *   return (
 *     <div className="grid gap-4">
 *       {products.map(product => (
 *         <MobileCard
 *           key={product.id}
 *           data={product}
 *           columns={columns}
 *           isSelected={selected?.id === product.id}
 *           onSelect={setSelected}
 *           actions={[
 *             { label: 'Edit', onClick: (p) => editProduct(p.id) },
 *             { label: 'Duplicate', onClick: (p) => duplicateProduct(p.id) },
 *             { label: 'Delete', onClick: (p) => deleteProduct(p.id), variant: 'destructive' },
 *           ]}
 *         />
 *       ))}
 *     </div>
 *   )
 * }
 * ```
 *
 * @example
 * With selection and bulk actions:
 * ```tsx
 * import { useState } from 'react'
 * import { MobileCard } from '@telamonjs/ui'
 * import { Button } from '@telamonjs/ui'
 *
 * export function OrderList({ orders }: { orders: Order[] }) {
 *   const [selectedOrders, setSelectedOrders] = useState<Order[]>([])
 *
 *   const toggleSelection = (order: Order) => {
 *     setSelectedOrders(prev =>
 *       prev.some(o => o.id === order.id)
 *         ? prev.filter(o => o.id !== order.id)
 *         : [...prev, order]
 *     )
 *   }
 *
 *   const handleBulkDelete = () => {
 *     deleteOrders(selectedOrders.map(o => o.id))
 *     setSelectedOrders([])
 *   }
 *
 *   return (
 *     <div>
 *       {selectedOrders.length > 0 && (
 *         <div className="mb-4 flex gap-2">
 *           <Button onClick={handleBulkDelete} variant="destructive">
 *             Delete {selectedOrders.length} orders
 *           </Button>
 *         </div>
 *       )}
 *
 *       <div className="grid gap-4">
 *         {orders.map(order => (
 *           <MobileCard
 *             key={order.id}
 *             data={order}
 *             columns={orderColumns}
 *             isSelected={selectedOrders.some(o => o.id === order.id)}
 *             onSelect={toggleSelection}
 *             actions={[
 *               { label: 'View Details', onClick: (o) => viewOrder(o.id) },
 *               { label: 'Cancel Order', onClick: (o) => cancelOrder(o.id), variant: 'destructive' },
 *             ]}
 *           />
 *         ))}
 *       </div>
 *     </div>
 *   )
 * }
 * ```
 *
 * @example
 * Custom column rendering with cell functions:
 * ```tsx
 * const columns: ColumnDef<User>[] = [
 *   { accessorKey: 'name', header: 'Name' },
 *   {
 *     accessorKey: 'email',
 *     header: 'Email',
 *     cell: ({ row }) => (
 *       <a href={`mailto:${row.original.email}`} className="text-blue-600 underline">
 *         {row.original.email}
 *       </a>
 *     ),
 *   },
 *   {
 *     accessorKey: 'role',
 *     header: 'Role',
 *     cell: ({ row }) => (
 *       <Badge variant={row.original.role === 'ADMIN' ? 'default' : 'secondary'}>
 *         {row.original.role}
 *       </Badge>
 *     ),
 *   },
 *   {
 *     accessorKey: 'active',
 *     header: 'Active',
 *   },
 * ]
 *
 * <MobileCard
 *   data={user}
 *   columns={columns}
 *   actions={userActions}
 * />
 * ```
 *
 * @example
 * Without actions (read-only):
 * ```tsx
 * <MobileCard
 *   data={notification}
 *   columns={notificationColumns}
 *   onSelect={markAsRead}
 * />
 * ```
 *
 * @see {@link DataTable} for automatic mobile view
 * @see {@link ListPage} for complete list page with mobile support
 */
export function MobileCardImpl<TData, TValue = unknown>({
  data,
  columns,
  row,
  onSelect,
  label,
  isSelected,
  actions,
  expandArrow,
  openContent,
}: MobileCardProps<TData, TValue>) {
  const t = useTelamonjsT()
  const defs = columns as AnyColumn<TData>[]
  const cells = row && new Map(row.getAllCells().map(cell => [cell.column.id, cell]))

  // The column's own cell as the table renders it, else its value
  const render = (col: AnyColumn<TData>): ReactNode => {
    const value = columnValue(col, data)
    if (!col.cell) return value as ReactNode
    const id = columnId(col)
    // ponytail: alone (no table) the context has what a cell usually reads, not the whole table API
    const context = cells?.get(id ?? '')?.getContext() ?? {
      getValue: () => value,
      renderValue: () => value,
      row: {
        original: data,
        getValue: (key: string) => columnValue(defs.find(c => columnId(c) === key), data),
        getIsSelected: () => !!isSelected,
      },
      column: { ...col, id, columnDef: col },
      table: { options: {} },
    }
    return flexRender(col.cell, context as CellContext<TData, unknown>)
  }

  // A cell of its own and nothing to name it: no label to show it beside
  const isDisplay = (col: AnyColumn<TData>) => !col.accessorKey && !col.accessorFn
  const isUnnamed = (col: AnyColumn<TData>) => isDisplay(col) && !!col.cell && !col.header && !getColumnLabel(col)

  const shown = defs.filter(
    col =>
      col.accessorKey !== 'select' &&
      col.accessorKey !== 'id' &&
      col.id !== 'actions' &&
      !(isDisplay(col) && TABLE_ONLY.includes(col.id ?? '')) &&
      cells?.get(columnId(col) ?? '')?.column.getIsVisible() !== false
  )
  const [titleColumn, subtitleColumn, ...rest] = shown
  const detailColumns = rest.filter(col => !isUnnamed(col)).slice(0, 2)
  const footColumns = rest.filter(isUnnamed)

  const titleValue = titleColumn ? render(titleColumn) : ''
  const subtitleValue = subtitleColumn ? render(subtitleColumn) : ''

  return (
    <Card
      className={`relative transition-all hover:shadow-md cursor-pointer ${ROW_FOCUS_CLASS} ${
        isSelected ? 'ring-2 ring-primary' : ''
      }`}
      onClick={e => {
        if (isOwnRowClick(e)) onSelect?.(data)
      }}
      {...rowKeyboardProps(onSelect && (() => onSelect(data)), label)}
    >
      <CardHeader className='pb-2'>
        <div className='flex items-start justify-between'>
          <div className='flex-1 min-w-0'>
            <h3 className='font-semibold text-sm [overflow-wrap:anywhere]'>{titleValue}</h3>
            {subtitleValue && (
              // div, not p: a cell may return a block element
              <div className='text-xs text-muted-foreground mt-1 empty:hidden [overflow-wrap:anywhere]'>
                {subtitleValue}
              </div>
            )}
          </div>

          {/* as tall as the menu button beside it */}
          {expandArrow && <div className='p-2'>{expandArrow}</div>}
          {actions && actions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant='ghost'
                  className={cn('h-8 w-8 p-0', MENU_TOUCH)}
                  onClick={e => e.stopPropagation()}
                  aria-label={t('data.openRowActions')}
                >
                  <MoreHorizontal className='h-4 w-4' />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end'>
                {actions.map(action => (
                  <DropdownMenuItem
                    key={action.label}
                    onClick={e => {
                      e.stopPropagation()
                      action.onClick(data)
                    }}
                    className={action.variant === 'destructive' ? DESTRUCTIVE_ITEM : ''}
                  >
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </CardHeader>

      {detailColumns.length > 0 && (
        <CardContent className='pt-0'>
          <div className='space-y-2'>
            {detailColumns.map((column, colIdx) => {
              const value = render(column)
              const header = getColumnLabel(column)

              if (!value) return null

              return (
                <div
                  key={columnId(column) ?? `col-${colIdx}`}
                  // a cell that renders nothing hides its label too
                  className='flex justify-between items-center text-xs [&:has(>:last-child:empty)]:hidden'
                >
                  <span className='text-muted-foreground font-medium'>
                    {header ?? t('data.fieldFallback', { n: colIdx + 3 })}
                    :
                  </span>
                  <div className='ml-2 max-w-[60%] text-right [overflow-wrap:anywhere]'>
                    {typeof value === 'boolean' ? (
                      <Badge
                        variant={value ? 'default' : 'secondary'}
                        className='text-xs'
                      >
                        {value ? t('common.yes') : t('common.no')}
                      </Badge>
                    ) : (
                      value
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      )}

      {footColumns.length > 0 && (
        <CardContent data-slot='mobile-card-footer' className='flex flex-wrap items-center gap-2 pt-0 empty:hidden'>
          {footColumns.map((column, i) => (
            <Fragment key={columnId(column) ?? i}>{render(column)}</Fragment>
          ))}
        </CardContent>
      )}
      {openContent}
    </Card>
  )
}

/**
 * Memoized version of MobileCard for better performance.
 * Prevents unnecessary re-renders when parent component updates. DataTable renders the plain one:
 * its cells may read table state (visibility, meta) that no prop shows.
 */
export const MobileCard = memo(MobileCardImpl) as typeof MobileCardImpl
