'use client'

import { useMemo } from 'react'
import { keepPreviousData, useQueries, type QueryKey } from '@tanstack/react-query'
import type { ToolbarFilterConfig } from '../../types/crud'
import type { ListQueryParams } from '../../types/pagination'
import { LIB_QUERY_META } from '../../utils/query-meta'

/**
 * Fills the buttons of every toolbar filter that declares `counts`: one
 * request per filter, with the list's search and filters minus its own key.
 * The "no filter" option (`allValue`, else the first) gets its own key of the
 * result when there is one, else the sum. An
 * option's own `count` wins. While a request loads, the counts stay off.
 *
 * @internal
 */
export function useFilterCounts(
  filters: ToolbarFilterConfig[] | undefined,
  { queryKey, params, staleTime }: { queryKey: QueryKey; params: ListQueryParams; staleTime?: number }
): ToolbarFilterConfig[] | undefined {
  const counted = useMemo(() => (filters ?? []).filter(f => f.counts), [filters])
  const results = useQueries({
    queries: counted.map(filter => {
      const rest = { ...params.filters }
      delete rest[filter.key]
      const filtersOf = Object.keys(rest).length ? rest : undefined
      return {
        meta: LIB_QUERY_META,
        // sort and page do not change a count: only the search and the other filters are in the key
        queryKey: [...queryKey, 'filter-counts', filter.key, { search: params.search, filters: filtersOf }],
        queryFn: () => filter.counts!({ ...params, page: 1, filters: filtersOf }),
        staleTime: staleTime ?? 5_000,
        placeholderData: keepPreviousData,
      }
    }),
  })
  const data = results.map(r => r.data)
  const dataKey = JSON.stringify(data)
  return useMemo(() => {
    if (!filters || counted.length === 0) return filters
    return filters.map(filter => {
      const counts = data[counted.indexOf(filter)]
      if (!counts) return filter
      const allValue = filter.allValue ?? filter.options?.[0]?.value
      const sum = Object.values(counts).reduce((total, n) => total + n, 0)
      return {
        ...filter,
        options: filter.options?.map(o => ({
          ...o,
          // the "no filter" option: its own key when `counts` gives one (statuses that overlap), else the sum
          count: o.count ?? (o.value === allValue ? (counts[o.value] ?? sum) : (counts[o.value] ?? 0)),
        })),
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `data` is followed by value (dataKey)
  }, [filters, counted, dataKey])
}
