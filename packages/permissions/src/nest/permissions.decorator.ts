import { SetMetadata } from '@nestjs/common'
import type { PermissionClause } from '../types'

export const PERMISSIONS_KEY = 'permissions'

/**
 * Declares the permissions required by a route/controller.
 *
 * Semantics: the arguments are OR; the codes inside one array argument are AND.
 * - `@Permissions('a.read', 'a.write')` → requires ONE of the two (OR)
 * - `@Permissions(['a.read', 'a.write'])` → requires BOTH (AND) — or use
 *   `@RequireAllPermissions('a.read', 'a.write')`
 * - `@Permissions(['a.read', 'a.write'], 'admin')` → both, or `admin`
 *
 * Throws at decoration time when given no clause or an empty `[]` clause.
 *
 * Usage:
 * ```ts
 * @Get('admin')
 * @UseGuards(JwtAuthGuard, PermissionsGuard)
 * @Permissions('admin.read', 'admin.write')
 * getAdminData() {}
 * ```
 */
export const Permissions = (...clauses: PermissionClause[]) => {
  // Fail fast: an empty list would read as "no decorator" and leave the route open
  if (clauses.length === 0) {
    throw new Error('@Permissions() needs at least one permission')
  }
  if (clauses.some((clause) => Array.isArray(clause) && clause.length === 0)) {
    throw new Error('@Permissions() got an empty AND clause ([])')
  }
  return SetMetadata(PERMISSIONS_KEY, clauses)
}

/**
 * Alias of `Permissions` (projects that use the @RequirePermission convention).
 *
 * Same semantics: `@RequirePermission('a', 'b')` requires `a` **OR** `b`.
 * A local guard of that name usually meant "all of them" — for that, use
 * `@RequireAllPermissions('a', 'b')`.
 */
export const RequirePermission = Permissions

/**
 * Requires ALL the given permissions (AND) — `@RequireAllPermissions('a', 'b')`
 * is `@Permissions(['a', 'b'])`. Throws at decoration time when given no code.
 */
export const RequireAllPermissions = (...codes: string[]) => {
  if (codes.length === 0) {
    throw new Error('@RequireAllPermissions() needs at least one permission')
  }
  return Permissions(codes)
}

/**
 * Same key as `@telamonjs/auth/nest`'s `IS_PUBLIC_KEY`, so either package's
 * `Public()` marks a route public for both guards (no dependency between them).
 */
export const IS_PUBLIC_KEY = 'isPublic'

/** Marks a route/controller public — lets it through a `failClosed` guard. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true)

/**
 * Same key as `@telamonjs/auth/nest`'s `ALLOW_SERVICE_TOKEN_KEY`: the guard
 * reads auth's `@AllowServiceToken()` to admit an API-key caller
 * (`request.servicePrincipal`) without a dependency between the packages.
 */
export const ALLOW_SERVICE_TOKEN_KEY = 'allowServiceToken'

export const AUTHENTICATED_KEY = 'isAuthenticated'

/**
 * Marks a route/controller as "any logged-in user, no specific permission".
 * The guard lets it through when `request.user` is set — with or without
 * `failClosed` — and answers 401 when it is not. It grants no permission:
 * a `@Permissions` on the same route still applies.
 */
export const Authenticated = () => SetMetadata(AUTHENTICATED_KEY, true)
