---
'@telamonjs/queue': minor
---

`QueueHttpModule.forRoot({ decorators: { routes } })` applies method decorators to single routes by handler name (`events` for the SSE stream, `getRedisMetrics` for the `redisMetrics` route, the other `QueueControllerBase` method names for the rest), after the `read`/`write` decorators. Wrapped handlers keep their names, so Swagger operationIds don't change. `forRoot()` throws on a name that is not a mounted route. Use case: `routes: { events: [SkipThrottle()] }`.
