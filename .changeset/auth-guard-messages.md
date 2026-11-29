---
'@telamonjs/auth': minor
---

`createJwtAuthGuard` takes `messages` to replace the English text of its 401s: `invalidToken`, `sessionInvalid` and `impersonationInactive` (new `JwtAuthGuardMessage` type). A key left out keeps its default, and `createException` receives the replaced text.
