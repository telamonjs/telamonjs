import type { RoleInfo, RoleRef } from './types'

/** A role in any accepted shape; a nullish `code` counts as no role. */
type AnyRole = RoleRef | { code?: string | null }

function codeOf(role: AnyRole | null | undefined): string | undefined {
  if (typeof role === 'string') return role || undefined
  return role?.code ?? undefined
}

/**
 * The user's role codes: `roles[]` when non-empty, else the singular `role`.
 * Each role may be a plain string or an object with a `code`. The one place a
 * role code is read — checker, guard and the helpers below all go through it.
 */
export function roleCodes(
  role?: AnyRole | null,
  roles?: readonly AnyRole[]
): string[] {
  const list = roles?.length ? roles : [role]
  return list.flatMap((r) => {
    const code = codeOf(r)
    return code ? [code] : []
  })
}

/**
 * Checks whether the user has the admin or superadmin role.
 * Checks roles[] (multi-role) with fallback to the singular role; roles may
 * be plain strings or `{ code }` objects.
 */
export function isAdminRole(
  role?: AnyRole | null,
  roles?: readonly AnyRole[]
): boolean {
  return roleCodes(role, roles).some((code) => code === 'admin' || code === 'superadmin')
}

/**
 * Checks whether the user has the superadmin role.
 * Use ONLY for privilege gates (system roles, system category,
 * impersonating a superadmin). For data scoping use hasGlobalDataVisibility.
 * Checks roles[] (multi-role) with fallback to the singular role; roles may
 * be plain strings or `{ code }` objects.
 */
export function isSuperAdminRole(
  role?: AnyRole | null,
  roles?: readonly AnyRole[]
): boolean {
  return roleCodes(role, roles).includes('superadmin')
}

/**
 * Global data scope (visibility filter bypass): admin and superadmin
 * see all records.
 * Do NOT use for privilege gates (use isSuperAdminRole).
 */
export function hasGlobalDataVisibility(
  role?: AnyRole | null,
  roles?: readonly AnyRole[]
): boolean {
  return isAdminRole(role, roles)
}

/**
 * Extracts the primary role (first in the list, or the singular role).
 */
export function getPrimaryRole(
  role?: RoleInfo | null,
  roles?: RoleInfo[]
): RoleInfo | null {
  if (roles?.length) return roles[0]
  return role ?? null
}
