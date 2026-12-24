# CLAUDE.md — {{scope}}/shared

Prisma client + schema, the only thing shared by `apps/web`, `apps/api` and
`apps/jobs`. Compiled with `tsc` to `dist/`, consumed via the `exports` map
in `package.json` — never via a relative `../../packages/shared/src` import.

## Exports

```
./prisma  → dist/lib/prisma.js
./rbac    → dist/rbac.js        # PERMISSIONS catalog, loadAccess, markRoleHoldersStale, canGrant
./password → dist/password.js   # hashPassword, verifyPassword: the one place that knows the algorithm
./domain/* → dist/domain/*.js   # one client-safe file per generated module
```

`src/domain/<module>.ts` is written by `telamonjs generate module`: the
module's enum value lists, its wire type and its limits, with **no imports**,
so client components in `apps/web` can import it
(`import { COMMUNITY_KIND } from '{{scope}}/shared/domain/communities'`)
without pulling Prisma into the browser bundle. `src/domain.test.ts` fails
when a file there imports anything. `src/domain/password-policy.ts` is the
template's: `MIN_PASSWORD_LENGTH`, read by the API's DTOs and the web forms.

`src/rbac.ts` is the RBAC source of the whole repo: the permission catalog
(the seed syncs the `Permission` table with it), `loadAccess()` (roles +
permission codes, read by `apps/web` at sign-in and by `apps/api`'s guard on a
stale token), `markRoleHoldersStale()` and `canGrant()` (the privilege ceiling
every role/permission grant goes through). Add a permission there, enforce it
with `@Permissions()` in `apps/api`, then `pnpm db:seed`.

Add more entries here as real shared logic moves in (e.g. `./lib/*` →
`dist/lib/*.js`) — don't add a barrel `index.ts` re-exporting everything:
some future modules here may import Prisma/`node:fs` and would break any
client bundle that imports the barrel by accident.

## Rules

- **Never import `next` or `next-auth` here.** The NextAuth config
  (`auth.ts`) and anything that reads `next/headers` belongs in
  `apps/web` — `packages/shared` has to stay importable from `apps/api`
  (plain Node/NestJS) and `apps/jobs` (plain Node), neither of which runs
  inside Next's request lifecycle.
- **`declaration: false` in `tsconfig.json` is intentional** — consumers
  resolve against `dist/*.js` via the `exports` map, not `.d.ts` project
  references, so emitting declarations here is dead weight.
- `prisma/` holds the schema, migrations and seed — `apps/web` and
  `apps/api` never have their own `prisma/` directory or `schema.prisma`.

## Commands

```bash
pnpm --filter {{scope}}/shared build         # tsc -> dist
pnpm db:migrate --name add-orders            # from the root: client + versioned migration, commit it (db:push: throwaway prototypes only)
pnpm --filter {{scope}}/shared prisma:migrate:deploy   # applies the committed migrations (CI, production)
pnpm --filter {{scope}}/shared prisma:seed   # admin@example.com / 12345 on an empty database
```
