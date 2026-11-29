---
'@telamonjs/data': minor
---

`createAuditInterceptor` takes `before` (runs ahead of the handler with the context and the `inject` tokens; its result, redacted, is the entry's new `before` field, and a failure goes to `onError` without blocking the request), `diff` (with `before`, `changes` becomes `computeDiff(before, body)`), and `ip` (resolves `ipAddress` instead of `request.ip`, e.g. from `cf-connecting-ip`).
