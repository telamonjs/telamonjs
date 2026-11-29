---
'@telamonjs/permissions': minor
---

Roles as plain strings, `@Authenticated()` and `@RequireAllPermissions()`.

- `createPermissionChecker` (and so the Nest guard), `bypassRoles`, `rolePermissions` and the role helpers (`isAdminRole`, `isSuperAdminRole`, `hasGlobalDataVisibility`) accept `role: string | { code }` and `roles: Array<string | { code }>`. A `request.user.role` of `'ADMIN'` used to be denied everything.
- `can`/`canAny`/`canAll` no longer require `user.id`: only `null`/`undefined` counts as "no user". A `{ role, permissions }` object without an `id` is checked by its roles and permissions. (A user object with an empty `id` and a granting role or permission now passes; it used to be denied.)
- New types `PermissionSubject` (what the checker and the guard read: `{ id?, role?, roles?, permissions? }`) and `RoleRef` (`string | RoleInfo | { code: string }`). `PermissionDeniedContext.user` is now a `PermissionSubject`.
- New `@Authenticated()` (`AUTHENTICATED_KEY`) in `@telamonjs/permissions/nest`: any logged-in user, no specific permission. It passes under `failClosed` and answers 401 without a user; a `@Permissions` on the same route still applies.
- New `@RequireAllPermissions(...codes)`: all codes required (AND), the same as `@Permissions([...codes])`. `@RequirePermission` keeps its OR semantics; its JSDoc and the docs now say so, with a "migrating from a local guard" table.
