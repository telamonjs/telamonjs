---
'@telamonjs/data': minor
---

`PrismaExceptionFilter` maps `P2023` (inconsistent column data, typically a malformed id or uuid in a `where`) to 400 with the English default "Invalid identifier or value", overridable through `messages.P2023`. It was a 500 before.

`createAuditInterceptor` takes `anonymous: true` to audit requests nobody signed (`@Public()` forgot-password, accepting an invite), with no `userId`. `AuditEntry` and `AuditInterceptorOptions` gain a type parameter: `AuditEntry<true>` types `userId` as `string | undefined`, while plain `AuditEntry` keeps it required, so existing typed `write`s compile unchanged.

`createAuditInterceptor` takes `auditErrors: true` to record mutations whose handler threw, with the error's status (`HttpException.getStatus()`, else 500) and no response body. It combines with `anonymous`. The status is read before exception filters run, as the docs now explain.
