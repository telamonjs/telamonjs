/**
 * `@telamonjs/data` — the server half of a TelamonJS list, ORM-agnostic:
 * the wire contract a `ListPage` sends and expects, and the sort/paging
 * sanitizers an endpoint runs on it, plus the audit helpers (`computeDiff`,
 * `computeChanges`, `redactPayload`, `createAuditRecorder`). ORM adapters live in subpaths (`@telamonjs/data/prisma`).
 *
 * @module data
 */

export type { SortField, PaginationParams, PaginationInput, PaginatedResponse } from './contract.js'
export { createPaginatedResponse, paginationArgs, sanitizePaginationParams } from './contract.js'
export { resolveSort, resolveSortPath } from './sort.js'
export type {
  AuthUser,
  FilterFieldConfig,
  FilterFieldType,
  FilterLabels,
  FilterOption,
  FilterValue,
} from './types.js'
export type {
  AuditRecord,
  AuditRecorder,
  AuditRecorderOptions,
  AuditRecordInput,
  FieldChange,
  ComputeDiffOptions,
  RedactPayloadOptions,
} from './audit.js'
export { computeChanges, computeDiff, createAuditRecorder, redactPayload, DEFAULT_REDACT_KEYS } from './audit.js'
