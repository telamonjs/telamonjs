# Changelog

## 1.13.1

### Patch Changes

- 7c344da: An empty `AUTH_SECRET` no longer hides `NEXTAUTH_SECRET` when a session token is encoded or decoded (`encodeSessionToken`, `decodeSessionToken`, `resolveTokenConfig`): the next one that has a value is used, as the guard already did.

## 1.13.0

### Minor Changes

- 7503ef0: A service can now ask who made the request. Register `RequestUserInterceptor` (from `@telamonjs/auth/nest`) as `APP_INTERCEPTOR`, before the other interceptors, and call:

  - `currentUser<TUser = AuthUser>()`: the `request.user` your guard set. It throws when the request has no user, or when there is no context (the interceptor is not registered, or the code runs outside a request): an `undefined` user in a `where` would list everything.
  - `optionalCurrentUser()`: the same, but `null` on a `@Public()` route or with an API key.
  - `runAsUser(user, fn)`: opens the context for a job, a script or a test.

  So a generated module can say "only managers see this column" in `toOutput`, or "each seller lists their own" in `listWhere` or `scope`, whose signatures did not change. New monorepo apps come with the interceptor registered; an existing app adds one line to `AppModule`. Do not cache such an answer across people.

  `rxjs`, which every Nest app has, is now an optional peer dependency of `@telamonjs/auth`: the `/nest` entry point imports it.

## 1.12.0

### Minor Changes

- 8617399: Idle timeout per session. `idle.ms` now also accepts a function, sync or async, that returns the limit for one session, or `null`/`undefined` for no limit: on the web it receives the token (`{ side: 'web', token }`), in the Nest guard the decoded token and the user `resolveUser` returned (`{ side: 'api', token, user }`, checked right after `resolveUser`). It runs on every `jwt` call and every authenticated request, so caching is up to the app. A result at or below `touchEveryMs` is raised to `touchEveryMs` instead of failing the request; the construction-time `touchEveryMs < ms` check only applies to a numeric `ms`. The new `idle.missingActiveAt: 'authTime'` measures a token without `activeAt` from its login time on both halves (default `'active'` keeps today's behavior), and `sessionState` accepts the same `missingActiveAt` mark. New types: `SessionIdleContext`, `SessionIdleWebContext` and `SessionIdleApiContext`; `SessionIdleOptions` and `JwtAuthGuardOptions` gain an optional type parameter.

## 1.11.0

### Minor Changes

- 5ee1e8b: Idle timeout on both halves of the session. `createAuthCallbacks({ idle: { ms, touchEveryMs? } })` stamps `activeAt` at sign-in, renews it at most once per `touchEveryMs` (default 60 s) and resolves `null` from `jwt` once the session was unused for more than `ms`, so next-auth clears the cookie. `createJwtAuthGuard({ idle })` answers 401 for such a token, tolerating `touchEveryMs` past `ms`. `sessionState(token, { idleMs })` returns the new `'idle'` state (precedence: revoked, idle, stale, fresh); a token without `activeAt` is never idle. New types: `SessionIdleOptions` and `AuthCallbacks`. The README also gains a troubleshooting note on updating the session from the server.

## 1.10.0

### Minor Changes

- adc4dfd: `createAuthCallbacks({ claims })` copies the app's own claims user → token → session and swaps them on impersonation like the built-in ones: the target's value (from the new `target.claims` of `createImpersonationToken`) while it lasts, the actor's back on stop or expiry. A target without the claim gets none. No option, same behavior.

## 1.9.0

### Minor Changes

- d4c798d: `createJwtAuthGuard` `messages` takes two more keys: `missingToken`, for a request that carries no token at all, and `userRejected`, for a user `validateUser` turned down (inactive, blocked). Each defaults to the text of the key it splits from (`invalidToken`, `sessionInvalid`), yours or the default, so the responses stay as they were until you set them.

## 1.8.0

### Minor Changes

- 3501435: `createApiKeyGuard` takes `inject?: InjectionToken[]`: the providers are resolved by Nest DI and passed to `verify(key, request, ...deps)`, so a key can be checked against the database (e.g. a Prisma `integration` table). `staticApiKey` and guards without `inject` are unchanged.

## 1.7.0

### Minor Changes

- ec57cb2: `createJwtAuthGuard`: a missing secret is now a configuration error instead of a 401. When the
  `secret` option (static or returned by its function) and `AUTH_SECRET` / `NEXTAUTH_SECRET` are all
  empty, every request that needs a session fails with a plain `Error` (a 500, never passed to
  `createException`), logged once through Nest's `Logger`. Before, such a deployment answered 401 to
  requests without a token and threw a bare error for requests with one. This only changes behavior
  for misconfigured deployments; `@Public()` routes and accepted API keys never need the secret. An
  empty string option now falls back to the env vars, as the docs already said.

  `createJwtAuthGuard({ bearerFallthrough: false })`: a Bearer token that fails to decode is a hard
  401 instead of falling through to `?token=` and the cookies. The default (`true`) keeps today's
  behavior.

## 1.6.0

### Minor Changes

- 76ade5a: `createJwtAuthGuard`: the `validateUser` verdict cache is pluggable and invalidatable.

  - New `validateUserCache` option: a `ValidateUserCacheStore` (`get(key)`, `set(key, value, ttlMs, userIds)`, optional `deleteUser(userId)`), shaped after a Redis client, so replicas share verdicts. Needs `validateUserCacheTtlMs`. A store error is logged and treated as a miss.
  - New static `invalidateUser(userId)` on the guard class: drops every cached verdict of that user (and of the impersonations they started). With a shared store it reaches every replica.
  - Cache keys are now a SHA-256 of the session token, indexed by user id. Without the new option the behavior is unchanged: in memory, per guard class, 1000 entries, thrown errors never cached.

  `createJwtAuthGuard` takes `messages` to replace the English text of its 401s: `invalidToken`, `sessionInvalid` and `impersonationInactive` (new `JwtAuthGuardMessage` type). A key left out keeps its default, and `createException` receives the replaced text.

  `createApiKeyGuard` takes `messages: { invalidKey }` to replace its English 401 'Invalid or missing API key' (new `ApiKeyGuardMessage` type), as `createJwtAuthGuard` does. An unset expected key in `staticApiKey` stays a 401 (fail closed), now documented.

## 1.5.0

### Minor Changes

- bb8a587: Tokens in URLs: `createJwtAuthGuard` takes an `allowQueryToken` option (`boolean | (request) => boolean`) and `@telamonjs/auth/nest` exports `sseOnlyQueryToken(request)`, `true` when `Accept` includes `text/event-stream`. `createJwtAuthGuard({ allowQueryToken: sseOnlyQueryToken })` reads `?token=` only on SSE requests. The default is unchanged (read on every request), but the guard now logs a one-time warning, per guard class, the first time a `?token=` authenticates a request that is not SSE. Overriding the `allowQueryToken` method still works and replaces the option.

## 1.4.1

### Patch Changes

- 7289ce5: Stricter session and API-key handling:

  - API-key guards treat any falsy verifier result (`false`, `0`, `''`, `NaN`) as a rejection, like `null`.
  - An explicit `maxAge` passed to `decodeSessionToken`, `createJwtAuthGuard` or `createAuthCallbacks({ tokenConfig })` is now enforced against the token's issue time. Without one, only the token's own expiry applies, as before.
  - `createJwtAuthGuard` reads the `__Secure-authjs.session-token` cookie first and, while it is present, never falls back to the plain one. APIs served only over HTTPS can pass `cookieNames: ['__Secure-authjs.session-token']`.
  - `createAuthCallbacks` applies an impersonation cookie only to the session that started the impersonation, and only for tokens issued by `createImpersonationToken`. Ending an impersonation also restores the actor's `accessAt`.

## 1.4.0

### Minor Changes

- 77a2ecc: Service-to-service auth with API keys. `@telamonjs/auth/nest` adds `createApiKeyGuard({ verify, header?, bearer?, createException? })` (the verifier's principal goes to `request.servicePrincipal`, `request.user` is untouched, failures are a generic 401, nothing is logged), `staticApiKey(expected, name?)` (constant-time check of one shared secret, closed while unset), and `@AllowServiceToken()` with a new `apiKey` option on `createJwtAuthGuard`, so a marked route accepts a session or a key. The core adds `generateApiKey(prefix?)` and `hashApiKey(key)` (hex sha256, Web Crypto).

## 1.3.0

### Minor Changes

- b00ad5f: `createJwtAuthGuard`: a protected `validateUser(user, payload, context)` hook for
  yes/no checks after `resolveUser` (user still active, account suspended, session
  ended). `true` passes; `false` or a reason string is a 401 with a generic message,
  the reason logged through the guard's Nest `Logger`; a thrown error propagates (a 5xx, like `resolveUser`), so an outage does not sign users out.
  The new `validateUserCacheTtlMs` option caches its verdict per session token (in
  memory, bounded to 1000 tokens, thrown errors never cached), so the check does not
  hit the database on every request.

## 1.2.1

### Patch Changes

- a6e2eb3: `createJwtAuthGuard()` now logs a one-time warning (Nest `Logger`) the first time it accepts an impersonation token without an `isImpersonationActive` hook: without that hook, ending an impersonation cannot revoke its token before it expires. Pass `isImpersonationActive` to make impersonation revocable and silence the warning.

## 1.2.0

### Minor Changes

- 0384dc9: Nest guard options for late configuration, linked packages and denial logging.

  - `@telamonjs/auth`: `createJwtAuthGuard({ secret })` also accepts a function (sync or async) resolved on every request, e.g. `secret: () => process.env.AUTH_SECRET`, so the secret can come from env loaded after the guard module is imported. Static values keep working.
  - `@telamonjs/auth` and `@telamonjs/permissions`: new `createException?: (status: 401 | 403, message: string) => Error` option on `createJwtAuthGuard` and `createPermissionsGuard`. While a package is linked, pass the host's `UnauthorizedException`/`ForbiddenException` so the host's exception filters recognize them (otherwise they surface as a 500). Default unchanged.
  - `@telamonjs/permissions`: new `onDenied?: ({ user, required, request }) => void` option, called right before every 403 (the response message stays the generic `Insufficient permissions`). New exported type `PermissionDeniedContext`.

## 1.1.1

### Patch Changes

- 22a3fe5: `encodeSessionToken` now stamps `authTime`/`accessAt` when the payload has no `authTime` (on a copy; existing claims are kept). Tokens issued on the API side (server-side login, `createImpersonationToken`) previously carried neither claim, so `sessionState()` reported them as `revoked` once the user had a `revokedAt` mark and `stale` once `accessChangedAt` was set. The `@auth/core` peer range is widened to `>=0.34.0 <1`, so apps on next-auth 5 beta.31 (`@auth/core` 0.41) no longer get a peer warning and a second copy. The README documents `stampSessionTimes` and `JwtAuthGuardBase`, and warns that refreshing a `stale` token must only re-stamp `accessAt`.

  `createAuthCallbacks().session` is now generic over the app's session type and returns it with the TelamonJS fields added (`SessionExtras`), so `callbacks: { session: base.session }` type-checks against next-auth's `Session` interface and keeps `expires`. Before, the callback only accepted plain records and apps needed an `as unknown as Session` cast.

## 1.1.0

### Minor Changes

- 45506e9: Session freshness and revocation building blocks. The `jwt` callback now stamps `authTime` and `accessAt` (epoch ms) at login, and the new `stampSessionTimes` / `sessionState` helpers compare them with per-user timestamps the app keeps, so permission changes can apply without a re-login and every session of a user can be revoked. The Nest guard is now subclassable: `createJwtAuthGuard<TUser>()` exposes a protected `resolveUser(payload, context)` hook (its return value becomes `request.user`, `null` is a 401) and `allowQueryToken(request)` to ignore `?token=` outside SSE routes. The base class `JwtAuthGuardBase`, the constructor type `JwtAuthGuardClass` and `RequestLike` are exported from `@telamonjs/auth/nest`, so an exported subclass compiles under `declaration: true` (no TS4094/TS4020). Existing `createJwtAuthGuard()` usage behaves as before.

## 1.0.1

First public release of `@telamonjs/auth`. Release notes: [CHANGELOG.md](https://github.com/telamonjs/telamonjs/blob/main/CHANGELOG.md).
