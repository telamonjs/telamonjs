---
'@telamonjs/auth': minor
---

`createJwtAuthGuard`: a missing secret is now a configuration error instead of a 401. When the
`secret` option (static or returned by its function) and `AUTH_SECRET` / `NEXTAUTH_SECRET` are all
empty, every request that needs a session fails with a plain `Error` (a 500, never passed to
`createException`), logged once through Nest's `Logger`. Before, such a deployment answered 401 to
requests without a token and threw a bare error for requests with one. This only changes behavior
for misconfigured deployments; `@Public()` routes and accepted API keys never need the secret. An
empty string option now falls back to the env vars, as the docs already said.

`createJwtAuthGuard({ bearerFallthrough: false })`: a Bearer token that fails to decode is a hard
401 instead of falling through to `?token=` and the cookies. The default (`true`) keeps today's
behavior.
