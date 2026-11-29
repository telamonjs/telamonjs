/**
 * Structural types for the RBAC materialized in the JWT.
 *
 * Duck-typed on purpose: the `AuthUser` from @telamonjs/auth
 * satisfies `UserWithPermissions` by shape, with no dependency between the
 * packages (contract verified by a test in checker.spec.ts).
 */

export interface RoleInfo {
  id: string
  code: string
  name?: string
}

/**
 * A role as apps carry it: the code itself (`'ADMIN'`) or an object with a
 * `code` (`{ code: 'ADMIN' }`, or a full `RoleInfo`).
 */
export type RoleRef = string | RoleInfo | { code: string }

/**
 * What the checker and the guard read from a user. Wider than
 * `UserWithPermissions`: `role`/`roles[]` may be plain strings — or objects
 * of the app's own shape, read through the `roleCode` option — and `id` is
 * optional: the check only needs an object (null/undefined = no user, denied).
 */
export interface PermissionSubject {
  id?: string
  role?: RoleRef | object | null
  roles?: readonly (RoleRef | object)[]
  permissions?: readonly string[]
}

export interface UserWithPermissions {
  id: string
  role?: RoleInfo | null
  roles?: RoleInfo[]
  permissions?: string[]
}

/**
 * Permission clause for the @Permissions decorator:
 * string = single permission; string[] = all required (AND).
 * Clauses among themselves are OR.
 */
export type PermissionClause = string | string[]
