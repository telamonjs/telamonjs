<a href="https://github.com/telamonjs/telamonjs"><img alt="TelamonJS" src="https://cdn.jsdelivr.net/gh/telamonjs/telamonjs@main/.github/assets/logo-mark.svg" height="40"></a>

# @telamonjs/data

[![npm](https://img.shields.io/npm/v/@telamonjs/data.svg)](https://www.npmjs.com/package/@telamonjs/data) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/telamonjs/telamonjs/blob/main/LICENSE)

The server half of a TelamonJS list. A `ListPage` sends page, page size, search, sort and filters.
This package reads them on the endpoint and turns them into a query, with no dependencies and
without React, Next or Prisma. A NestJS API also gets the Prisma exception filter, health
endpoint and audit interceptor every API repeats.

Zero runtime dependencies · dual ESM/CJS (each entry ships `.js` and `.cjs`, with `.d.ts` and
`.d.cts`, so a CommonJS Nest build or ts-jest loads it without transforming `node_modules`) ·
`sideEffects: false`.

```bash
pnpm add @telamonjs/data
```

| Entry | What it has | Needs an ORM? |
| --- | --- | --- |
| `@telamonjs/data` | The wire contract (`PaginationParams`, `PaginationInput`, `PaginatedResponse`, `SortField`, `createPaginatedResponse`), `sanitizePaginationParams`, `paginationArgs`, `resolveSort`, `resolveSortPath`; the audit helpers `computeDiff`, `computeChanges`, `redactPayload`, `DEFAULT_REDACT_KEYS`, `createAuditRecorder` | No |
| `@telamonjs/data/prisma` | `buildPrismaOrderBy(Multi)`, `resolveOrderBy`, `buildSearchConditions`, `buildFilterConditions`, `buildWhereClause`, `createPaginationContext` | Builds Prisma's object shape; never imports `@prisma/client` |
| `@telamonjs/data/nest` | `PrismaExceptionFilter`, `HealthModule`, `createAuditInterceptor`, `SkipAudit`, `isPrismaKnownRequestError`, `isPrismaValidationError` | Needs `@nestjs/common` and `rxjs` (optional peers); never imports `@prisma/client` |

## Sorting what a list sends

A `ListPage` sends the sort field in one of two forms: the column's data path (`customer.name`,
with `list.sortParam: 'path'`) or the TanStack column id (`customer_name`, the default). Both
resolve to the same path:

```ts
import { resolveSortPath } from '@telamonjs/data'
import { buildPrismaOrderBy } from '@telamonjs/data/prisma'

resolveSortPath('customer_name')                          // 'customer.name'
buildPrismaOrderBy('customer_name', 'asc')                // { customer: { name: 'asc' } }
buildPrismaOrderBy('_count.items', 'desc')                // { items: { _count: 'desc' } }
buildPrismaOrderBy('created_at', 'asc', ['created_at'])   // { created_at: 'asc' }
```

A missing direction is `'desc'`. A missing or empty `sortBy` (an optional DTO field without a
default) gives `undefined`, no ordering, which Prisma's `orderBy` accepts. The fourth argument
changes both fallbacks:

```ts
buildPrismaOrderBy(undefined)                                    // undefined
buildPrismaOrderBy('name')                                       // { name: 'desc' }
buildPrismaOrderBy(query.sortBy, query.sortOrder, sortableFields, {
  defaultSortBy: 'name', // when sortBy is missing or empty
  defaultOrder: 'asc',   // when sortOrder is missing
})
```

`buildPrismaOrderByMulti(sorting, sortableFields, defaults)` takes the same `defaults`: a missing
list is `[]`, an empty one is `[defaultSortBy]` when given, an entry without `order` takes
`defaultOrder`, and one without `field` is dropped.

Pass the endpoint's `sortableFields`. A listed snake_case field (`created_at`) then stays a
scalar, and anything not listed is rejected:

```ts
import { resolveSort } from '@telamonjs/data'

const sort = resolveSort(query.sortBy ?? 'name', query.sortOrder, {
  defaultOrderBy: 'name',
  defaultOrderDirection: 'asc',
  sortableFields: ['name', 'customer.name', 'created_at'],
})
```

Without an ORM, `resolveSort` and `resolveSortPath` are all you need to build your own
`ORDER BY`.

`resolveOrderBy` does the whitelist and the conversion in one call, for an endpoint that builds
its own `findMany`:

```ts
import { resolveOrderBy } from '@telamonjs/data/prisma'

const users = await prisma.user.findMany({
  where,
  orderBy: resolveOrderBy(query, {
    sortableFields: ['name', 'createdAt', 'customer.name'],
    defaultSortBy: 'createdAt', // optional; without it, nothing valid means no ordering
    defaultOrder: 'desc',       // required
  }),
})
```

It reads `query.sortBy` (a field or `SortField[]`) and `query.sortOrder`. A field outside
`sortableFields` falls back to `defaultSortBy` in `defaultOrder`; a missing or invalid direction
is `defaultOrder`. `defaultOrder` is required on purpose: a helper default that differs from the
service's flips the list. It returns `undefined` when nothing valid was sent and there is no
`defaultSortBy`. The return type is a generic, `TOrderBy`, inferred from `orderBy` as above, or
given as `resolveOrderBy<Prisma.UserOrderByWithRelationInput>(…)`.

## Paging by hand

`sanitizePaginationParams` clamps what the client sent (`page` ≥ 1, `1 ≤ pageSize ≤ maxPageSize`,
non-numeric values fall back to the defaults). `paginationArgs` turns that result into Prisma's
`{ skip, take }`. It is pure arithmetic and does not clamp again, so a custom `maxPageSize`
survives; pass it sanitized values only. It returns just `skip` and `take`, so it spreads into
`findMany`:

```ts
import { createPaginatedResponse, paginationArgs, sanitizePaginationParams } from '@telamonjs/data'

const page = sanitizePaginationParams({ page: query.page, pageSize: query.pageSize })
const [rows, total] = await Promise.all([
  prisma.user.findMany({ where, ...paginationArgs(page) }), // { skip, take }
  prisma.user.count({ where }),
])
return createPaginatedResponse(rows, total, page.page, page.pageSize)
```

Server helpers take `PaginationInput`: `PaginationParams` with `page` and `pageSize` optional, so
a query DTO fits without `Partial<>`. A service's `list(params)` sanitizes and fills them, and
`beforeQuery` receives the sanitized values.

## Scope-safe `where`

`buildWhereClause` combines search and filters with the endpoint's `baseWhere` (for example
`{ deletedAt: null }`) and the user's visibility rule using `AND`. None of them can overwrite
another, even when they share a key:

```ts
import { buildSearchConditions, buildWhereClause } from '@telamonjs/data/prisma'

const where = buildWhereClause(
  buildSearchConditions(query.search, ['name', 'customer.name']),
  [],
  { deletedAt: null },
  { OR: [{ ownerId: user.id }, { public: true }] }
)
```

## Paginated services

`createPaginationContext` builds a `list` (and `getFilterOptions`) per model from a declarative
config: search fields, typed filters, `sortableFields`, visibility, counts and hooks.

```ts
import { createPaginationContext } from '@telamonjs/data/prisma'

export const { createPaginatedService } = createPaginationContext({
  prisma,
  auth,                                   // () => Promise<{ user } | null>
  filterLabels: () => ({ yes: 'Sim', no: 'Não', active: 'Ativo', inactive: 'Inativo' }),
})

export const customers = createPaginatedService({
  model: 'customer',
  searchFields: ['name', 'email'],
  filters: { active: 'boolean', state: 'string' },
  sortableFields: ['name', 'created_at', '_count.orders'],
})
```

`createCachedPaginatedService` takes the same config and caches through `cache.cacheEntity` of
the context. Entries are keyed by the service config and, with `visibility`, by the user and the
clause the rule returns for them, so that clause must be deterministic for a given user:
`{ publishedAt: { lte: new Date() } }` changes on every call, so nothing is reused and each call
stores one more entry. A service with `beforeQuery`, `afterQuery`, `customFilterOptions` or a
filter `transform` is returned uncached, with an `onWarning` message.

`@telamonjs/ui/server` re-exports these helpers for Next.js server code. A NestJS or plain Node
API installs only this package.

The ORM-agnostic types (`AuthUser`, `FilterFieldConfig`, `FilterFieldType`, `FilterValue`,
`FilterOption`, `FilterLabels`) are exported from `@telamonjs/data` itself, and re-exported from
`/prisma`. `AuthUser.role` takes a bare code or an object carrying one, so the `RoleInfo` of
`@telamonjs/auth` fits as is.

## NestJS (`@telamonjs/data/nest`)

Needs `@nestjs/common` 10 or 11 and `rxjs` 7, optional peers that only this entry imports
(every Nest app already has both).

### Prisma errors as HTTP statuses

`PrismaExceptionFilter` answers Prisma errors with a status instead of a 500. It matches
Prisma's known-request and validation errors by shape (`code` + `name`/`clientVersion`), so it
works with any `@prisma/client` copy, and it never claims other errors: your own filters and
Nest's default handling still get them.

```ts
import { PrismaExceptionFilter } from '@telamonjs/data/nest'

app.useGlobalFilters(new PrismaExceptionFilter())
```

| Prisma | HTTP |
| --- | --- |
| `P2002` unique | 409, `field` = first `target` field (through a driver adapter such as `@prisma/adapter-pg`, from the constraint it reports) |
| `P2003` foreign key | 400, `field` = constraint (or the driver adapter's column) |
| `P2025` not found | 404 |
| `P2011`, `P2012`, `P2014`, `PrismaClientValidationError` | 400 |
| `P2023` inconsistent column data (a malformed id or uuid in a `where`) | 400 |
| `P1000`–`P1003` connection | 503 |
| any other code | 500, logged with Nest's `Logger` (or the `logger` option) |

The body is `{ statusCode, message, error, field?, timestamp, path }`, written with Express's
`res.status().json()`. Outside HTTP (RPC, WebSocket, GraphQL) the error is rethrown. Messages are
English; replace them (in your app's language, say) per code, `validation` or `default`, with a
string or a function of the reported fields:

```ts
new PrismaExceptionFilter({
  messages: {
    P2025: 'Nothing here',
    P2002: (fields) => `${fields.join(', ')} is already taken`,
  },
})
```

`rules` overrides the status too, keyed the same way. A field left out keeps its default,
`rules[key].message` wins over `messages[key]`, `error` follows the status, and a code the table
leaves out gets the rule instead of the logged 500:

```ts
new PrismaExceptionFilter({
  rules: {
    P2025: { status: 410, message: 'This record was deleted' },
    P2034: { status: 409, message: 'Write conflict, try again' }, // unmapped by default
  },
})
```

`logger` takes any object with `error(message, ...meta)` (an `ILogger` from
`@telamonjs/logger`, winston) in place of Nest's `Logger` for unmapped codes; it receives
`(message, { error })` with the Prisma error.

To change one case by request (say, `P2003` on a `DELETE` as 409), subclass it, handle that case in `catch`
and call `super.catch(exception, host)` for the rest.

### Health endpoint

`HealthModule.forRoot()` serves `GET /health`. It runs the checks in parallel and answers 200, or
503 with `status: 'error'` when any check is down, so Docker and load balancers can read the
status code (`downStatus: 200` keeps 200 for setups that read only the body):

```ts
import { Public } from '@telamonjs/auth/nest'
import { HealthModule } from '@telamonjs/data/nest'

HealthModule.forRoot({
  decorators: [Public()],             // class decorators for the controller
  inject: [PrismaService, REDIS],
  checks: (prisma: PrismaService, redis: Redis) => ({
    database: () => prisma.$queryRaw`SELECT 1`,
    redis: () => redis.ping(),
  }),
})
// GET /health → { status: 'ok', timestamp, uptime, database: 'connected', redis: 'connected' }
```

A check is down when it throws, rejects or resolves `false`. `path` changes the route (default
`'health'`); `imports` brings in the modules of the `inject` tokens when they are not global.

### Audit trail

`createAuditInterceptor()` returns an interceptor class that turns every successful,
authenticated `POST`/`PUT`/`PATCH`/`DELETE` into an `AuditEntry` and hands it to your `write`.
The package owns no table: you persist the entry wherever you keep audit rows.

```ts
import { APP_INTERCEPTOR } from '@nestjs/core'
import { createAuditInterceptor } from '@telamonjs/data/nest'

export const AuditInterceptor = createAuditInterceptor({
  inject: [PrismaService],
  write: (entry, _context, prisma: PrismaService) => prisma.auditLog.create({ data: entry }),
})

// app.module.ts
providers: [{ provide: APP_INTERCEPTOR, useClass: AuditInterceptor }]
```

A Prisma model that takes the entry as it is:

```prisma
model AuditLog {
  id             String   @id @default(cuid())
  userId         String
  impersonatedBy String?
  action         String   // CREATE | UPDATE | DELETE
  entityType     String
  entityId       String?
  changes        Json?
  ipAddress      String?
  userAgent      String?
  method         String
  path           String
  statusCode     Int
  createdAt      DateTime @default(now())

  @@index([entityType, entityId])
  @@index([userId, createdAt])
}
```

| Entry field | Comes from |
| --- | --- |
| `userId`, `impersonatedBy` | `request.user.id` and `request.user.originalUser.id`, the `@telamonjs/auth` user; without one, an API-key caller's `request.servicePrincipal` as `service:<id or name>` (`user` option to read another shape) |
| `action` | `POST` → `CREATE`, `PUT`/`PATCH` → `UPDATE`, `DELETE` → `DELETE`; any other audited method as is |
| `entityType`, `entityId` | The first static segment of the matched route that is not `api` or a version (`/v1/orders/:id` → `orders`, however the client spelled the URL), and the `:id` param as sent or the response body's `id`; a numeric pipe's `42` for `/v1/orders/042` is used only when the handler returns the record, so numeric-id mutations should return it (`resolveEntity` option to change both) |
| `changes` | The request body through `redactPayload`; absent when the body is empty. With `diff`, the changed fields against `before` |
| `before` | What the `before` option resolved, through `redactPayload`; absent without it |
| `ipAddress`, `userAgent` | `request.ip` (set Express's `trust proxy` behind a proxy; `ip` option to read another source) and the `User-Agent` header |
| `method`, `path`, `statusCode` | The request, without the query string or an absolute-form `scheme://host`, and the status Nest answered with |
| `tenantId` | What the `tenant` option resolved; absent without it |

Nothing is written when the handler throws (unless `auditErrors`), when there is neither a user
nor an API-key principal (logins, public sign-ups; unless `anonymous`) or outside HTTP. The response does not wait for `write` (`await: true` makes it wait), and a
`write` (or `before`) that throws or rejects goes to `onError` (default: Nest's `Logger`) and never fails the
request.

```ts
createAuditInterceptor({
  write,
  methods: ['POST', 'PUT', 'PATCH', 'DELETE'],     // the default
  ignore: (ctx) => ctx.switchToHttp().getRequest().path.startsWith('/v1/webhooks'),
  redact: ['ssn'],                                 // added to DEFAULT_REDACT_KEYS
  resolveEntity: (ctx, body) => ({ type: ctx.getClass().name, id: (body as { id?: string })?.id }),
  onError: (error, entry) => logger.warn({ error, entry }, 'audit write failed'),
})
```

`@SkipAudit()` on a handler or a controller skips it, the same as `ignore`.

`anonymous: true` audits requests nobody signed too (`@Public()` forgot-password, accepting an
invite). Their entry has no `userId`, so the column must be nullable (`userId String?`), and
`write` is typed with `AuditEntry<true>`, where `userId` is `string | undefined`. Plain
`AuditEntry` keeps `userId: string`, so a `write` typed against it still compiles without the
option and fails to compile with it:

```ts
createAuditInterceptor({
  anonymous: true,
  write: (entry) => prisma.auditLog.create({ data: entry }), // entry: AuditEntry<true>
})
```

`auditErrors: true` also records mutations whose handler threw, so the trail keeps failed
attempts. There is no response body, so `entityId` comes from the `:id` param only
(`resolveEntity` gets `undefined`), and `statusCode` is the error's: an `HttpException`'s
`getStatus()`, anything else 500. The client still gets the error unchanged. It combines with
`anonymous`: a failed anonymous attempt (a wrong reset token) is recorded without a `userId`.

`before` runs ahead of the handler, on audited requests only, and resolves the record as it was
(an `UPDATE`'s or `DELETE`'s old row). It gets the context and the `inject` tokens, like `write`;
its result, redacted, is the entry's `before`. With `diff: true`, `changes` becomes
`computeDiff(before, body)` instead of the body: only the fields that changed, as
`{ field: { old, new } }` (the body stays when `before` resolved nothing or the body is empty, as
on a `DELETE`). A changed secret is `'[REDACTED]'` instead of its `{ old, new }`. Resolve the raw
record in `before`: values are compared first and masked after, so an unchanged secret is not
reported, nor is the mask itself (`'[REDACTED]'`) sent back by a form. A mask of your own format
(`***.123`) is an ordinary value here: leave such a field out of the body when it was not edited.
`diff: 'deep'` reports nested objects per changed key, by dotted path (`{ 'address.city': { old, new } }`),
which [`AuditChangesViewer`](https://telamonjs.com/docs/components/audit-changes-viewer) shows one per row. A `before` that throws or rejects never blocks the request: the error goes to
`onError` with the entry, which is still written, without `before`.

```ts
createAuditInterceptor({
  inject: [PrismaService],
  before: (context, prisma: PrismaService) => {
    const { params } = context.switchToHttp().getRequest()
    return params.id ? prisma.order.findUnique({ where: { id: params.id } }) : null
  },
  diff: true,
  // `before` is on the entry: drop it, or map it to a column, when the table has none
  write: ({ before, ...entry }, _context, prisma: PrismaService) => prisma.auditLog.create({ data: entry }),
})
```

`ip: (request) => string | undefined` replaces `request.ip` as the source of `ipAddress`, e.g.
`(req) => req.headers['cf-connecting-ip']` behind Cloudflare.

`tenant` gives a multi-tenant table its tenant column: the app's tenant resolver, called once the
handler answered (in the request's context) with the context and the `inject` tokens. Its result
is the entry's `tenantId`; `null` or `undefined` leaves it out. A resolver that throws never loses
the entry: the error goes to `onError` and the entry is written without `tenantId`.

```ts
createAuditInterceptor({
  inject: [PrismaService],
  tenant: () => requireTenant(),   // your resolver, e.g. AsyncLocalStorage-backed
  write: (entry, _context, prisma: PrismaService) => prisma.auditLog.create({ data: entry }),
})
```

An API-key caller is audited as `service:<id or name>`. When `userId` is a foreign key to your
users table, that id does not fit it. Either read only the session user and set `anonymous: true`,
so a key's entry has no `userId` (`user: (req) => ({ id: req.user?.id, impersonatedBy: req.user?.originalUser?.id })`),
or keep the default and remap the entry in `write` (e.g. move a `service:` id to its own column).

> Interceptors run inside exception filters: the interceptor sees the error the handler threw,
> before any filter turns it into a response. An error a filter maps, such as a Prisma `P2025`
> that `PrismaExceptionFilter` answers with 404, is recorded as 500. Throw an `HttpException`
> (or map the error in the service) when the recorded status must match the response.

### Audit helpers (`@telamonjs/data`)

The root entry has the pure helpers the interceptor and hand-written audit calls share.
`redactPayload(value, keys = DEFAULT_REDACT_KEYS)` (or `redactPayload(value, { keys, match })`) returns a deep copy with the value of every
secret key replaced by `'[REDACTED]'`. A key is secret when, lowercased and without `-`/`_`, it
contains one of `keys`: `password` catches `newPassword`, `senha` catches `novaSenha`, `token` catches
`REFRESH_TOKEN`, `apikey` catches `api-key`. It walks every level of nested objects and arrays.
Spread `DEFAULT_REDACT_KEYS` to add your own. When substring matching catches too much (`token`
masking `tokenizer`), pass `{ keys, match: 'exact' }`: only whole key names match, still
case-insensitive and ignoring `-`/`_` (`keys` defaults to `DEFAULT_REDACT_KEYS` there too):

```ts
redactPayload(body, { keys: ['token', 'apikey'], match: 'exact' })   // masks Token and api-key, not accessToken
```

`computeDiff(before, after)` returns the fields of `after` that changed, as `{ key: { old, new } }`.
It reads only the keys of `after`, so a partial DTO works; `null` equals `undefined`, dates compare
by instant, a Decimal or numeric string compares as a number, and nested objects and arrays compare
by content (key order does not count). `'[REDACTED]'`, the mask of `redactPayload`, is not a change in a secret key (`{ redactKeys }` when you redact with your own list); in any other key it is a value. `createdAt` and `updatedAt` are skipped (`{ ignore }` replaces that list). Use it where you
already load the record, for an `UPDATE` row with before and after:

```ts
import { computeDiff } from '@telamonjs/data'

const before = await prisma.order.findUniqueOrThrow({ where: { id } })
await prisma.order.update({ where: { id }, data: dto })
const changes = computeDiff(before, dto)   // { status: { old: 'OPEN', new: 'PAID' } }; {} when nothing changed
```

`{ strict: true }` makes a value of another type a change (`'1'` vs `1`), for columns where the type
itself matters; a Decimal still compares as a number and dates by instant. `{ deep: true }` reports
a nested object per changed key, by dotted path (`'address.city'`): the object is taken as sent whole,
so a key it lacks is a change to `null`; arrays stay one value. `redactPayload` masks those paths too. For an audit row with
`before`/`after` columns, `computeChanges` takes the same arguments and returns the changed fields as
two records:

```ts
import { computeChanges } from '@telamonjs/data'

computeChanges(before, dto)   // { before: { status: 'OPEN' }, after: { status: 'PAID' } }
```

### Explicit records: reads and domain actions

The interceptor sees HTTP mutations only. `createAuditRecorder` records the rest on purpose: a
read of sensitive data (revealing a masked value), a domain action (exporting a list). It is
ORM-agnostic and lives in the root entry, so a Route Handler, a Nest service and a job use the
same one. `record()` takes an actor, an action, an entity type and id, and optional metadata
(redacted like `changes`); it resolves `true` once written.

```ts
import { createAuditRecorder } from '@telamonjs/data'

export const audit = createAuditRecorder<'customerId'>({
  tenant: () => requireTenant(),                  // optional: fills tenantId
  dedup: { minutes: 10, actions: ['READ', 'REVEAL'] },
  write: ({ subjects, metadata, ...record }) =>
    prisma.auditLog.create({ data: { ...record, ...subjects, metadata } }),
})

await audit.record({
  actor: { id: user.id, impersonatedBy: user.originalUser?.id },
  action: 'REVEAL',
  entityType: 'customers',
  entityId: customer.id,
  metadata: { field: 'taxId' },
  subjects: { customerId: customer.id },
})
```

- **Tenant**: `tenant` is the app's resolver (sync or async); the input's `tenantId` wins over it,
  for a job with no request context. `null` leaves `tenantId` out.
- **Subjects**: the type parameter names the domain subjects a record can link to, one indexed
  column each in your table, so "everything that touched customer X" is one query. Empty values are
  dropped; with none left the record has no `subjects`.
- **Where from**: `ipAddress` and `userAgent` of the input go on the record as given. The recorder
  reads no request, so pass both from yours; an empty value is left out.
- **Dedup**: with `dedup`, the same actor, action, entity type, id and tenant within `minutes` is
  written once (`record()` resolves `false` for the swallowed ones). Only `dedup.actions` are
  deduplicated (default `['READ']`): every other action is always written. The window is in memory,
  per process; `dedup.recent(key, since)` looks it up in your store instead, so every instance
  shares it. The key's missing values are `null`, ready for a Prisma `where`:

  ```ts
  dedup: {
    minutes: 10,
    recent: (key, since) =>
      prisma.auditLog.findFirst({ where: { ...key, createdAt: { gte: since } }, select: { id: true } }).then(Boolean),
  },
  ```

  `dedupKey` on a call is one more part of the key: revealing `taxId` and then `phone` of the same
  customer is two records. It is not on the record. With `recent` it comes in the key, only when the
  call gave one, so take it out of the `where` and match what you store:

  ```ts
  await audit.record({ ...reveal, metadata: { field: 'taxId' }, dedupKey: 'taxId' })
  // recent: ({ dedupKey, ...key }, since) => … where: { ...key, createdAt: { gte: since },
  //   ...(dedupKey && { metadata: { path: ['field'], equals: dedupKey } }) }
  ```

- **System actions** (a job, a webhook): `system: true` also takes an actor without an id,
  `{ id: null, label: 'job:sync-prices' }`. Its record has `userId: null` and the label in
  `actorLabel`, and dedup tells such actors apart by the label. The table needs a nullable `userId`
  and an `actorLabel` column, and `write` is typed with `AuditRecord<Subject, true>`, where `userId`
  is `string | null`. Without the option `userId` stays `string` and the types refuse the actor:

  ```ts
  const audit = createAuditRecorder({
    system: true,
    write: ({ subjects, ...record }) => prisma.auditLog.create({ data: record }), // userId: string | null
  })
  await audit.record({ actor: { id: null, label: 'job:sync-prices' }, action: 'SYNC', entityType: 'products' })
  ```

  With explicit type parameters it is the third: `createAuditRecorder<'customerId', Prisma.TransactionClient, true>`.
- **Transactions**: name the client's type and pass `{ tx }` per call; `write` gets it, so the record
  commits or rolls back with the work it audits:

  ```ts
  const audit = createAuditRecorder<'customerId', Prisma.TransactionClient>({
    write: ({ subjects, ...record }, { tx }) =>
      (tx ?? prisma).auditLog.create({ data: { ...record, ...subjects } }),
  })
  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id }, data: { status: 'CANCELLED' } })
    await audit.record({ actor, action: 'CANCEL', entityType: 'orders', entityId: id }, { tx })
  })
  ```

  The dedup window opens when `write` resolves, so a failed write is never remembered as done (two
  equal reads at the same moment are both written). A rollback after `write` resolved cannot be seen
  from the recorder: an equal read within the window is then swallowed. For a deduplicated action
  inside a transaction, record last, or use `dedup.recent`: a rolled-back row is not in the store.
- **Failures**: unlike the interceptor, `record()` rejects when the tenant resolver or `write` fails.
  Await it before handing out what it audits: a reveal whose record could not be written fails too.

## License

MIT
