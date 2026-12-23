---
'@telamonjs/data': minor
---

`createAuditRecorder`: `record()` takes `dedupKey`, one more part of the dedup key per call. Revealing two fields of the same customer within the window is then two records. It is not on the record; `dedup.recent` gets it in its key when the call gave one.
