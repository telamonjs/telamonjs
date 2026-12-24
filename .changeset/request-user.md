---
'@telamonjs/auth': minor
'@telamonjs/cli': minor
---

A service can now ask who made the request. Register `RequestUserInterceptor` (from `@telamonjs/auth/nest`) as `APP_INTERCEPTOR`, before the other interceptors, and call:

- `currentUser<TUser = AuthUser>()`: the `request.user` your guard set. It throws when the request has no user, or when there is no context (the interceptor is not registered, or the code runs outside a request): an `undefined` user in a `where` would list everything.
- `optionalCurrentUser()`: the same, but `null` on a `@Public()` route or with an API key.
- `runAsUser(user, fn)`: opens the context for a job, a script or a test.

So a generated module can say "only managers see this column" in `toOutput`, or "each seller lists their own" in `listWhere` or `scope`, whose signatures did not change. New monorepo apps come with the interceptor registered; an existing app adds one line to `AppModule`. Do not cache such an answer across people.

`rxjs`, which every Nest app has, is now an optional peer dependency of `@telamonjs/auth`: the `/nest` entry point imports it.
