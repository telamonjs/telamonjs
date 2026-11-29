import { asQueryFn, type PaginationParams } from '@telamonjs/ui'
import { api } from './api'

// PaginationParams types a queryFn AND a plain value: query-params leaves the file alone.
export const defaults: PaginationParams = { page: 1, pageSize: 100 }

export const query = {
  queryKey: ['x'],
  queryFn: (params: PaginationParams) => api.list({ ...defaults, ...params }),
}

// asQueryFn passed as a value, not called: unwrap-asqueryfn leaves it.
export const wrap = asQueryFn
