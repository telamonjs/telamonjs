---
'@telamonjs/data': minor
---

`createAuditRecorder`: `record()` takes `ipAddress` and `userAgent`, and the record handed to `write` carries both. The recorder reads no request, so pass them from yours; an empty value is left out.
