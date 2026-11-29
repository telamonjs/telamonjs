---
'@telamonjs/data': minor
---

`PrismaExceptionFilter` maps `P2023` (inconsistent column data, typically a malformed id or uuid in a `where`) to 400 with the English default "Invalid identifier or value", overridable through `messages.P2023`. It was a 500 before.

`createAuditInterceptor` takes `anonymous: true` to audit requests nobody signed (`@Public()` forgot-password, accepting an invite), with no `userId`. `AuditEntry` and `AuditInterceptorOptions` gain a type parameter: `AuditEntry<true>` types `userId` as `string | undefined`, while plain `AuditEntry` keeps it required, so existing typed `write`s compile unchanged.

`createAuditInterceptor` takes `auditErrors: true` to record mutations whose handler threw, with the error's status (`HttpException.getStatus()`, else 500) and no response body. It combines with `anonymous`. The status is read before exception filters run, as the docs now explain.

New `resolveOrderBy(params, { sortableFields, defaultSortBy?, defaultOrder })` in `/prisma`: `resolveSort` + `buildPrismaOrderBy(Multi)` in one call, returning a Prisma `orderBy` or `undefined`. The fallback direction always comes from the caller (`defaultOrder` is required), and the return type is a generic `TOrderBy`, inferred from `findMany({ orderBy })`. New `PaginationInput` type (root): `PaginationParams` with optional `page`/`pageSize`, now taken by `PaginatedService.list`; `beforeQuery` receives the sanitized page.

Real CommonJS output: each entry (`.`, `./prisma`, `./nest`) now ships `.cjs` with `.d.cts` next to the ESM `.js`/`.d.ts`, and `exports.require` points to it (built with tsup, like `@telamonjs/auth`). A CommonJS Nest app no longer depends on Node's `require(esm)`, and Jest with ts-jest no longer fails with "Unexpected token 'export'", so the `transformIgnorePatterns` workaround can go.

New `paginationArgs({ page, pageSize })` in the root entry: Prisma's `{ skip, take }` from the output of `sanitizePaginationParams`. Pure arithmetic, no second clamp, so a custom `maxPageSize` survives; it returns only `skip` and `take`, so it spreads into `findMany`.

`buildPrismaOrderBy` and `buildPrismaOrderByMulti` no longer throw a TypeError on a missing sort (an optional DTO `sortBy` without a default). A missing or empty `sortBy` gives `undefined` (no ordering), and a missing Multi list gives `[]`. A new last argument, `PrismaOrderByDefaults` (`{ defaultSortBy?, defaultOrder? }`), sets the fallback field and direction; the default direction stays `'desc'`. A string `sortBy` keeps the `PrismaOrderBy` return type.
