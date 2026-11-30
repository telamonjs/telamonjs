/**
 * The ONLY file that talks to the audit API. config.tsx and components
 * import from here — never call apiGet directly.
 */
import type { PaginatedResponse, PaginationParams } from '@telamonjs/ui'
import { apiGet } from './client'

export interface AuditLog {
  id: string
  userId: string | null
  impersonatedBy: string | null
  action: string
  entityType: string
  entityId: string | null
  /** Request body, secrets redacted (`createAuditInterceptor`) */
  changes: unknown
  /** What an explicit record (`AuditService.record`) carries, secrets redacted */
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

const BASE_URL = '/audit'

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

    return apiGet(`${BASE_URL}?${query}`, 'Failed to load the audit log')
  },
  getById: (id: string): Promise<AuditLog> => apiGet(`${BASE_URL}/${id}`, 'Audit entry not found'),
  /** Downloads the filtered list as CSV. The API records the export before answering. */
  exportCsv: async (params: PaginationParams): Promise<void> => {
    // A file, not SuperJSON: fetched directly, same origin as apiGet
    const res = await fetch(`/v1${BASE_URL}/export?${filterQuery(params)}`, { credentials: 'include' })
    if (!res.ok) throw new Error('Failed to export the audit log')
    const url = URL.createObjectURL(await res.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  },
}
