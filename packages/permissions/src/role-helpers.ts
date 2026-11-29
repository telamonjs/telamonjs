import type { RoleInfo, RoleRef } from './types'

/**
 * A role in any accepted shape: a string or `{ code }` (a nullish `code`
 * counts as no role), or any other object read through a `roleCode` function.
 */
type AnyRole = RoleRef | { code?: string | null } | object

/** Reads a role code — the `roleCode` option of the checker and the guard. */
export type RoleCodeFn = (role: unknown) => string | undefined

/** The default `roleCode`: a string role, or the `code` of an object. */
function defaultRoleCode(role: unknown): string | undefined {
  if (typeof role === 'string') return role
  const code: unknown = (role as { code?: unknown }).code
  return typeof code === 'string' ? code : undefined
}

/**
 * The user's role codes: `roles[]` when non-empty, else the singular `role`.
 * Each role may be a plain string or an object with a `code` — or any shape
 * `roleCode` reads (e.g. `{ codigo }`); a missing role is never passed to it,
 * and an empty code counts as no role. The one place a role code is read —
 * checker, guard and the helpers below all go through it.
 */
export function roleCodes(
  role?: AnyRole | null,
  roles?: readonly AnyRole[],
  roleCode: RoleCodeFn = defaultRoleCode
): string[] {
  const list = roles?.length ? roles : [role]
  return list.flatMap((r) => {
    const code = r == null ? undefined : roleCode(r)
    return code ? [code] : []
  })
}

/**
 * Checks whether the user has the admin or superadmin role.
 * Checks roles[] (multi-role) with fallback to the singular role; roles may
 * be plain strings or `{ code }` objects — another shape is read by `roleCode`.
 */
export function isAdminRole(
  role?: AnyRole | null,
  roles?: readonly AnyRole[],
  roleCode?: RoleCodeFn
): boolean {
  return roleCodes(role, roles, roleCode).some((code) => code === 'admin' || code === 'superadmin')
}

/**
 * Checks whether the user has the superadmin role.
 * Use ONLY for privilege gates (system roles, system category,
 * impersonating a superadmin). For data scoping use hasGlobalDataVisibility.
 * Checks roles[] (multi-role) with fallback to the singular role; roles may
 * be plain strings or `{ code }` objects — another shape is read by `roleCode`.
 */
export function isSuperAdminRole(
  role?: AnyRole | null,
  roles?: readonly AnyRole[],
  roleCode?: RoleCodeFn
): boolean {
  return roleCodes(role, roles, roleCode).includes('superadmin')
}

/**
 * Global data scope (visibility filter bypass): admin and superadmin
 * see all records.
 * Do NOT use for privilege gates (use isSuperAdminRole).
 */
export function hasGlobalDataVisibility(
  role?: AnyRole | null,
  roles?: readonly AnyRole[],
  roleCode?: RoleCodeFn
): boolean {
  return isAdminRole(role, roles, roleCode)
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
