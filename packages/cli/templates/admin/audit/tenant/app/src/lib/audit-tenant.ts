/**
 * The tenant of the audit trail (`telamonjs add admin audit --tenant`): every
 * row `audit()` and `recordAudit()` write carries it, and the audit API (list,
 * entry, export) and the /admin/auditoria pages only show its rows.
 *
 * Return your app's tenant resolver here, e.g. the signed-in user's tenant:
 *
 * ```ts
 * const user = await getCurrentUser()
 * return user.tenantId
 * ```
 *
 * Until then it throws, so audit queries fail closed instead of showing every
 * tenant's rows, and `audit()` writes its rows without a tenant.
 */
export async function auditTenantId(): Promise<string> {
  throw new Error('auditTenantId() is not wired to the tenant resolver yet: see src/lib/audit-tenant.ts')
}
