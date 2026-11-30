---
'@telamonjs/data': minor
---

Audit for multi-tenant apps. `createAuditRecorder` (root entry) records what the interceptor cannot see: reads of sensitive data and domain actions. `record({ actor, action, entityType, entityId, metadata, subjects })` writes one redacted record through your `write`, fills `tenantId` from an optional `tenant` resolver, links the record to typed domain subjects, and with `dedup` writes the same actor's read of the same record once per window (in memory, or looked up in your store with `dedup.recent`). It rejects when the write fails, so a reveal is never handed out unaudited. `createAuditInterceptor` takes a `tenant` resolver too: its result is the entry's `tenantId`, and a resolver that throws never loses the entry. Without the new options nothing changes.
