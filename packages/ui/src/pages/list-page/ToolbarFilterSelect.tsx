'use client'

import { useState } from 'react'
import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query'
import { TabToolbar } from '../../components/toolbar/TabToolbar'
import { useTelamonjsT } from '../../i18n/use-t'
import type { ToolbarFilterConfig } from '../../types/crud'
import { LIB_QUERY_META } from '../../utils/query-meta'

interface ToolbarFilterSelectProps {
  filter: ToolbarFilterConfig
  /** The list's own key: what refreshes the list refreshes the loaded options */
  queryKey: QueryKey
  value: string
  onChange: (value: string) => void
  className?: string
  /** `toolbar.filterIcon` */
  filterIcon?: boolean
}

/** A declarative filter with `displayMode: 'select'`. @internal */
export function ToolbarFilterSelect(props: ToolbarFilterSelectProps) {
  const { filter, value, onChange, className, filterIcon } = props
  if (filter.loadOptions) return <LoadedFilterSelect {...props} loadOptions={filter.loadOptions} />
  return (
    <TabToolbar.FilterSelect
      options={filter.options}
      value={value}
      onChange={onChange}
      helpTarget={filter.helpTarget}
      filterKey={filter.key}
      filterIcon={filterIcon}
      label={filter.label}
      className={className}
    />
  )
}

function LoadedFilterSelect({
  filter,
  queryKey,
  value,
  onChange,
  className,
  filterIcon,
  loadOptions,
}: ToolbarFilterSelectProps & Required<Pick<ToolbarFilterConfig, 'loadOptions'>>) {
  const t = useTelamonjsT()
  const [opened, setOpened] = useState(false)
  const fixed = filter.options.length
    ? filter.options
    : [{ value: filter.allValue ?? '', label: t('list.all') }]
  const query = useQuery({
    meta: LIB_QUERY_META,
    queryKey: [...queryKey, 'filter-options', filter.key],
    queryFn: loadOptions,
    staleTime: 5 * 60_000,
    // another filter changed the list's key: the label stays while the same options load again
    placeholderData: keepPreviousData,
    // on the first opening, or at once for a value whose label is still unknown
    enabled: opened || Boolean(value && !fixed.some(o => o.value === value)),
  })
  return (
    <TabToolbar.FilterSelect
      options={[...fixed, ...(query.data ?? [])]}
      value={value}
      onChange={onChange}
      helpTarget={filter.helpTarget}
      filterKey={filter.key}
      filterIcon={filterIcon}
      label={filter.label}
      className={className}
      searchable
      loading={query.isFetching && !query.data}
      error={query.isError && !query.data}
      onRetry={() => void query.refetch()}
      onOpenChange={open => open && setOpened(true)}
    />
  )
}
