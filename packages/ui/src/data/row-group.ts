'use client'

import { useMemo, type ReactNode } from 'react'
import type { Row } from '@tanstack/react-table'
import { useText } from '../i18n/use-t'
import { isMessageRef, type I18nText } from '../i18n/msg'

/**
 * Rows under a heading: the `groupBy` prop of `InfiniteList` and `list.groupBy` of a
 * `CrudConfig`. A heading comes whenever `key` changes from one row to the next, so the
 * order has to come from the server: the list neither sorts nor gathers the rows.
 *
 * @example
 * groupBy={{ key: order => order.week, label: week => msg('orders.week', { week }) }}
 */
export interface RowGroupConfig<T> {
  /** What the rows of a group have in common, e.g. the week of the due date. */
  key: (row: T) => string
  /**
   * The text of the heading. `rows` are the rows of the group loaded so far: a count or a sum
   * of them grows as the next pages load, so take totals from the server.
   */
  label: (key: string, rows: T[]) => I18nText | ReactNode
}

/** The heading over the row at `index`, or `undefined` when its group started before. @internal */
export type RowGroupHeading = (index: number) => ReactNode

/** @internal */
export function useRowGroups<T>(
  config: RowGroupConfig<T> | undefined,
  rows: Row<T>[]
): { startsAt: (index: number) => boolean; heading: RowGroupHeading } | undefined {
  const text = useText()
  const starts = useMemo(() => {
    if (!config) return undefined
    const map = new Map<number, { key: string; rows: T[] }>()
    let group: { key: string; rows: T[] } | undefined
    rows.forEach(({ original }, index) => {
      const key = config.key(original)
      if (group?.key !== key) map.set(index, (group = { key, rows: [] }))
      group.rows.push(original)
    })
    return map
  }, [config, rows])
  if (!config || !starts) return undefined
  return {
    startsAt: index => starts.has(index),
    heading: index => {
      const group = starts.get(index)
      if (!group) return undefined
      const label = config.label(group.key, group.rows)
      return isMessageRef(label) ? text(label) : label
    },
  }
}
