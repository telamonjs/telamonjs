# Changelog

## 1.10.0

### Minor Changes

- 931a33d: Audit diffs report what changed, field by field:

  - `computeDiff` (and `diff: true` of `createAuditInterceptor`) no longer reports a secret field that a form sent back as the mask (`'[REDACTED]'`), at any depth (`redactKeys` when you redact with your own list; the interceptor uses its `redact`), nor a nested object whose keys only came in another order.
  - `diff: 'deep'` in `createAuditInterceptor`, and `{ deep: true }` in `computeDiff` and `computeChanges`, report nested objects per changed key, by dotted path: `{ 'address.city': { old, new } }`. `redactPayload` masks a path when one of its keys is secret, also with `match: 'exact'`. The default shape does not change.
  - `AuditChangesViewer` keeps the before/after table when the server masked one of the changed fields (before, a single masked field turned the whole diff into a key/value list), and shows the server's mask as hidden.

- 2036c09: `createAuditRecorder`: `record()` takes `dedupKey`, one more part of the dedup key per call. Revealing two fields of the same customer within the window is then two records. It is not on the record; `dedup.recent` gets it in its key when the call gave one.
- 84c5dea: `createAuditRecorder`: `record()` takes `ipAddress` and `userAgent`, and the record handed to `write` carries both. The recorder reads no request, so pass them from yours; an empty value is left out.
- 1f37304: `createAuditRecorder`: `system: true` accepts an actor that is not a user, `{ id: null, label: 'job:sync-prices' }`, for a job or a webhook. The record has `userId: null` and the label in `actorLabel`; dedup tells such actors apart by the label. The table needs a nullable `userId` and a column for the label.

  Without the option nothing changes: `AuditRecord['userId']` stays `string` and such an actor does not compile. With it, `write` gets `AuditRecord<Subject, true>`, where `userId` is `string | null`.

- 8839f8b: `createAuditRecorder`: `record(input, { tx })` hands the app's transaction to `write(record, { tx })`, so the record commits or rolls back with the work it audits. Name the client's type as the second type parameter (`createAuditRecorder<'customerId', Prisma.TransactionClient>`) or in `write`; a recorder that names none refuses `tx` at compile time.

  The in-memory dedup window now opens when `write` resolves, not before: a read during a write that fails is no longer swallowed. Two equal reads at the same moment are both written. A rollback after `write` resolved is not seen by the recorder; `dedup.recent` covers that case.

## 1.9.0

### Minor Changes

- c07efe0: Audit for multi-tenant apps. `createAuditRecorder` (root entry) records what the interceptor cannot see: reads of sensitive data and domain actions. `record({ actor, action, entityType, entityId, metadata, subjects })` writes one redacted record through your `write`, fills `tenantId` from an optional `tenant` resolver, links the record to typed domain subjects, and with `dedup` writes the same actor's read of the same record once per window (in memory, or looked up in your store with `dedup.recent`). It rejects when the write fails, so a reveal is never handed out unaudited. `createAuditInterceptor` takes a `tenant` resolver too: its result is the entry's `tenantId`, and a resolver that throws never loses the entry. Without the new options nothing changes.

## 1.8.1

### Patch Changes

- 6149b0f: `PrismaExceptionFilter` names the `field` of a `P2002`/`P2003` raised through a driver adapter such as `@prisma/adapter-pg`, which reports the constraint in `meta.driverAdapterError` instead of `meta.target`. A default unique index name (`tags_organizationId_name_key`) is split into its columns.

## 1.8.0

### Minor Changes

- c28faa0: `createAuditInterceptor` takes `before` (runs ahead of the handler with the context and the `inject` tokens; its result, redacted, is the entry's new `before` field, and a failure goes to `onError` without blocking the request), `diff` (with `before`, `changes` becomes `computeDiff(before, body)`), and `ip` (resolves `ipAddress` instead of `request.ip`, e.g. from `cf-connecting-ip`).

## 1.7.0

### Minor Changes

- 933bd64: `sanitizePaginationParams` accepts raw query-string values (`page: '3'`, as Nest's `@Query()` delivers them) and treats `''`, `'0'`, `0` and `null` as "not given" (page 1, the default page size) — so `sanitizePaginationParams(query)` works on a DTO without converting first. A `pageSize` of `0` used to become `1`.

## 1.6.0

### Minor Changes

- 767d073: `PrismaExceptionFilter({ rules })` overrides the status as well as the text per Prisma code,
  `validation` or `default` (`{ P2025: { status: 410 } }`), and maps codes the filter leaves out
  instead of answering them with the logged 500. `messages` keeps working as the text-only shorthand;
  `rules[key].message` wins over it. The body's `error` now follows any status (`410` → `'Gone'`).
  New type `PrismaErrorRule`.

  `PrismaExceptionFilter({ logger })`: any object with `error(message, ...meta)` (an `ILogger` from
  `@telamonjs/logger`, winston) logs the unmapped errors instead of Nest's `Logger`, as
  `error(message, { error })`. Structural, no import needed.

  `computeDiff(before, after, { strict: true })`: a value of another type is a change (`'1'` vs `1`,
  `1n` vs `1`); the default still compares numeric strings as numbers. New `computeChanges(before,
after, options?)` returns the same diff as `{ before: {...changed}, after: {...changed} }` for audit
  rows with before/after columns.

  `redactPayload(value, { keys?, match?: 'contains' | 'exact' })`: `match: 'exact'` masks only whole
  key names (case-insensitive, ignoring `-`/`_`) instead of any key containing a fragment. The array
  form keeps working. New type `RedactPayloadOptions`. (It was already deep, through nested objects and
  arrays; the docs now say so.)

## 1.5.0

### Minor Changes

- 9c326ae: `PrismaExceptionFilter` maps `P2023` (inconsistent column data, typically a malformed id or uuid in a `where`) to 400 with the English default "Invalid identifier or value", overridable through `messages.P2023`. It was a 500 before.

  `createAuditInterceptor` takes `anonymous: true` to audit requests nobody signed (`@Public()` forgot-password, accepting an invite), with no `userId`. `AuditEntry` and `AuditInterceptorOptions` gain a type parameter: `AuditEntry<true>` types `userId` as `string | undefined`, while plain `AuditEntry` keeps it required, so existing typed `write`s compile unchanged.

  `createAuditInterceptor` takes `auditErrors: true` to record mutations whose handler threw, with the error's status (`HttpException.getStatus()`, else 500) and no response body. It combines with `anonymous`. The status is read before exception filters run, as the docs now explain.

  New `resolveOrderBy(params, { sortableFields, defaultSortBy?, defaultOrder })` in `/prisma`: `resolveSort` + `buildPrismaOrderBy(Multi)` in one call, returning a Prisma `orderBy` or `undefined`. The fallback direction always comes from the caller (`defaultOrder` is required), and the return type is a generic `TOrderBy`, inferred from `findMany({ orderBy })`. New `PaginationInput` type (root): `PaginationParams` with optional `page`/`pageSize`, now taken by `PaginatedService.list`; `beforeQuery` receives the sanitized page.

  Real CommonJS output: each entry (`.`, `./prisma`, `./nest`) now ships `.cjs` with `.d.cts` next to the ESM `.js`/`.d.ts`, and `exports.require` points to it (built with tsup, like `@telamonjs/auth`). A CommonJS Nest app no longer depends on Node's `require(esm)`, and Jest with ts-jest no longer fails with "Unexpected token 'export'", so the `transformIgnorePatterns` workaround can go.

  New `paginationArgs({ page, pageSize })` in the root entry: Prisma's `{ skip, take }` from the output of `sanitizePaginationParams`. Pure arithmetic, no second clamp, so a custom `maxPageSize` survives; it returns only `skip` and `take`, so it spreads into `findMany`.

  `buildPrismaOrderBy` and `buildPrismaOrderByMulti` no longer throw a TypeError on a missing sort (an optional DTO `sortBy` without a default). A missing or empty `sortBy` gives `undefined` (no ordering), and a missing Multi list gives `[]`. A new last argument, `PrismaOrderByDefaults` (`{ defaultSortBy?, defaultOrder? }`), sets the fallback field and direction; the default direction stays `'desc'`. A string `sortBy` keeps the `PrismaOrderBy` return type.

## 1.4.1

### Patch Changes

- 7289ce5: - Paginated services honor only filter keys declared as own properties of `filters`.
  - `createCachedPaginatedService` keys its cache by the service config and the current user's visibility clause, and runs `visibility` once per call. The clause must be deterministic for a given user. A cached service with `beforeQuery`, `afterQuery`, `customFilterOptions` or a filter `transform` is now returned uncached, with a warning. Existing cache entries are not reused after upgrading.
  - `createAuditInterceptor` records writes authenticated by an API key (`request.servicePrincipal`) as `service:<id or name>`, and takes the default `entityType` from the matched route (`/v1/orders/:id` → `orders`) instead of the raw URL.

## 1.4.0

### Minor Changes

- cc69ee7: The ORM-agnostic types `AuthUser`, `FilterFieldConfig`, `FilterFieldType`, `FilterValue`,
  `FilterOption` and `FilterLabels` are now exported from `@telamonjs/data` too (`/prisma` keeps
  re-exporting them). `AuthUser.role` accepts a bare code or an object carrying one
  (`string | { code: string }`), so the `RoleInfo` of `@telamonjs/auth` fits without a cast, and
  `PaginatedService.list` is typed as `Promise<PaginatedResponse<T>>` (same shape as before).

### Patch Changes

- 6125657: A `'boolean'` filter whose `transform` returns a where fragment (a relation filter such as
  `{ some: {} }`) now applies that fragment. It used to be coerced to `false`, so the filter
  produced `{ hasOrders: false }` instead of `{ hasOrders: { some: {} } }`. `transform` is typed to
  allow that return (`FilterValue | Record<string, unknown>`).

## 1.3.1

### Patch Changes

- 37733ee: Fix: `HealthModule` crashed a Nest 10 app at boot when it used `@nestjs/swagger` 7 ("Cannot read properties of undefined (reading '0')"): the published controller carried no route param types, which Swagger reads. They are now declared explicitly, regardless of how the package or the app is compiled.

## 1.3.0

### Minor Changes

- d33c1fc: `HealthModule.forRoot({ downStatus })`: the status code when a check is down (default 503). `downStatus: 200` keeps 200 for Docker/CI health checks that read only the body.

## 1.2.0

### Minor Changes

- 91e6434: Audit trail: `createAuditInterceptor()` and `@SkipAudit()` in `@telamonjs/data/nest` hand every successful, authenticated mutation to your `write` as an `AuditEntry` (user, impersonator, action, entity, redacted body, IP, user agent, method, path, status), without blocking the response or failing it when the write fails. The root entry gains the pure helpers `computeDiff`, `redactPayload` and `DEFAULT_REDACT_KEYS`. `rxjs` joins `@nestjs/common` as an optional peer of the `./nest` entry.

## 1.1.0

### Minor Changes

- 5fd314b: New `@telamonjs/data/nest` entry (needs `@nestjs/common` 10 or 11, an optional peer; never imports `@prisma/client`). `PrismaExceptionFilter` answers Prisma errors with HTTP statuses (P2002 → 409 with `field`, P2003 → 400, P2025 → 404, P2011/P2012/P2014 and validation errors → 400, P1000–P1003 → 503, other codes → 500 logged), matching them by shape so only Prisma errors reach it; English messages, overridable per code with `messages`. `HealthModule.forRoot({ checks, inject?, imports?, path?, decorators? })` serves `GET /health` with `{ status, timestamp, uptime, <check>: 'connected' | 'disconnected' }` and answers 503 when a check is down. The monorepo template's API now uses both instead of its own filter and health controller, and requires Node 22.12+.

## 1.0.1

### Patch Changes

- 5d52681: `createCachedPaginatedService` no longer shares cached pages or filter options between users when the service has a `visibility` rule: the cache key now includes the signed-in user's id, and nothing is cached when nobody is signed in. Services without `visibility` keep their existing keys.

  `sanitizePaginationParams` now treats a non-numeric or non-finite `page`/`pageSize` (such as `?page=abc`) as page 1 and the default page size, instead of sending `NaN` to the query.

  `buildIncludeClause` returns a new object instead of adding `_count` to the `include` you passed in.

  Filter options now count distinct values with a Prisma `groupBy` instead of loading every row of the table; the returned options are unchanged.

## 1.0.0

### Major Changes

- First release: the server half of a TelamonJS list, moved out of `@telamonjs/ui/server` so a
  backend uses it without installing React.
  - `@telamonjs/data`: the `ListPage` wire contract (`PaginationParams`, `PaginatedResponse`,
    `SortField`, `createPaginatedResponse`), `sanitizePaginationParams`, and `resolveSort` /
    `resolveSortPath`, which read both sort wire formats (`customer.name` and the TanStack id
    `customer_name`) and validate them against `sortableFields`.
  - `@telamonjs/data/prisma`: `buildPrismaOrderBy` / `buildPrismaOrderByMulti` (relation counts
    with `_count.x`), `buildSearchConditions` / `buildFilterConditions` / `buildWhereClause`
    (search, filters, `baseWhere` and visibility combined with `AND`), and
    `createPaginationContext`.
  - Zero dependencies and no React, Next or Prisma import. The boolean filter labels are injected
    (`filterLabels`, English by default), and configuration warnings go to `onWarning`.
