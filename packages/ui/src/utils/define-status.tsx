import type { ReactNode } from 'react'
import { msg, type I18nText } from '../i18n/msg'
import type { ToolbarFilterConfig, ToolbarFilterOption } from '../types/crud'
import type { HeaderBadgeConfig, StatusTone } from '../types/dialog-header'
import { StatusBadge } from '../components/base/StatusBadge'
import { STATUS_TONE_DOT } from './color-presets'

/** What `defineStatus()` takes: the status field of a module, its labels and tones. */
export interface DefineStatusOptions<V extends string = string> {
  /** The row field (dot path) and the filter key the query gets, e.g. `'status'` or `'active'` */
  field: string
  /** The label of each value, in the order of the buttons. A boolean field uses `'true'`/`'false'`. */
  labels: Record<V, I18nText>
  /** The tone of each value: its button dot, column badge and dialog header badge. Default `'neutral'`. */
  tones?: Partial<Record<V, StatusTone>>
  /** Value of the "All" button (the last one), dropped from the query. Default `'all'`. */
  allValue?: string
  /** Label of the "All" button. Default: the library's "All". */
  allLabel?: I18nText
  /** The filter's accessible name. Default: the library's "Status". */
  label?: I18nText
  /** The value the list opens on, e.g. the rows that need work. Default: all. */
  defaultValue?: V | (string & {})
  /** Row counts of the buttons (see `ToolbarFilterConfig.counts`) */
  counts?: ToolbarFilterConfig['counts']
}

/** One status, three places: the toolbar buttons, the column cell and the dialog header badge. */
export interface StatusDefinition<V extends string = string> {
  /** Toolbar filter: one button per value with its tone's dot, "All" last */
  filter: ToolbarFilterConfig & { options: ToolbarFilterOption[] }
  /** Column `cell`: the row's value as a `StatusBadge` of its tone */
  cell: (ctx: { row: { original: unknown } }) => ReactNode
  /** `headerConfig.badge`: the record's value in the same tone */
  badge: HeaderBadgeConfig
  /** The tone of a value (`'neutral'` without one) */
  toneOf: (value: unknown) => StatusTone
  /** The label of a value (the value itself without one) */
  labelOf: (value: unknown) => I18nText
  /** The values, in button order */
  values: V[]
}

const read = (row: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((v, k) => (v == null ? v : (v as Record<string, unknown>)[k]), row)

/**
 * One tone map per status field, for the toolbar buttons, the column and the
 * dialog header, without the code generator.
 *
 * ```tsx
 * const status = defineStatus({
 *   field: 'status',
 *   labels: { OPEN: msg('orders.status.OPEN'), CLOSED: msg('orders.status.CLOSED') },
 *   tones: { OPEN: 'info', CLOSED: 'success' },
 * })
 * list: { columns: [{ accessorKey: 'status', header: 'Status', cell: status.cell }], toolbar: { filters: [status.filter] } }
 * dialogs: { view: { headerConfig: { badge: status.badge } } }
 * ```
 */
export function defineStatus<V extends string>({
  field,
  labels,
  tones = {},
  allValue = 'all',
  allLabel = msg('telamonjs.list.all'),
  label = msg('telamonjs.list.activeFilterLabel'),
  defaultValue,
  counts,
}: DefineStatusOptions<V>): StatusDefinition<V> {
  const values = Object.keys(labels) as V[]
  const toneMap = tones as Record<string, StatusTone | undefined>
  const labelMap = labels as Record<string, I18nText>
  const toneOf = (value: unknown) => toneMap[String(value)] ?? 'neutral'
  const labelOf = (value: unknown) => labelMap[String(value)] ?? String(value ?? '')
  return {
    values,
    toneOf,
    labelOf,
    filter: {
      key: field,
      label,
      displayMode: 'buttons',
      allValue,
      showAll: true,
      ...(defaultValue !== undefined ? { defaultValue } : {}),
      ...(counts ? { counts } : {}),
      options: [
        ...values.map(value => ({ value, label: labels[value], dot: STATUS_TONE_DOT[toneOf(value)] })),
        { value: allValue, label: allLabel },
      ],
    },
    cell: ({ row }) => {
      const value = read(row.original, field)
      if (value == null || value === '') return null
      return <StatusBadge tone={toneOf(value)} label={labelOf(value)} />
    },
    badge: { field, tones: toneMap as Record<string, StatusTone>, labels: labelMap },
  }
}
