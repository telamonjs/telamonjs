/**
 * The ONLY file that calls fetch() for the audit log. config.tsx and
 * components import from here — never fetch() directly.
 */
import type { PaginatedResponse, PaginationParams } from '@telamonjs/ui'

export interface AuditLog {
  id: string
  userId: string | null
  impersonatedBy: string | null
  action: string
  entityType: string
  entityId: string | null
  /** Request body or `{ field: { old, new } }` diff, secrets redacted */
  changes: unknown
  /** What an explicit record (`recordAudit`) carries, secrets redacted */
  metadata: unknown
  // {{subjectFields}}
  ipAddress: string | null
  userAgent: string | null
  method: string | null
  path: string | null
  statusCode: number | null
  createdAt: string
  /** Who acted (null when anonymous or since deleted) */
  user: { id: string; name: string | null; email: string } | null
}

const BASE_URL = '/api/audit'

async function parse<T>(res: Response, errorMessage: string): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.message ?? errorMessage)
  }
  return res.json()
}

/** Search, sort and every filter the API takes (toolbar filters, URL filters). */
function filterQuery(params: PaginationParams): URLSearchParams {
  const query = new URLSearchParams()
  if (params.search) query.set('search', params.search)
  if (typeof params.sortBy === 'string' && params.sortBy) query.set('sortBy', params.sortBy)
  if (params.sortOrder) query.set('sortOrder', params.sortOrder)
  for (const key of ['action', 'entityType', 'entityId', 'userId', 'from', 'to' /* {{subjectKeys}} */]) {
    const value = params.filters?.[key]
    if (typeof value === 'string' && value) query.set(key, value)
  }
  return query
}

export const auditApi = {
  list: (params: PaginationParams): Promise<PaginatedResponse<AuditLog>> => {
    const query = filterQuery(params)
    query.set('page', String(params.page))
    query.set('pageSize', String(params.pageSize))

    return fetch(`${BASE_URL}?${query}`, { credentials: 'include' }).then((res) =>
      parse(res, 'Failed to load the audit log')
    )
  },
  getById: (id: string): Promise<AuditLog> =>
    fetch(`${BASE_URL}/${id}`, { credentials: 'include' }).then((res) =>
      parse(res, 'Audit entry not found')
    ),
  /** Downloads the filtered list as CSV. The API records the export before answering. */
  exportCsv: async (params: PaginationParams): Promise<void> => {
    const res = await fetch(`${BASE_URL}/export?${filterQuery(params)}`, { credentials: 'include' })
    if (!res.ok) await parse(res, 'Failed to export the audit log')
    const url = URL.createObjectURL(await res.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  },
}
