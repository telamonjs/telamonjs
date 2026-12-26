# Changelog

## 1.12.0

### Minor Changes

- 978d944: The `schema` of a job contract can be of zod 3 or of zod 4. The package depends on `^3.25.76 || ^4.0.0`, so that it uses the zod the app already has: a second copy is not installed, and a `ZodError` it throws is `instanceof` the one the app imports. On zod 3 nothing changes. On zod 4 the texts of a validation error are the ones of zod 4. `dlqRetention.maxAge: Infinity` is taken on both.

## 1.11.1

### Patch Changes

- a5ece22: `failureStreak.atLeast` is true only when retention may really have dropped an older failure: the `removeOnFail` limit of the job is reached, or is not known. A queue with one success and then three failures, all of them still in Redis, reads "3 failures in a row", not "3 or more".

## 1.11.0

### Minor Changes

- c6fe270: Each entry of `GET /v1/queue/health` has `failureStreak`: `{ count, since, atLeast }`, the jobs that failed in a row after the last completed one, however long ago (a daily job that failed at night still shows it in the morning). A job counts once, not once per attempt, and `atLeast` says retention may have dropped older failures. It is `null` when the latest outcome is a success, and when no completed job is retained (`removeOnComplete: true`, or a queue that never succeeded). `status` and the Prometheus gauges do not change.

### Patch Changes

- fd91686: `GET /v1/queue/history` and `/history/all` list the runs by when they ended, newest first. They were ordered by when the job was created, so a delayed or retried job showed out of place and could fall off the page.

## 1.10.0

### Minor Changes

- f444249: A worker keeps the newest 100 completed and 500 failed jobs when a job carries no retention of its own. Until now only the base `Job.options` said so: a class that declares its own `options` without `removeOnComplete`, or a job added through the raw queue (a repeatable, a job scheduler), kept every finished run, and a frequent schedule could fill Redis. The class's `removeOnComplete` / `removeOnFail` now apply to those jobs as well; set them to `false` to keep everything. Finished jobs over the limit are removed as the next ones finish.

## 1.9.0

### Minor Changes

- 1d50db0: `QueueHttpMessages` has a `forbidden` key (params `{ access: 'read' | 'write' }`): the text of the 403 that `QueueHttpModule` answers when `authorize` returns `false`. Default: Nest's `Forbidden resource`, as before. A `readPermission`/`writePermission` denial still comes from the permissions guard (see its `messages` option).

## 1.8.0

### Minor Changes

- 952df33: Real CommonJS output: every entry (`.`, `./job-config`, `./contracts`, `./dashboard`, `./monitoring`, `./metrics`, `./utils`, `./scheduler`, `./http`, `./nestjs`) now ships `.cjs` with `.d.cts` next to the ESM `.js`/`.d.ts`, and `exports.require` points to it (built with tsup, like `@telamonjs/data`). A CommonJS Nest app no longer depends on Node's `require(esm)`, and Jest with ts-jest no longer needs `@telamonjs/queue` in `transformIgnorePatterns`. Code shared by several entries stays one module in each format, so classes (the error hierarchy, `QueueHttpError`) are the same object whichever entry you import them from.

  `typesVersions` now maps every subpath, so TypeScript with `moduleResolution: node` resolves `@telamonjs/queue/http`, `/nestjs`, `/contracts` and the rest without `paths` aliases.

- f5db416: `QueueHttpModule.forRoot({ decorators: { routes } })` applies method decorators to single routes by handler name (`events` for the SSE stream, `getRedisMetrics` for the `redisMetrics` route, the other `QueueControllerBase` method names for the rest), after the `read`/`write` decorators. Wrapped handlers keep their names, so Swagger operationIds don't change. `forRoot()` throws on a name that is not a mounted route. Use case: `routes: { events: [SkipThrottle()] }`.

### Patch Changes

- Updated dependencies [589cf8d]
  - @telamonjs/logger@1.1.1

## 1.7.0

### Minor Changes

- 6049d42: `QueueHttpModule.forRoot()` gains `messages` (also `QueueHttpDeps.messages` in `./http`), which overrides the routes' user-facing messages by key (`invalidLimit`, `invalidOffset`, `invalidState`, `invalidDate`, `invalidJobConfig`, `invalidJobData`, `unknownQueue`, `notDispatchable`, `cleaned`), and `authorize(access, user, request)`, a callback guard for apps without `@telamonjs/permissions` (mutually exclusive with `readPermission`/`writePermission`). New types: `QueueHttpMessages`, `QueueHttpMessageParams` (`./http`) and `QueueAuthorizeFn` (`./nestjs`). A clean across every queue that fails on some of them now lists them in `errors` by display label instead of `<queue key>: <raw Redis error>`; the raw error is logged through the deps' `logger`.

## 1.6.0

### Minor Changes

- 5fc2cbf: `QueueHttpModule` fits an app with its own guard stack:

  - `forRoot({ decorators: { controller, read, write } })` applies your class decorators to every controller the module mounts, and your method decorators to every `GET` route (`read`) or every `POST`/`PATCH` route (`write`), on top of `guards`, `readPermission` and `writePermission`.
  - `jobConfigStore` is now optional in `QueueHttpDeps`. Without it the job config routes answer 501 and every other route works.
  - `forRoot({ redisMetrics: true })` mounts `GET /admin/metrics/redis`, the route the ui dashboard's Redis panel reads, answering `getRedisConnectionMetrics(deps.redis)` through the new optional `QueueHttpDeps.redis` and the new `handleGetRedisMetrics` handler (`@telamonjs/queue/http`). Without `redis` in the deps it answers 501.
  - `QueueHttpError` accepts status 501, mapped to Nest's `NotImplementedException`.

  Fix: with `readPermission`/`writePermission` (or route `decorators`), every wrapped route reached Swagger named `wrapper`, so all operationIds collided (`BoundQueueController_wrapper`, invalid OpenAPI). Each wrapper now keeps its route's name.

## 1.5.2

### Patch Changes

- c6c37d7: The dashboard depends on `@bull-board/api` and `@bull-board/express` ^9.14.0. No change to the public API.

## 1.5.1

### Patch Changes

- 31371d4: The SSE route drops a client that stops reading once 1 MiB of frames is waiting for it, instead of queueing every frame in memory until `sseMaxAgeMs`.

## 1.5.0

### Minor Changes

- 7289ce5: - A job's `timeout` is now enforced: an attempt that runs past it fails with `JobTimeoutError`, frees its worker slot and retries or goes to the DLQ as usual. The value comes from the dashboard config, then the enqueue options, then the class's `options.timeout` (previously ignored). `process(data, ctx)` receives `ctx.signal`, aborted at the deadline. A handler that ignores it keeps running while the retry starts, so handlers with side effects should honor the signal or be idempotent.
  - `GET /queue/events` ends each stream after `sseMaxAgeMs` (new `QueueHttpModule.forRoot()` option, 5 minutes by default) with a final `event: reconnect` frame, so clients go through the guards again on reconnect. The ui dashboard reconnects on its own; a custom SSE client must reconnect when the stream ends. Streams closed while a guard is still running, or whose client stopped reading, are released.
  - Manual dispatch enqueues the contract schema's parsed output: undeclared keys are dropped (unless the schema uses `.passthrough()`) and defaults and transforms apply.
  - `GET /queue/history/all` treats `statuses` as a set.
  - `JobConfigStore`, `JobEventPublisher` and `createSSEBroadcaster` accept a `prefix` option that scopes config keys and the events channel per app (default unchanged: `telamonjs`). An existing app that adopts a new prefix should pass `keyPrefix: 'telamonjs:config:'`, or move its keys, to keep its dashboard edits.
  - Clearing a job's cron pattern, concurrency, timeout or description from the dashboard now removes the stored value.

## 1.4.2

### Patch Changes

- c3307d8: `createSSEBroadcaster` logs a warning (`SSEBroadcaster failed to unsubscribe on teardown`)
  when UNSUBSCRIBE fails while the last client leaves, instead of swallowing the error.

  API messages are now English: `GET /v1/queue/history/all` answers 400 with
  `Invalid startDate: use ISO 8601` / `Invalid endDate: use ISO 8601` (was
  `startDate inválido: ...` / `endDate inválido: ...`), and cleaning all queues (`*`) with
  some failures reports `Cleaned N jobs across M queues (K failed)` (was `(K falharam)`).
  Update any client that matched on the old text.

## 1.4.1

### Patch Changes

- 956ae42: Fix: 1.4.0 loaded `prom-client` through a module-URL `createRequire`, and any test runner that transpiles the package to CommonJS (Jest + ts-jest in Nest apps) failed to load the root entry with "Cannot use 'import.meta' outside a module". `prom-client` is a static import again, so the root and `./monitoring` load it on import as in 1.3. `@telamonjs/queue/metrics` stays.

## 1.4.0

### Minor Changes

- fd5b2bd: New `@telamonjs/queue/metrics` entry point for the Prometheus collectors
  (`QueueMetrics`, `OptimizedQueueMetrics`, `MetricsConfig`). `prom-client` now
  loads when you construct a collector, not on import, so a plain import of
  `@telamonjs/queue` or `@telamonjs/queue/monitoring` (health checks,
  `getRedisConnectionMetrics`) no longer loads it. The root re-exports of the
  collectors still work and are now marked `@deprecated`: import them from
  `@telamonjs/queue/metrics`.

## 1.3.3

### Patch Changes

- 7a4ee78: `QueueHttpModule.forRoot()` now throws at boot when `readPermission` or `writePermission` is an empty list (or contains an empty `[]` clause), which used to leave the routes open.
- 6844a25: Harden the Bull Board dashboard and the HTTP backend against bad configuration and bad input.

  - `createDashboardRouter` now enforces `auth`: with `auth.enabled`, every request under `basePath` needs HTTP basic credentials, exactly like `startDashboard`. It previously ignored `auth` and served the board unprotected.
  - `auth.enabled` without a non-empty `username` and `password` now throws a `ConfigurationError` at startup, in both functions, instead of silently skipping auth. The username is no longer logged.
  - `startDashboard` no longer installs a SIGTERM handler (it called `process.exit(0)`, killing workers in the same process and skipping the app's own shutdown, and stacked a listener per call). It still returns the Express app, now with the listening HTTP `server` attached: close it from your own shutdown sequence.
  - List routes (`jobs`, `jobs/all`, `history`, `history/all`, `config/:jobName/history`) reject a `limit` outside 1–500, a negative `offset`, a non-numeric value and an unknown `state`/`status` with 400, instead of fetching a whole set (`limit=0`) or failing with a 500.
  - `PATCH config/:jobName` returns 404 for an unknown job instead of creating a config, and validates its body (`cronPattern` a valid cron pattern, `priority` 1–10, positive integer `concurrency`/`timeout`); the toggle routes require a boolean `enabled` (a missing body was stored as the string `"undefined"`). Invalid input returns 400.
  - `retry-all` reports per-job retry failures in the response's `errors` and logs them at warn; a failed orphan prune is logged at warn instead of swallowed; `checkRedisHealth` returns the ping error message in `error`.
  - `isValidCronPattern` validates with `cron-parser`, the parser BullMQ uses for repeatable jobs: names (`MON-FRI`, `JAN`), `?`, `L` and a leading seconds field are accepted exactly when BullMQ accepts them. It used to reject day and month names.

## 1.3.2

### Patch Changes

- 49306d1: `FlowProducer.add()` validates the merged options of every node, like `QueueManager.add()` and `addBulk()`: invalid options (e.g. `attempts: -1`) throw `InvalidJobOptionsError` before any job of the flow is added, instead of reaching BullMQ.

## 1.3.1

### Patch Changes

- 7f6980d: `GetActorFn` no longer requires Express 5's `Request` type: it takes the minimal `ActorRequest`
  (`headers`, optional `user`, now exported from `@telamonjs/queue/nestjs`) and accepts a callback
  typed with the app's own Express 4 or 5 `Request`.

## 1.3.0

### Minor Changes

- d2a390a: `FlowProducer.add()` returns the created flow (BullMQ `JobNode`) instead of `void`: `node.job.id` is
  the root job id to pass to `getFlow(id, node.job.queueName)`, and `node.children` holds the child
  nodes with their ids, so a flow can be tracked without setting `options.jobId` yourself. Existing
  callers that ignore the result are unaffected.

### Patch Changes

- 7d538d0: `FlowProducer` applies the same job-option precedence as `QueueManager.add()`: manager
  `defaultJobOptions` < the job class's own `options` < the flow node's `options`. Flow jobs used to
  get only the node's `options`, so a job class with `attempts: 5` (or the `Job` default of 3 with
  exponential backoff) ran once, without retries, when it was part of a flow. A job given by name
  uses the registered class's options.
- Updated dependencies [2d019f6]
- Updated dependencies [ac040f3]
- Updated dependencies [06e660f]
  - @telamonjs/logger@1.1.0

## 1.2.0

### Minor Changes

- edf44c2: Job contracts take an optional short `label`. The HTTP handlers serve `displayName` as `label`, else `description`, else the job name, so apps that set no label see no change.

## 1.1.0

### Minor Changes

- 81ec7e2: DLQ retention, BullMQ job schedulers and Express 5 support.

  - `DeadLetterQueue` accepts optional retention (`DeadLetterQueueOptions`: `maxAge` in ms and/or `maxLen`), applied every time an entry is added, and gains `purgeOlderThan(ms)`, which returns the number of entries removed. `QueueManager` forwards it through the new `dlqRetention` config option. Without either option the DLQ keeps entries until they are deleted, retried or cleared, as before.
  - `SchedulerReconciler` now schedules through BullMQ job schedulers (`upsertJobScheduler` / `removeJobScheduler` / `getJobSchedulers`) instead of the deprecated repeatable API. On the first reconcile after the upgrade, every legacy repeatable of a managed job is removed together with its pending run before the scheduler is upserted, so existing deployments never run a job twice. The reconcile summary keeps its `added` / `removed` / `updated` meaning.
  - `express` and `@types/express` now accept `^4 || ^5`, so the Bull Board dashboard shares a Nest 11 app's Express 5.
  - Docs recommend importing `QueueMetrics` / `OptimizedQueueMetrics` from `@telamonjs/queue/monitoring`; the root re-export stays for compatibility.

## 1.0.2

### Patch Changes

- 0c032b9: `QueueHttpModule.forRoot()` accepts `readPermission` and `writePermission`. They
  declare, on every GET route (SSE included) and every POST/PATCH route
  respectively, the permission metadata that `@telamonjs/permissions`' guard
  enforces. Without them, an app with global auth and permissions guards let every
  logged-in user dispatch, remove and reconfigure jobs; setting them is
  recommended. Omitting both keeps the previous behaviour.

  `SchedulerReconciler` now logs a `warn` (job name and error message) when it
  fails to read one job's repeatables from Redis, instead of swallowing the error.

  `engines.node` is now `>=22.12`: the `require` condition points at the ESM build,
  which needs `require(esm)` without a flag.

- Updated dependencies [a599b51]
  - @telamonjs/logger@1.0.2

## 1.0.1

First public release of `@telamonjs/queue`. Release notes: [CHANGELOG.md](https://github.com/telamonjs/telamonjs/blob/main/CHANGELOG.md).
