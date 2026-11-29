---
'@telamonjs/queue': minor
---

`QueueHttpModule` fits an app with its own guard stack:

- `forRoot({ decorators: { controller, read, write } })` applies your class decorators to every controller the module mounts, and your method decorators to every `GET` route (`read`) or every `POST`/`PATCH` route (`write`), on top of `guards`, `readPermission` and `writePermission`.
- `jobConfigStore` is now optional in `QueueHttpDeps`. Without it the job config routes answer 501 and every other route works.
- `forRoot({ redisMetrics: true })` mounts `GET /admin/metrics/redis`, the route the ui dashboard's Redis panel reads, answering `getRedisConnectionMetrics(deps.redis)` through the new optional `QueueHttpDeps.redis` and the new `handleGetRedisMetrics` handler (`@telamonjs/queue/http`). Without `redis` in the deps it answers 501.
- `QueueHttpError` accepts status 501, mapped to Nest's `NotImplementedException`.

Fix: with `readPermission`/`writePermission` (or route `decorators`), every wrapped route reached Swagger named `wrapper`, so all operationIds collided (`BoundQueueController_wrapper`, invalid OpenAPI). Each wrapper now keeps its route's name.
