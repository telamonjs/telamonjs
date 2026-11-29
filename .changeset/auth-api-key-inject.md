---
'@telamonjs/auth': minor
---

`createApiKeyGuard` takes `inject?: InjectionToken[]`: the providers are resolved by Nest DI and passed to `verify(key, request, ...deps)`, so a key can be checked against the database (e.g. a Prisma `integration` table). `staticApiKey` and guards without `inject` are unchanged.
