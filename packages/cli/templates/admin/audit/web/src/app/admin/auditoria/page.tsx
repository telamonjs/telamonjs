'use client'

import { ListPage } from '@telamonjs/ui'
import { auditoriaConfig } from './config'

// Filters a link can carry: /admin/auditoria?entityId=42, or a subject column
// (?customerId=...) for everything that touched it
const URL_FILTERS = Object.fromEntries(
  ['entityType', 'entityId', 'userId' /* {{subjectKeys}} */].map((key) => [key, 'string'] as const)
)

// Read-only list; each entry opens in the view dialog.
export default function AuditoriaPage() {
  return <ListPage config={auditoriaConfig} urlSync urlFilters={URL_FILTERS} />
}
