'use client'

import { type CrudConfig } from '@telamonjs/ui'
import { createPaginatedResponse } from '@telamonjs/data'
import { fetchAll, type User } from '@/lib/api'

// A client queryFn paging a plain array: createPaginatedResponse goes to @telamonjs/data, not /server.
export const config: CrudConfig<User> = {
  query: {
    queryKey: ['users-local'],
    queryFn: async (p) => {
      const rows = await fetchAll()
      return createPaginatedResponse(rows, rows.length, p.page ?? 1, p.pageSize ?? 10)
    },
  },
}
