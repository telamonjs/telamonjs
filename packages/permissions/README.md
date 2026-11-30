<a href="https://github.com/telamonjs/telamonjs"><img alt="TelamonJS" src="https://cdn.jsdelivr.net/gh/telamonjs/telamonjs@main/.github/assets/logo-mark.svg" height="40"></a>

# @telamonjs/permissions

[![npm](https://img.shields.io/npm/v/@telamonjs/permissions.svg)](https://www.npmjs.com/package/@telamonjs/permissions) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/telamonjs/telamonjs/blob/main/LICENSE)

RBAC **materialized into the JWT**. Permissions are resolved once at login and
carried in the token, so every check is a pure array lookup on the claims:
**no database query per request**. The core is client-safe (fine inside a
React component); `@telamonjs/permissions/nest` adds a `@Permissions(...)`
decorator and a guard that reads the same array off `request.user`. Need
roles scoped to a branch or team, revoked within a minute? See
[scoped role assignments](#scoped-role-assignments-resolved-on-the-server).

Zero runtime dependencies · dual ESM/CJS · `sideEffects: false`.

## Install

<!-- generated:peers -->
```bash
pnpm add @telamonjs/permissions
```

| Peer dependency | Range |
| --- | --- |
| `@nestjs/common` (optional) | `^10.0.0 \|\| ^11.0.0` |
| `@nestjs/core` (optional) | `^10.0.0 \|\| ^11.0.0` |
<!-- /generated:peers -->

The Nest peers are only needed for `@telamonjs/permissions/nest`.

## Client-safe checker, once per app

```ts
import { createPermissionChecker } from '@telamonjs/permissions'

export const { can, canAny, canAll, hasBypassRole } =
  createPermissionChecker({ bypassRoles: ['superadmin'] })

can(user, 'users.write')                 // single permission
canAny(user, ['a.read', 'b.read'])       // OR
canAll(user, ['a.read', 'a.write'])      // AND
```

An empty list (`canAny(user, [])`, `canAll(user, [])`) denies, bypass roles
included: an empty requirement is a bug, not "nothing required".

Role table in code, or a "grants everything" code? Two optional settings:

```ts
createPermissionChecker({
  bypassRoles: [],
  rolePermissions: { teacher: ['classes.read', 'grades.write'] }, // merged with user.permissions
  wildcard: '*', // holding '*' grants every permission (an empty list still denies)
})
```

`rolePermissions` reads every role in `roles[]`, with the singular `role` as the
fallback. `createPermissionsGuard` takes the same two options.

`user` is anything shaped like `PermissionSubject`
(`{ id?, role?, roles?, permissions? }`). A role is either the code itself or an
object with a `code`, so `bypassRoles`, `rolePermissions` and the role helpers
match all of these the same way:

```ts
can({ role: 'ADMIN' }, 'x')                          // plain string
can({ role: { code: 'ADMIN' } }, 'x')                // RoleInfo-like object
can({ roles: ['USER', { code: 'ADMIN' }] }, 'x')     // roles[] may mix both
```

Roles of another shape (`{ id, codigo, nome }`) match nothing until you say
where the code is, with `roleCode`. `createPermissionsGuard` takes it too, and
the role helpers take it as a third argument:

```ts
createPermissionChecker({
  bypassRoles: ['ADMIN'],
  roleCode: (role) => (role as { codigo: string }).codigo,
})
```

`id` is not read: only `null`/`undefined` counts as "no user" (denied). A
`{ role, permissions }` object without an `id` is checked like any other.
`UserWithPermissions` (`{ id, role?, roles?, permissions? }` with `RoleInfo`
objects) is the narrower shape the token carries, and satisfies
`PermissionSubject`. The `AuthUser` from
[`@telamonjs/auth`](https://www.npmjs.com/package/@telamonjs/auth) satisfies it
by design: a duck-typed contract pinned by a test, with no dependency between
the packages.

## NestJS guard and decorator

```ts
import { createPermissionsGuard, Permissions } from '@telamonjs/permissions/nest'

export const PermissionsGuard = createPermissionsGuard() // bypassRoles defaults to ['superadmin']

@Get('admin')
@UseGuards(JwtAuthGuard, PermissionsGuard)   // auth first: it sets request.user
@Permissions('admin.read', 'admin.write')    // string clauses are OR
getAdminData() {}

@Permissions(['admin.read', 'admin.write'])  // an inner array is AND
@RequireAllPermissions('admin.read', 'admin.write') // the same AND, spelled out
```

The arguments of `@Permissions` are OR; the codes inside one array argument are
AND. `@RequirePermission` is an alias with the **same** OR semantics.

### Migrating from a local guard

| Local decorator you had | Meaning | Use |
| --- | --- | --- |
| `@RequirePermission('a', 'b')` that required **all** codes | AND | `@RequireAllPermissions('a', 'b')` (or `@Permissions(['a', 'b'])`) |
| `@RequirePermission('a', 'b')` that required **any** code | OR | `@RequirePermission('a', 'b')` or `@Permissions('a', 'b')` |
| `@RequirePermission('a')` | one code | either: with one code, OR and AND agree |
| `@Roles('ADMIN')` / a role check | role | a permission code, or `bypassRoles: ['ADMIN']` for full access |
| "logged in, no permission" (no decorator behind a JWT guard) | authenticated | `@Authenticated()` |
| no auth at all | public | `@Public()` |

Swapping a local `@RequirePermission` for this package's is the trap: its name
reads as "requires all", but here several arguments mean OR.

The guard delegates to the same checker, so client and server checks can't drift.
A request with no `request.user` gets a 401; a user without the permission gets a
403 with the generic message `Insufficient permissions` (the required codes are
never sent to the client).

`@Permissions()` with no clause, or with an empty `[]` clause, throws when the
decorator is applied, and the guard denies (403) any route whose permission
metadata is an empty list — it is never read as "no decorator".

By default a route without `@Permissions` is open. Opt into deny-by-default with
`failClosed`; then only routes marked `@Public()` or `@Authenticated()` skip the
decorator:

```ts
import { Authenticated, createPermissionsGuard, Public } from '@telamonjs/permissions/nest'

export const PermissionsGuard = createPermissionsGuard({ failClosed: true })

@Public()          // same metadata key as Public() from @telamonjs/auth/nest
@Get('health')
health() {}

@Authenticated()   // any logged-in user, no specific permission
@Get('me')
me() {}
```

`@Authenticated()` passes any `request.user` and answers 401 without one, with
or without `failClosed`. It grants no permission: a `@Permissions` on the route
or on its controller still applies, so `@Authenticated()` and `@Public()` never
open a handler inside a controller that carries `@Permissions` (a handler's own
`@Permissions` does replace the controller's). `request.user.role`/`roles[]` may
be plain strings.

An API-key caller from `@telamonjs/auth` (`createApiKeyGuard`, or
`createJwtAuthGuard({ apiKey })`) has `request.servicePrincipal` and no
`request.user`. The guard lets it through only on a route or controller marked
`@AllowServiceToken()` (auth's decorator; same metadata key, no dependency
between the packages), for `@Permissions` and `@Authenticated()` alike:

- a principal with a `permissions` array (return it from `verify`) is checked
  like a user;
- one without it (`staticApiKey`'s `{ name }`) passes on the marker alone.

Elsewhere it still gets the 401, so a key reaches only the routes that say so.

```ts
@AllowServiceToken()
@UseGuards(IntegrationKeyGuard, PermissionsGuard)
@Permissions('orders.read')
@Get('orders')
list() {}
```

More options:

- `onDenied({ user, required, request })` is called right before every 403
  for missing permissions (log the denial there). The client still gets the
  generic message.
- `createException(status, message, { required, user, request })` builds the
  401/403. Set it while the package is linked (`link:`/`file:`), so the guard
  throws the host's `@nestjs/common` classes instead of its own copy's, which
  the host's filters would turn into a 500. The third argument lets the
  response carry the required permission.
- `messages: { unauthenticated?, forbidden? }` replaces the default texts
  (`User not authenticated`, `Insufficient permissions`); `forbidden` may be a
  function of the route's clauses.
- `unauthenticatedStatus: 403` answers a request without a user with a 403
  instead of the default 401 (`onDenied` is not called for it).

```ts
import { ForbiddenException, UnauthorizedException } from '@nestjs/common'

export const PermissionsGuard = createPermissionsGuard({
  onDenied: ({ user, required }) => logger.warn('permission denied', { userId: user?.id, required }),
  createException: (status, message) =>
    status === 401 ? new UnauthorizedException(message) : new ForbiddenException(message),
  messages: { forbidden: (required) => `Missing permission: ${required.flat().join(', ')}` },
})
```

## Scoped role assignments, resolved on the server

The flat claim can't say "manager **of branch B1**", and it only changes when
the token is refreshed. `createAccessControl` resolves access from the
database instead, through a loader you write, cached per user for `ttlMs`
(default one minute: the longest a revoked assignment keeps granting). The
token path above is untouched.

A user holds a role through an **assignment** (`RoleAssignment`): an optional
target (`scopeLevel` + `scopeId`) and an optional validity window. Each
permission in a role carries a **level** (`RolePermission.level`) from your
ordered list, narrowest first; none means the widest.

```ts
import { createAccessControl, prismaScopeWhere } from '@telamonjs/permissions'

export const access = createAccessControl({
  levels: ['own', 'team', 'branch', 'organization'],
  load: async (userId) =>
    (await prisma.roleAssignment.findMany({
      where: { userId },
      select: {
        scopeLevel: true, scopeId: true, validFrom: true, validUntil: true,
        role: { select: { permissions: { select: { level: true, permission: { select: { code: true } } } } } },
      },
    })).map(({ role, ...a }) => ({
      ...a,
      role: { permissions: role.permissions.map((p) => ({ code: p.permission.code, level: p.level })) },
    })),
  createError: () => new ForbiddenException(), // assert's error; default AccessDeniedError (status 403)
})

const scope = await access.where(user, 'orders.read')
// { kind: 'all' } | { kind: 'none' } | { kind: 'scoped', scopes: [{ level: 'branch', ids: ['B1'] }] }
await prisma.order.findMany({
  where: prismaScopeWhere(scope, { own: 'createdById', team: 'teamId', branch: 'branchId', organization: 'organizationId' }),
})

await access.can(user, 'orders.read')                              // at any scope
await access.assert(user, 'orders.write', { own: order.createdById, branch: order.branchId })
await access.canGrant(actor, role, { level: 'team', id: 'T1', within: { branch: 'B1' } })
access.invalidate(userId)                                          // after changing the user's assignments
```

What a role permission at level `L` reaches, in an assignment targeted at `T`:

- `L` at or above `T`: the target (`{ level: T, ids: [scopeId] }`); an
  assignment never reaches past it. Unscoped and `L` the widest: `all`.
- `L` the narrowest level: the user (`ids: [user.id]`).
- A middle `L` below `T`: the user's own targets at `L` (their assignments there).

`canGrant(granter, role, target?)` is the privilege ceiling: the granter must
hold every permission of the role at a level at least as wide as the one the
assignment gives, and reach the target (its ancestors go in `within`).
Unscoped widest-level grants need a granter who reaches everything.

In Nest, `createPermissionsGuard({ access })` checks `@Permissions` against the
assignments (held at any scope) instead of the token array; services narrow
with `where`/`assert`. Bypass roles and API-key principals still read the
token (`bypassRoles: []` lets only assignments decide). The cache is in
memory per process: `invalidate` reaches one replica, the TTL bounds them all.
In a multi-tenant app, scope every assignment (an organization-wide role is
`scopeLevel: 'organization'`), since an unscoped widest grant is `all`.

## Role helpers

```ts
isAdminRole(role, roles)             // 'admin' | 'superadmin'
isSuperAdminRole(role, roles)        // privilege gates only
hasGlobalDataVisibility(role, roles) // data scoping only: don't mix the two
getPrimaryRole(role, roles)
```

Multi-role first: `roles[]` wins everywhere, and the singular `role` is the fallback.
Each role may be a plain string (`'admin'`) or an object with a `code`; for
another shape, pass the same `roleCode` as the checker's:
`isAdminRole(role, roles, roleCode)`.

## Prisma schema: the RBAC tables

The tables the admin kit generates ship with the package as a fragment. Copy
it into your `schema.prisma` and migrate: it is a template, not a managed
migration.

```bash
cat node_modules/@telamonjs/permissions/src/prisma/schema.prisma
```

| Model | Columns |
| --- | --- |
| `Role` | `id`, `name`, unique `code` (`superadmin`, `admin`, …), `description?`, `system` (built-in, not deletable) |
| `Permission` | `id`, unique `code` (`module.action`), `module`, `action`, `category?`, `description?` |
| `RolePermission` | `roleId` + `permissionId`, unique together; `level?` (scoped roles; null = the widest level) |
| `UserRole` | `userId` + `roleId`, unique together (multi-role) |
| `RoleAssignment` | scoped roles: `userId`, `roleId`, `scopeLevel?` + `scopeId?`, `validFrom?`, `validUntil?` (exclusive), `grantedBy?` |

`RolePermission.level` and `RoleAssignment` are additive: apps on the token
path ignore them.

`action` is a `String` holding the suffix of the code (`read`, `write`,
`execute`, `approve`), not an enum: a new action needs no migration, and the
catalog helper below derives it from the code. Your app owns the `User` model:
add `roles UserRole[]` to it (the fragment's comments show where). Rename the
models freely; the checker only reads the `permissions[]` claim.

## Syncing the permission catalog

Define the catalog in code and reconcile the `Permission` table with it — at
deploy, in a seed or on boot. `diffPermissionCatalog(catalog, rows)` is pure:
it matches by `code` and returns `{ toCreate, toUpdate, toDelete, unchanged }`.
`module`/`action` default to the two halves of `code` (split at the last dot);
only a changed `description` or `category` counts as an update.

```ts
import { diffPermissionCatalog, type PermissionDefinition } from '@telamonjs/permissions'

export const PERMISSIONS: PermissionDefinition[] = [
  { code: 'users.read', category: 'Records', description: 'View users' },
  { code: 'users.write', category: 'Records', description: 'Create, edit and remove users' },
]

export async function syncPermissions(prisma: PrismaClient) {
  const rows = await prisma.permission.findMany()
  const { toCreate, toUpdate, toDelete } = diffPermissionCatalog(PERMISSIONS, rows)

  await prisma.$transaction([
    prisma.permission.createMany({ data: toCreate }),
    ...toUpdate.map(({ id, category, description }) =>
      prisma.permission.update({ where: { id }, data: { category, description } }),
    ),
    // RolePermission rows go with them (onDelete: Cascade)
    prisma.permission.deleteMany({ where: { id: { in: toDelete.map((row) => row.id) } } }),
  ])
}
```

Leave out the `deleteMany` to keep permissions that are no longer in code.
A duplicate code in the catalog, or a code without a dot and no explicit
`module`/`action`, throws.

This package **checks** permissions. *Resolving* them at login (database →
`permissions[]` claim) is your app's job, typically in your NextAuth
`authorize()` or API login, feeding `@telamonjs/auth`'s session claims.

## Entry points

<!-- generated:entries -->
- `@telamonjs/permissions`
- `@telamonjs/permissions/nest`
- `@telamonjs/permissions/prisma/schema.prisma` (file `./src/prisma/schema.prisma`)

Every name each entry point exports, runtime and types: [Public API index](https://github.com/telamonjs/telamonjs/blob/main/docs/exports.md).
<!-- /generated:entries -->

## Full docs

**Full docs →** [the permissions page of the docs site](https://telamonjs.com/docs/packages/permissions)
(MDX sources, readable on GitHub).
