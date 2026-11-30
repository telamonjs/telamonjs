/**
 * Audit trail of the Route Handlers. Next.js has no interceptors, so each
 * mutating handler calls `audit()` once it succeeds (src/app/api/usuarios and
 * src/app/api/roles already do). Secrets in `changes` are masked
 * (`redactPayload`); a failed write is logged and never fails the request.
 * Reads of sensitive data and domain actions go through `recordAudit()`.
 */
import type { AuditLog, Prisma } from '@prisma/client'
import { computeDiff, createAuditRecorder, redactPayload } from '@telamonjs/data'
import { prisma } from '@/lib/prisma'
import { auditTenantId } from '@/lib/audit-tenant' // @tenant

export interface AuditInput {
  /** CREATE, UPDATE, DELETE, ACTIVATE, DEACTIVATE, GRANT, REVOKE... */
  action: string
  /** The resource, as its route names it: 'usuarios', 'roles'... */
  entityType: string
  entityId?: string
  /** What was sent. With `before`, only the fields that changed are kept (`computeDiff`). */
  changes?: object
  /** The row before an update. */
  before?: object
  /** The response status. Default 200. */
  statusCode?: number
}

/**
 * The client address as the trusted reverse proxy saw it. Each proxy that
 * appends to X-Forwarded-For (nginx `$proxy_add_x_forwarded_for`, Traefik, a
 * load balancer) adds the address it received from on the right; whatever is
 * left of those entries came from the client, not the proxy. So the IP is
 * the TRUSTED_PROXY_HOPS-th entry from the right — default 1, one proxy in
 * front of Next (like `trust proxy` 1 on the monorepo API). Reached directly
 * with no proxy? Set TRUSTED_PROXY_HOPS=0: no header is trusted, ipAddress is null.
 */
function clientIp(request: Request): string | null {
  const hops = Number(process.env.TRUSTED_PROXY_HOPS || 1)
  if (!Number.isInteger(hops) || hops < 1) return null
  const chain = (request.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((hop) => hop.trim())
    .filter(Boolean)
  return chain.at(-hops) ?? null
}

export async function audit(request: Request, user: { id: string }, input: AuditInput): Promise<void> {
  const { before, changes, statusCode = 200, ...entry } = input
  const payload = before && changes ? computeDiff(before, changes) : changes
  // @tenant:begin
  // A failing tenant resolver must not lose the entry: it is written without a tenant
  const tenantId = await auditTenantId().catch((error: unknown) => {
    console.error('[audit] tenant resolver failed', error)
    return null
  })
  // @tenant:end
  try {
    await prisma.auditLog.create({
      data: {
        ...entry,
        tenantId, // @tenant
        userId: user.id,
        changes:
          payload && Object.keys(payload).length > 0
            ? (redactPayload(payload) as Prisma.InputJsonValue)
            : undefined,
        ipAddress: clientIp(request),
        userAgent: request.headers.get('user-agent'),
        method: request.method,
        path: new URL(request.url).pathname,
        statusCode,
      },
    })
  } catch (error) {
    console.error('[audit] write failed', error)
  }
}

/** The subject columns of AuditLog (`telamonjs add admin audit --subjects`), one indexed column each. */
export type AuditSubject = never /* {{subjectUnion}} */

const recorder = createAuditRecorder<AuditSubject>({
  tenant: auditTenantId, // @tenant
  // READ and REVEAL by the same user of the same record: once per 10 minutes,
  // looked up in the table so every instance shares the window
  dedup: {
    minutes: 10,
    actions: ['READ', 'REVEAL'],
    recent: (key, since) =>
      prisma.auditLog
        .findFirst({
          where: {
            tenantId: key.tenantId, // @tenant
            userId: key.userId,
            action: key.action,
            entityType: key.entityType,
            entityId: key.entityId,
            createdAt: { gte: since },
          },
          select: { id: true },
        })
        .then(Boolean),
  },
  write: ({ subjects, metadata, ...record }) =>
    prisma.auditLog.create({
      data: { ...record, ...subjects, metadata: metadata as Prisma.InputJsonValue | undefined },
    }),
})

/**
 * Records a read of sensitive data or a domain action, which `audit()` does
 * not see. It rejects when the row cannot be written: await it before handing
 * out what it audits.
 *
 * ```ts
 * await recordAudit({ actor: currentUser, action: 'REVEAL', entityType: 'customers',
 *   entityId: id, metadata: { field: 'taxId' } })
 * ```
 */
export const recordAudit = recorder.record

const EXACT_FILTERS = ['entityType', 'entityId', 'userId', 'action' /* {{subjectKeys}} */] as const

/**
 * The list's filters as a `where` (exact: entityType, entityId, userId, action
 * and the subject columns; from/to as ISO dates, inclusive; search over the
 * entity, record id and path); null when from/to is not a date.
 */
export async function auditWhere(params: URLSearchParams): Promise<Prisma.AuditLogWhereInput | null> {
  const where: Prisma.AuditLogWhereInput = {}
  where.tenantId = await auditTenantId() // @tenant
  for (const key of EXACT_FILTERS) {
    const value = params.get(key)
    if (value) where[key] = value
  }
  const from = params.get('from')
  const to = params.get('to')
  if (from || to) {
    const gte = from ? new Date(from) : undefined
    const lte = to ? new Date(to) : undefined
    if ([gte, lte].some((date) => date && Number.isNaN(date.getTime()))) return null
    where.createdAt = { gte, lte }
  }
  const search = params.get('search')
  if (search) {
    where.OR = [
      { entityType: { contains: search, mode: 'insensitive' } },
      { entityId: { contains: search } },
      { path: { contains: search, mode: 'insensitive' } },
    ]
  }
  return where
}

/** One entry by id, or null. */
export async function findAuditEntry(id: string): Promise<AuditLog | null> {
  const where: Prisma.AuditLogWhereInput = { id }
  where.tenantId = await auditTenantId() // @tenant
  return prisma.auditLog.findFirst({ where })
}

/** Entries with the name and email of the user who acted (`user`, null when deleted or anonymous). */
export async function withUsers<T extends { userId: string | null }>(entries: T[]) {
  const ids = [...new Set(entries.flatMap((entry) => (entry.userId ? [entry.userId] : [])))]
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, email: true },
  })
  const byId = new Map(users.map((user) => [user.id, user]))
  return entries.map((entry) => ({ ...entry, user: (entry.userId && byId.get(entry.userId)) || null }))
}

const CSV_COLUMNS: Array<keyof AuditLog> = [
  'createdAt',
  'userId',
  'impersonatedBy',
  'action',
  'entityType',
  'entityId' /* {{subjectKeys}} */,
  'ipAddress',
  'method',
  'path',
  'statusCode',
  'changes',
  'metadata',
]

/** Entries as CSV (RFC 4180). A cell a spreadsheet would run as a formula gets a leading `'`. */
export function auditCsv(entries: AuditLog[]): string {
  const cell = (value: unknown): string => {
    if (value == null) return ''
    let text = value instanceof Date ? value.toISOString() : typeof value === 'object' ? JSON.stringify(value) : String(value)
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const lines = entries.map((entry) => CSV_COLUMNS.map((key) => cell(entry[key])).join(','))
  return [CSV_COLUMNS.join(','), ...lines].join('\r\n')
}
