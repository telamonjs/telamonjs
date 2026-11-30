import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import type { AuditLog, Prisma } from '@prisma/client'
import {
  createAuditRecorder,
  createPaginatedResponse,
  sanitizePaginationParams,
  type AuditRecorder,
} from '@telamonjs/data'
import { PrismaService } from '../../common/prisma/prisma.service'
import { auditTenantId } from './audit.tenant' // @tenant

const EXACT_FILTERS = ['entityType', 'entityId', 'userId', 'action' /* {{subjectKeys}} */] as const

/** Exact filters (the subject columns included), from/to (ISO, inclusive), search, paging and sort. */
export type AuditListQuery = Partial<
  Record<(typeof EXACT_FILTERS)[number] | 'page' | 'pageSize' | 'sortBy' | 'sortOrder' | 'search' | 'from' | 'to', string>
>

/** The subject columns of AuditLog (`telamonjs add admin audit --subjects`), one indexed column each. */
export type AuditSubject = never /* {{subjectUnion}} */

const SORTABLE_FIELDS = new Set(['createdAt', 'action', 'entityType', 'entityId'])

/** Rows per exported file: past it, narrow the filters. */
const MAX_EXPORT_ROWS = 10_000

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

@Injectable()
export class AuditService {
  /**
   * Records a read of sensitive data or a domain action, which the
   * interceptor does not see. Inject AuditService (AuditModule is global):
   *
   * ```ts
   * await this.audit.record({ actor: { id: user.id }, action: 'REVEAL',
   *   entityType: 'customers', entityId: id, metadata: { field: 'taxId' } })
   * ```
   *
   * READ and REVEAL by the same user of the same record are written once per
   * 10 minutes, looked up in the table so every instance shares the window.
   * It rejects when the row cannot be written: await it before handing out
   * what it audits.
   */
  readonly record: AuditRecorder<AuditSubject>['record']

  constructor(private readonly prisma: PrismaService) {
    this.record = createAuditRecorder<AuditSubject>({
      tenant: auditTenantId, // @tenant
      dedup: {
        minutes: 10,
        actions: ['READ', 'REVEAL'],
        recent: (key, since) =>
          this.prisma.client.auditLog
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
        this.prisma.client.auditLog.create({
          data: { ...record, ...subjects, metadata: metadata as Prisma.InputJsonValue | undefined },
        }),
    }).record
  }

  async list(query: AuditListQuery) {
    const { page, pageSize } = sanitizePaginationParams({
      page: Number(query.page) || undefined,
      pageSize: Number(query.pageSize) || undefined,
      defaultPageSize: 50,
    })
    const sortBy = query.sortBy && SORTABLE_FIELDS.has(query.sortBy) ? query.sortBy : 'createdAt'
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc'
    const where = await this.where(query)

    const client = this.prisma.client
    const [data, total] = await Promise.all([
      client.auditLog.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      client.auditLog.count({ where }),
    ])
    return createPaginatedResponse(await this.withUsers(data), total, page, pageSize)
  }

  async getById(id: string) {
    const where: Prisma.AuditLogWhereInput = { id }
    where.tenantId = await auditTenantId() // @tenant
    const entry = await this.prisma.client.auditLog.findFirst({ where })
    if (!entry) throw new NotFoundException('Audit entry not found')
    const [withUser] = await this.withUsers([entry])
    return withUser
  }

  /**
   * The list's filters as CSV, newest first. The export is itself recorded
   * (EXPORT, with the filters and the row count) before the file goes out:
   * no record, no file.
   */
  async exportCsv(query: AuditListQuery, actor: { id: string; impersonatedBy?: string }): Promise<string> {
    const entries = await this.prisma.client.auditLog.findMany({
      where: await this.where(query),
      orderBy: { createdAt: 'desc' },
      take: MAX_EXPORT_ROWS,
    })
    await this.record({
      actor,
      action: 'EXPORT',
      entityType: 'audit',
      metadata: { format: 'csv', filters: query, rows: entries.length },
    })
    const cell = (value: unknown): string => {
      if (value == null) return ''
      let text = value instanceof Date ? value.toISOString() : typeof value === 'object' ? JSON.stringify(value) : String(value)
      // a cell a spreadsheet would run as a formula gets a leading '
      if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
    }
    const lines = entries.map((entry) => CSV_COLUMNS.map((key) => cell(entry[key])).join(','))
    return [CSV_COLUMNS.join(','), ...lines].join('\r\n')
  }

  /** Every audit query goes through here. */
  private async where(query: AuditListQuery): Promise<Prisma.AuditLogWhereInput> {
    const where: Prisma.AuditLogWhereInput = {}
    where.tenantId = await auditTenantId() // @tenant
    for (const key of EXACT_FILTERS) {
      const value = query[key]
      if (value) where[key] = value
    }
    if (query.from || query.to) {
      const gte = query.from ? new Date(query.from) : undefined
      const lte = query.to ? new Date(query.to) : undefined
      if ([gte, lte].some((date) => date && Number.isNaN(date.getTime()))) {
        throw new BadRequestException('from/to must be ISO dates')
      }
      where.createdAt = { gte, lte }
    }
    if (query.search) {
      where.OR = [
        { entityType: { contains: query.search, mode: 'insensitive' } },
        { entityId: { contains: query.search } },
        { path: { contains: query.search, mode: 'insensitive' } },
      ]
    }
    return where
  }

  /** Entries with the name and email of the user who acted (`user`, null when deleted or anonymous). */
  private async withUsers<T extends { userId: string | null }>(entries: T[]) {
    const ids = [...new Set(entries.flatMap((entry) => (entry.userId ? [entry.userId] : [])))]
    const users = await this.prisma.client.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, email: true },
    })
    const byId = new Map(users.map((user) => [user.id, user]))
    return entries.map((entry) => ({ ...entry, user: (entry.userId && byId.get(entry.userId)) || null }))
  }
}
