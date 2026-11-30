/**
 * The tenant of the audit trail (`telamonjs add admin audit --tenant`): every
 * row AuditInterceptor and AuditService.record write carries it, and the
 * audit API (list, entry, export) only shows its rows.
 *
 * Return your app's tenant resolver here, e.g. one backed by AsyncLocalStorage:
 *
 * ```ts
 * return requireTenant()
 * ```
 *
 * Until then it throws, so audit queries fail closed instead of showing every
 * tenant's rows, and the interceptor writes its rows without a tenant.
 */
export async function auditTenantId(): Promise<string> {
  throw new Error('auditTenantId() is not wired to the tenant resolver yet: see apps/api/src/modules/audit/audit.tenant.ts')
}
