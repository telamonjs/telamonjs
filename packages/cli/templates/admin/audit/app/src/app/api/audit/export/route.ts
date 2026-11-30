import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requirePermission } from '@/lib/auth'
import { auditCsv, auditWhere, recordAudit } from '@/lib/audit'

/** Rows per file: past it, narrow the filters. */
const MAX_ROWS = 10_000

/**
 * GET /api/audit/export — the list's filters (see `auditWhere`) as CSV,
 * newest first. The export is itself recorded (EXPORT, with the filters and
 * the row count) before the file goes out: no record, no file.
 */
export async function GET(request: NextRequest) {
  const currentUser = await requirePermission('audit.export')
  if (currentUser instanceof NextResponse) return currentUser

  const params = new URL(request.url).searchParams
  const where = await auditWhere(params)
  if (!where) return NextResponse.json({ message: 'from/to must be ISO dates' }, { status: 400 })

  const entries = await prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: MAX_ROWS })
  await recordAudit({
    actor: currentUser,
    action: 'EXPORT',
    entityType: 'audit',
    metadata: { format: 'csv', filters: Object.fromEntries(params), rows: entries.length },
  })

  return new NextResponse(auditCsv(entries), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="audit-log.csv"',
    },
  })
}
