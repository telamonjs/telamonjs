import { roleCodes, type RoleCodeFn } from './role-helpers'
import type { PermissionSubject } from './types'

export interface PermissionCheckerConfig {
  /**
   * Roles with full bypass (all permissions granted automatically).
   * App-specific domain — e.g. ['superadmin'] or ['superadmin','admin'].
   * Matched against every role code of the user, whether the role is a plain
   * string (`role: 'ADMIN'`) or an object (`role: { code: 'ADMIN' }`).
   */
  bypassRoles: readonly string[]
  /**
   * Permissions granted by role code, merged with the user's own
   * `permissions[]` — for apps whose role → permissions table lives in code
   * instead of the JWT. Every role in `roles[]` counts (the singular `role`
   * is the fallback, as for `bypassRoles`).
   */
  rolePermissions?: Readonly<Record<string, readonly string[]>>
  /**
   * A permission code that grants every permission when the user holds it
   * (in the JWT array or through `rolePermissions`) — e.g. `'*'`. An empty
   * requirement list still denies.
   */
  wildcard?: string
  /**
   * Reads the code of one role, for apps whose roles are not a string or a
   * `{ code }` object — e.g. `(role) => (role as Papel).codigo` for roles
   * shaped `{ id, codigo, nome }`. Applied to every entry of `roles[]` (or to
   * the singular `role`) before `bypassRoles` and `rolePermissions` match;
   * never called for a missing role, and an empty or undefined result counts
   * as no role. Default: the string itself, or the object's `code`.
   */
  roleCode?: RoleCodeFn
}

export interface PermissionChecker {
  /** true if the user has any bypass role (roles[] first, singular role fallback) */
  hasBypassRole(user: PermissionSubject | null | undefined): boolean
  /** Checks a single permission against the JWT array (no query) */
  can(user: PermissionSubject | null | undefined, permission: string): boolean
  /** ANY of the permissions (OR). An empty list denies, bypass roles included. */
  canAny(user: PermissionSubject | null | undefined, permissions: string[]): boolean
  /** ALL of the permissions (AND). An empty list denies, bypass roles included. */
  canAll(user: PermissionSubject | null | undefined, permissions: string[]): boolean
}

/**
 * Creates the app's client-safe permission checker.
 *
 * The user is any object with `role`/`roles[]` (strings, `{ code }`, or any
 * shape `roleCode` reads) and/or
 * `permissions[]`; `id` is not read. Only null/undefined counts as "no user".
 *
 * Usage (once per app, re-export the functions):
 * ```ts
 * const checker = createPermissionChecker({ bypassRoles: ['superadmin'] })
 * export const { can, canAny, canAll, hasBypassRole } = checker
 * ```
 */
export function createPermissionChecker(
  config: PermissionCheckerConfig
): PermissionChecker {
  const { bypassRoles: bypass, rolePermissions, wildcard, roleCode } = config

  function hasBypassRole(user: PermissionSubject | null | undefined): boolean {
    if (!user) return false
    return roleCodes(user.role, user.roles, roleCode).some((code) => bypass.includes(code))
  }

  /** The user's permission test: JWT array + role map, wildcard aware. */
  function holder(user: PermissionSubject): (permission: string) => boolean {
    const granted = rolePermissions
      ? [
          ...(user.permissions ?? []),
          ...roleCodes(user.role, user.roles, roleCode).flatMap((code) => rolePermissions[code] ?? [])
        ]
      : (user.permissions ?? [])
    if (wildcard !== undefined && granted.includes(wildcard)) return () => true
    return (permission) => granted.includes(permission)
  }

  function can(
    user: PermissionSubject | null | undefined,
    permission: string
  ): boolean {
    if (!user) return false
    if (hasBypassRole(user)) return true
    return holder(user)(permission)
  }

  function canAny(
    user: PermissionSubject | null | undefined,
    permissions: string[]
  ): boolean {
    // An empty requirement is a bug, not "nothing required": deny it for
    // everyone, so testing as a bypass role cannot hide it
    if (permissions.length === 0 || !user) return false
    if (hasBypassRole(user)) return true
    return permissions.some(holder(user))
  }

  function canAll(
    user: PermissionSubject | null | undefined,
    permissions: string[]
  ): boolean {
    if (permissions.length === 0 || !user) return false
    if (hasBypassRole(user)) return true
    return permissions.every(holder(user))
  }

  return { hasBypassRole, can, canAny, canAll }
}
