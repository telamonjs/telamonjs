'use client'

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import type { Column, Row } from '@tanstack/react-table'
import { ExpandHeader } from './datatable/actions-header'
import { getEntityLabel } from '../components/data/entity-label'
import { useText } from '../i18n/use-t'
import type { I18nText } from '../i18n/msg'
import { GREY_ON_TINT } from '../utils/grey-on-tint'

/**
 * Rows that open in place: the `expand` prop of `InfiniteList` and `DataTable`,
 * and `list.expand` of a `CrudConfig`. An arrow column opens the row; a click on
 * the rest of the row keeps doing `onRowClick`/`rowHref`. Rows are identified by `id`.
 *
 * @example
 * expand={{ render: order => <OrderItems orderId={order.id} /> }}
 */
export interface RowExpandConfig<T> {
  /** What the open row shows. Mounted only while the row is open, so a `useQuery` inside loads on demand. */
  render: (row: T) => ReactNode
  /**
   * - `'content'` (default): one cell across the table, as wide as the visible area.
   * - `'rows'`: `render` returns `SubRow`s, aligned to the table's columns.
   */
  layout?: 'content' | 'rows'
  /** Rows without an arrow answer `false`. Default: every row opens. */
  canExpand?: (row: T) => boolean
  /** `'single'` closes the open row when another opens. Default: `'multiple'`. */
  mode?: 'multiple' | 'single'
  /** The ids of the open rows, when you keep them (e.g. in the URL). Pair it with `onExpandedChange`. */
  expandedIds?: string[]
  /** Called with the ids of the open rows after each click on an arrow. */
  onExpandedChange?: (ids: string[]) => void
  /**
   * What the arrow's accessible name says after "Details:". Default: the title of the view dialog
   * (in a `ListPage`, when it is a function of the row), else the row's name: the
   * `actionsConfig.rowLabelKey` field, or the first of `name`, `title`, `label`, `description`.
   */
  rowLabel?: (row: T) => I18nText | undefined
}

/** Background of an open row, over the striping and the hover; the grey text in it is darker, to be read on it. @internal */
export const OPEN_ROW_CLASS = `bg-primary/10 hover:bg-primary/15 ${GREY_ON_TINT}`

/** @internal */
export interface RowExpandState<T> {
  render: (row: T) => ReactNode
  layout: 'content' | 'rows'
  canExpand: (row: Row<T>) => boolean
  isOpen: (row: Row<T>) => boolean
  toggle: (row: Row<T>) => void
  rowLabel: (row: T) => string | undefined
  /** The id of the element an open row shows, for `aria-controls`. */
  contentId: (row: Row<T>) => string
}

/** The open rows of a list; `undefined` when it has no `expand`. `rowLabelKey`: of `actionsConfig`. @internal */
export function useRowExpand<T>(
  config: RowExpandConfig<T> | undefined,
  rowLabelKey?: string
): RowExpandState<T> | undefined {
  const text = useText()
  const baseId = useId()
  const [ownIds, setOwnIds] = useState<string[]>([])
  if (!config) return undefined
  const { render, layout = 'content', canExpand, mode, expandedIds, onExpandedChange } = config
  const ids = expandedIds ?? ownIds
  const can = (row: Row<T>) => canExpand?.(row.original) ?? true
  return {
    render,
    layout,
    canExpand: can,
    isOpen: row => ids.includes(row.id) && can(row),
    toggle: row => {
      const others = mode === 'single' ? [] : ids.filter(id => id !== row.id)
      const next = ids.includes(row.id) ? ids.filter(id => id !== row.id) : [...others, row.id]
      setOwnIds(next)
      onExpandedChange?.(next)
    },
    rowLabel: row => text(config.rowLabel?.(row)) || getEntityLabel(row, rowLabelKey),
    // an IDREF has no spaces; a row id may
    contentId: row => `${baseId}${encodeURIComponent(row.id)}`,
  }
}

/** `expand` of a list that may be reorderable: dragging moves single rows, so it wins. @internal */
export function useExpandUnlessReorder<T>(
  expand: RowExpandConfig<T> | undefined,
  reorder: boolean
): RowExpandConfig<T> | undefined {
  const ignored = reorder && expand !== undefined
  useEffect(() => {
    if (ignored && process.env.NODE_ENV !== 'production') {
      console.warn('[telamonjs] `expand` is ignored on a list with `reorder`: rows that open cannot be dragged.')
    }
  }, [ignored])
  return ignored ? undefined : expand
}

/** @internal */
export const RowExpandContext = createContext<RowExpandState<unknown> | undefined>(undefined)
/** @internal */
export const useRowExpandState = <T,>() => useContext(RowExpandContext) as RowExpandState<T> | undefined

/** What a `SubRow` takes from the row it is under. @internal */
export interface SubRowParent {
  /** The visible columns, in the table's order. */
  columns: Column<unknown, unknown>[]
  /** Every column id, hidden ones included. */
  knownIds: string[]
  /** The classes of the parent row's cells; absent inside a card. */
  cellClass?: (column: Column<unknown, unknown>) => string
}

/** @internal */
export const SubRowContext = createContext<SubRowParent | null>(null)

/** Classes of the arrow column's cells, header included: as narrow as the arrow. @internal */
export const expandCellClass = <T,>(column: Column<T, unknown>) =>
  column.columnDef.header === ExpandHeader ? 'w-8 pr-0' : undefined

/** Keeps the scroll box's visible width in `--row-box`, for the content of `OpenRow`. @internal */
export function useRowBoxWidth(ref: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const box = ref.current
    if (!on || !box) return
    const resize = new ResizeObserver(() => box.style.setProperty('--row-box', `${box.clientWidth}px`))
    resize.observe(box)
    return () => resize.disconnect()
  }, [ref, on])
}
