---
'@telamonjs/auth': minor
---

Tokens in URLs: `createJwtAuthGuard` takes an `allowQueryToken` option (`boolean | (request) => boolean`) and `@telamonjs/auth/nest` exports `sseOnlyQueryToken(request)`, `true` when `Accept` includes `text/event-stream`. `createJwtAuthGuard({ allowQueryToken: sseOnlyQueryToken })` reads `?token=` only on SSE requests. The default is unchanged (read on every request), but the guard now logs a one-time warning, per guard class, the first time a `?token=` authenticates a request that is not SSE. Overriding the `allowQueryToken` method still works and replaces the option.
