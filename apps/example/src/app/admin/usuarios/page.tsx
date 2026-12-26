'use client'

import { useMemo } from 'react'
import { DateRangePicker, ListPage, useUrlFilters, type ListQueryParams, type UrlFilterDef } from '@telamonjs/ui'
import { msg } from '@telamonjs/ui/i18n'
import { usuariosConfig } from './config'

// Module level: the hook keys its memo on this array. `instant`: the API compares timestamps.
const FILTERS: UrlFilterDef[] = [
  {
    kind: 'dateRange',
    param: 'createdAt',
    label: msg('usuarios.columns.createdAt'),
    apiValue: 'instant',
    presets: ['today', 'last7Days', 'thisMonth', 'lastMonth', 'allTime'],
  },
]

// All CRUD (view/create/edit/delete) happens in dialogs on this list —
// there are no adicionar/ or [id]/ routes.
export default function UsuariosPage() {
  const { values, dateRangeProps } = useUrlFilters(FILTERS, { shallow: true })
  const config = useMemo(
    () => ({
      ...usuariosConfig,
      query: {
        ...usuariosConfig.query,
        queryKey: [...usuariosConfig.query.queryKey, values],
        queryFn: (params: ListQueryParams) =>
          usuariosConfig.query.queryFn({ ...params, filters: { ...params.filters, ...values } }),
      },
    }),
    [values]
  )
  return (
    <ListPage
      config={config}
      toolbarContent={<DateRangePicker {...dateRangeProps('createdAt')} showPresetName triggerClassName="h-9" />}
    />
  )
}
