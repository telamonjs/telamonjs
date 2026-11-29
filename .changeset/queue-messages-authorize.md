---
'@telamonjs/queue': minor
---

`QueueHttpModule.forRoot()` gains `messages` (also `QueueHttpDeps.messages` in `./http`), which overrides the routes' user-facing messages by key (`invalidLimit`, `invalidOffset`, `invalidState`, `invalidDate`, `invalidJobConfig`, `invalidJobData`, `unknownQueue`, `notDispatchable`, `cleaned`), and `authorize(access, user, request)`, a callback guard for apps without `@telamonjs/permissions` (mutually exclusive with `readPermission`/`writePermission`). New types: `QueueHttpMessages`, `QueueHttpMessageParams` (`./http`) and `QueueAuthorizeFn` (`./nestjs`). A clean across every queue that fails on some of them now lists them in `errors` by display label instead of `<queue key>: <raw Redis error>`; the raw error is logged through the deps' `logger`.
