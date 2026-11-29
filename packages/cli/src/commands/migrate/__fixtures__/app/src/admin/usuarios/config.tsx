'use client'

import {
  ListPage,
  LineChart,
  BarChartLazy as Bars,
  type DetailCardProps,
  DetailCard,
  type CrudConfig,
  type PaginationParams,
  asQueryFn,
} from '@telamonjs/ui'
import { KPICard } from '@telamonjs/ui/charts'
import { usersApi, legacyApi, type User } from '@/lib/api'

export const cardProps: DetailCardProps | undefined = undefined

export const config: CrudConfig<User> = {
  query: {
    queryKey: ['users'],
    queryFn: async (params: PaginationParams) => usersApi.list(params),
  },
}

export const legacy: CrudConfig<User> = {
  query: { queryKey: ['legacy'], queryFn: asQueryFn<User>(legacyApi.list) },
}

export const parts = { ListPage, LineChart, Bars, DetailCard, KPICard }
