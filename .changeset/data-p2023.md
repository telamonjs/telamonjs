---
'@telamonjs/data': patch
---

`PrismaExceptionFilter` maps `P2023` (inconsistent column data, typically a malformed id or uuid in a `where`) to 400 with the English default "Invalid identifier or value", overridable through `messages.P2023`. It was a 500 before.
