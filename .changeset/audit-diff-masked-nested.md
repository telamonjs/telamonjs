---
'@telamonjs/data': minor
'@telamonjs/ui': patch
---

Audit diffs report what changed, field by field:

- `computeDiff` (and `diff: true` of `createAuditInterceptor`) no longer reports a secret field that a form sent back as the mask (`'[REDACTED]'`), at any depth (`redactKeys` when you redact with your own list; the interceptor uses its `redact`), nor a nested object whose keys only came in another order.
- `diff: 'deep'` in `createAuditInterceptor`, and `{ deep: true }` in `computeDiff` and `computeChanges`, report nested objects per changed key, by dotted path: `{ 'address.city': { old, new } }`. `redactPayload` masks a path when one of its keys is secret, also with `match: 'exact'`. The default shape does not change.
- `AuditChangesViewer` keeps the before/after table when the server masked one of the changed fields (before, a single masked field turned the whole diff into a key/value list), and shows the server's mask as hidden.
