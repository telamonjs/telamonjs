import { NextRequest, NextResponse } from 'next/server'
import { createPaginatedResponse, sanitizePaginationParams } from '@telamonjs/data'
import { prisma } from '@/lib/prisma'
import { requirePermission } from '@/lib/auth'
import { auditWhere, withUsers } from '@/lib/audit'

const SORTABLE_FIELDS = new Set(['createdAt', 'action', 'entityType', 'entityId'])

/**
 * GET /api/audit — read-only: entries are written by `audit()` and
 * `recordAudit()` (src/lib/audit.ts). Filters: see `auditWhere`.
 */
export async function GET(request: NextRequest) {
  const currentUser = await requirePermission('audit.read')
  if (currentUser instanceof NextResponse) return currentUser

  const params = new URL(request.url).searchParams
  const num = (key: string) => Number(params.get(key)) || undefined
  const { page, pageSize } = sanitizePaginationParams({
    page: num('page'),
    pageSize: num('pageSize'),
    defaultPageSize: 50,
  })
  const sortByParam = params.get('sortBy')
  const sortBy = sortByParam && SORTABLE_FIELDS.has(sortByParam) ? sortByParam : 'createdAt'
  const sortOrder = params.get('sortOrder') === 'asc' ? 'asc' : 'desc'

  const where = await auditWhere(params)
  if (!where) return NextResponse.json({ message: 'from/to must be ISO dates' }, { status: 400 })

  const [data, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ])

  return NextResponse.json(createPaginatedResponse(await withUsers(data), total, page, pageSize))
}
