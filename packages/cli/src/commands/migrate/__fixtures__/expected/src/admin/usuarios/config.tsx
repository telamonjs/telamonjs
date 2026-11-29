'use client'

import { ListPage, type CrudConfig, type ListQueryParams } from '@telamonjs/ui'
import { type DetailCardProps, DetailCard } from '@telamonjs/ui/detail'
import { KPICard, LineChart, BarChartLazy as Bars } from '@telamonjs/ui/charts'
import { usersApi, legacyApi, type User } from '@/lib/api'

export const cardProps: DetailCardProps | undefined = undefined

export const config: CrudConfig<User> = {
  query: {
    queryKey: ['users'],
    queryFn: async (params: ListQueryParams) => usersApi.list(params),
  },
}

export const legacy: CrudConfig<User> = {
  query: { queryKey: ['legacy'], queryFn: legacyApi.list },
}

export const parts = { ListPage, LineChart, Bars, DetailCard, KPICard }
