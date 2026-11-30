import { Controller, Get, Header, Param, Query } from '@nestjs/common'
import { Permissions } from '@telamonjs/permissions/nest'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import type { AuthUser } from '../../common/guards/jwt-auth.guard'
import { AuditService, type AuditListQuery } from './audit.service'

// Read-only: entries are written by AuditInterceptor and AuditService.record, never through the API.
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  /** Filters: entityType, entityId, userId, action and the subject columns (exact), from/to (ISO, inclusive), search. */
  @Permissions('audit.read')
  @Get()
  list(@Query() query: AuditListQuery) {
    return this.auditService.list(query)
  }

  /** The list's filters as CSV; the export itself is recorded. Declared before `:id`, which would catch it. */
  @Permissions('audit.export')
  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="audit-log.csv"')
  exportCsv(@Query() query: AuditListQuery, @CurrentUser() user: AuthUser) {
    return this.auditService.exportCsv(query, { id: user.id, impersonatedBy: user.originalUser?.id })
  }

  @Permissions('audit.read')
  @Get(':id')
  getById(@Param('id') id: string) {
    return this.auditService.getById(id)
  }
}
