---
'@telamonjs/data': minor
---

`createAuditRecorder`: `system: true` accepts an actor that is not a user, `{ id: null, label: 'job:sync-prices' }`, for a job or a webhook. The record has `userId: null` and the label in `actorLabel`; dedup tells such actors apart by the label. The table needs a nullable `userId` and a column for the label.

Without the option nothing changes: `AuditRecord['userId']` stays `string` and such an actor does not compile. With it, `write` gets `AuditRecord<Subject, true>`, where `userId` is `string | null`.
