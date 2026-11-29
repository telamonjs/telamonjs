import { createPaginatedResponse, buildPrismaOrderBy, type PaginationParams } from '@telamonjs/ui'
import { db } from './db'

// A service, not a queryFn: PaginationParams stays.
export async function listUsers(params: PaginationParams) {
  const rows = await db.user.findMany({ orderBy: buildPrismaOrderBy(params.sortBy, params.sortOrder) })
  return createPaginatedResponse(rows, rows.length, params.page, params.pageSize)
}
