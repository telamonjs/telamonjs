---
'@telamonjs/permissions': minor
---

Scoped role assignments, resolved on the server:

- `createAccessControl({ levels, load, ttlMs?, createError? })`: a user holds roles through assignments (an optional scope target and validity window), each role permission carries a level from the app's ordered list. It answers `can(user, permission, target?)`, `assert(...)` (throws `AccessDeniedError`, status 403, or `createError`), `where(user, permission)` (a scope descriptor: `all`, `none` or one id list per level) and `canGrant(granter, role, target?)` (nobody grants wider than they hold). The app's loader is cached per user for `ttlMs` (default 60 s), so a revocation applies within it; `invalidate(userId?)` applies it at once.
- `prismaScopeWhere(filter, columns)` turns the descriptor into a Prisma `where`.
- `createPermissionsGuard({ access })` checks `@Permissions` against the assignments instead of the token's `permissions[]`. Without the option the guard is unchanged.
- The Prisma fragment gains a nullable `RolePermission.level` and a `RoleAssignment` table, both additive.
