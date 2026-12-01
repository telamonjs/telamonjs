# Changelog

## 1.7.1

### Patch Changes

- 310bc86: `prismaScopeWhere` answers `none` with an empty `in` on a mapped column, which stays false when nested in an `AND`. The previous empty `OR` was dropped by Prisma inside an `AND`.

## 1.7.0

### Minor Changes

- af2c40d: Scoped role assignments, resolved on the server:

  - `createAccessControl({ levels, load, ttlMs?, createError? })`: a user holds roles through assignments (an optional scope target and validity window), each role permission carries a level from the app's ordered list. It answers `can(user, permission, target?)`, `assert(...)` (throws `AccessDeniedError`, status 403, or `createError`), `where(user, permission)` (a scope descriptor: `all`, `none` or one id list per level) and `canGrant(granter, role, target?)` (nobody grants wider than they hold). The app's loader is cached per user for `ttlMs` (default 60 s), so a revocation applies within it; `invalidate(userId?)` applies it at once.
  - `prismaScopeWhere(filter, columns)` turns the descriptor into a Prisma `where`.
  - `createPermissionsGuard({ access })` checks `@Permissions` against the assignments instead of the token's `permissions[]`. Without the option the guard is unchanged.
  - The Prisma fragment gains a nullable `RolePermission.level` and a `RoleAssignment` table, both additive.

## 1.6.0

### Minor Changes

- 695a1cd: `createPermissionChecker` and `createPermissionsGuard` take `roleCode`, which reads the code of a role of the app's own shape (e.g. `(role) => (role as Papel).codigo` for roles shaped `{ id, codigo, nome }`), so `bypassRoles` and `rolePermissions` match them. `isAdminRole`, `isSuperAdminRole` and `hasGlobalDataVisibility` take it as a third argument, and `PermissionSubject` accepts such role objects. Without it, roles are read as before: a string or a `{ code }` object. New type export: `RoleCodeFn`.

  `createPermissionsGuard` also takes `messages: { unauthenticated?, forbidden? }` (`forbidden` may be a function of the route's required clauses) for the default exception texts, and `unauthenticatedStatus: 401 | 403` (default 401) for apps that answer a request without a user with a 403. `createException` gets a third argument, `{ required, user, request }`, so the response can name the missing permission.

## 1.5.0

### Minor Changes

- ed414e4: The NestJS guard now admits API-key callers (`request.servicePrincipal` from `@telamonjs/auth`, no `request.user`) on routes marked `@AllowServiceToken()`: a principal with a `permissions` array is checked like a user, one without it passes on the marker. Routes without the marker still answer 401.

## 1.4.0

### Minor Changes

- b540896: Roles as plain strings, `@Authenticated()` and `@RequireAllPermissions()`.

  - `createPermissionChecker` (and so the Nest guard), `bypassRoles`, `rolePermissions` and the role helpers (`isAdminRole`, `isSuperAdminRole`, `hasGlobalDataVisibility`) accept `role: string | { code }` and `roles: Array<string | { code }>`. A `request.user.role` of `'ADMIN'` used to be denied everything.
  - `can`/`canAny`/`canAll` no longer require `user.id`: only `null`/`undefined` counts as "no user". A `{ role, permissions }` object without an `id` is checked by its roles and permissions. (A user object with an empty `id` and a granting role or permission now passes; it used to be denied.)
  - New types `PermissionSubject` (what the checker and the guard read: `{ id?, role?, roles?, permissions? }`) and `RoleRef` (`string | RoleInfo | { code: string }`). `PermissionDeniedContext.user` is now a `PermissionSubject`.
  - New `@Authenticated()` (`AUTHENTICATED_KEY`) in `@telamonjs/permissions/nest`: any logged-in user, no specific permission. It passes under `failClosed` and answers 401 without a user; a `@Permissions` on the same route still applies.
  - New `@RequireAllPermissions(...codes)`: all codes required (AND), the same as `@Permissions([...codes])`. `@RequirePermission` keeps its OR semantics; its JSDoc and the docs now say so, with a "migrating from a local guard" table.

## 1.3.0

### Minor Changes

- 8f0ce72: The Prisma fragment (`@telamonjs/permissions/prisma/schema.prisma`) is now the RBAC core every consumer app shares, in English: `Role`, `Permission` (`code` = `module.action`, `action` a String), `RolePermission` and `UserRole`, with the relation to the app's own `User` explained in comments. The one-app extras of the old pt-BR fragment (`AcaoPermissao` with nine actions, `cor`/`prioridade`, `requerContexto`/`tempoExpiracao`, `condicoes`/`escopo`, `PermissaoUsuario`, `LogPermissao`) are gone. The fragment is a template apps copy, not runtime code: schemas already copied from the old one keep working untouched.

  New `diffPermissionCatalog(catalog, rows)`, a pure helper (root entry, Nest-free) that compares the permission catalog defined in code with the `Permission` rows and returns `{ toCreate, toUpdate, toDelete, unchanged }`; the README and the docs site show the sync with Prisma in one transaction.

## 1.2.0

### Minor Changes

- eedd1c4: `createPermissionChecker` (and `createPermissionsGuard`) take two optional settings: `rolePermissions` (permissions granted by role code, merged with the user's own `permissions[]`) and `wildcard` (a code such as `'*'` that grants every permission). Without them the checks behave as before; an empty requirement list still denies.

## 1.1.1

### Patch Changes

- 7a4ee78: An empty permission list now denies instead of granting access. `canAll(user, [])` and `canAny(user, [])` return `false` for every user, bypass roles included. `@Permissions()` with no clause, or with an empty `[]` clause, throws when the decorator is applied, and `createPermissionsGuard()` denies (403) a route whose permission metadata is an empty list instead of treating it as a route without the decorator (which left it open unless `failClosed` was set).

## 1.1.0

### Minor Changes

- 0384dc9: Nest guard options for late configuration, linked packages and denial logging.

  - `@telamonjs/auth`: `createJwtAuthGuard({ secret })` also accepts a function (sync or async) resolved on every request, e.g. `secret: () => process.env.AUTH_SECRET`, so the secret can come from env loaded after the guard module is imported. Static values keep working.
  - `@telamonjs/auth` and `@telamonjs/permissions`: new `createException?: (status: 401 | 403, message: string) => Error` option on `createJwtAuthGuard` and `createPermissionsGuard`. While a package is linked, pass the host's `UnauthorizedException`/`ForbiddenException` so the host's exception filters recognize them (otherwise they surface as a 500). Default unchanged.
  - `@telamonjs/permissions`: new `onDenied?: ({ user, required, request }) => void` option, called right before every 403 (the response message stays the generic `Insufficient permissions`). New exported type `PermissionDeniedContext`.

## 1.0.2

### Patch Changes

- 3f8c5f7: Harden the NestJS permissions guard.

  - **Behaviour change:** a request with no `request.user` now gets a 401
    (`UnauthorizedException`) instead of a 403 (`ForbiddenException`). A user
    without the required permission still gets a 403.
  - The 403 message is now the generic `Insufficient permissions`; it no longer
    lists the required permission codes to the client.
  - New opt-in `failClosed` option on `createPermissionsGuard`: when true, a route
    without `@Permissions` is denied unless marked `@Public()`. New `Public()` /
    `IS_PUBLIC_KEY` exports in `@telamonjs/permissions/nest` use the same `'isPublic'`
    key as `@telamonjs/auth/nest`, so one decorator works for both guards. Default
    stays `false`.

## 1.0.1

First public release of `@telamonjs/permissions`. Release notes: [CHANGELOG.md](https://github.com/telamonjs/telamonjs/blob/main/CHANGELOG.md).
