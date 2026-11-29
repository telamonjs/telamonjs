import { type PaginationParams } from '@telamonjs/ui'
import { createPaginatedResponse, buildPrismaOrderBy } from '@telamonjs/ui/server'
import { db } from './db'

// A service, not a queryFn: PaginationParams stays.
export async function listUsers(params: PaginationParams) {
  const rows = await db.user.findMany({ orderBy: buildPrismaOrderBy(params.sortBy, params.sortOrder) })
  return createPaginatedResponse(rows, rows.length, params.page, params.pageSize)
}
