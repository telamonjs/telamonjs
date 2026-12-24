<a href="https://github.com/telamonjs/telamonjs"><img alt="TelamonJS" src="https://cdn.jsdelivr.net/gh/telamonjs/telamonjs@main/.github/assets/logo-mark.svg" height="40"></a>

# @telamonjs/auth

[![npm](https://img.shields.io/npm/v/@telamonjs/auth.svg)](https://www.npmjs.com/package/@telamonjs/auth) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/telamonjs/telamonjs/blob/main/LICENSE)

The NextAuth v5 ↔ NestJS bridge. This package owns the **shape of the session
token** (an `@auth/core` JWE), not your login flow: your app's `authorize()`
still checks credentials. The Next side gets canonical `jwt`/`session`
callbacks, the Nest side gets a guard that decodes the same JWE and attaches a
typed `AuthUser` to the request, and both share **revocable impersonation**.

Zero runtime dependencies · dual ESM/CJS · `sideEffects: false`.

## Install

<!-- generated:peers -->
```bash
pnpm add @telamonjs/auth @auth/core
```

| Peer dependency | Range |
| --- | --- |
| `@auth/core` | `>=0.34.0 <1` |
| `@nestjs/common` (optional) | `^10.0.0 \|\| ^11.0.0` |
| `@nestjs/core` (optional) | `^10.0.0 \|\| ^11.0.0` |
| `rxjs` (optional) | `^7.1.0` |
<!-- /generated:peers -->

The Nest peers are only needed for `@telamonjs/auth/nest`. Set `AUTH_SECRET`
(or `NEXTAUTH_SECRET`) on both sides.

## Next side: compose over the base callbacks

```ts
import NextAuth from 'next-auth'
import { createAuthCallbacks } from '@telamonjs/auth/next'

const base = createAuthCallbacks()

export const { handlers, auth } = NextAuth({
  // ...providers with your own authorize()...
  callbacks: {
    jwt: async args => { const token = await base.jwt(args); /* extend */ return token },
    session: base.session,
  },
})
```

The session carries `SessionClaims`: `id`, `email`, `role`, `roles[]`,
`permissions[]` and `accessToken`, the same claims the Nest guard reads.

### Your own claims

Name them in `claims` and `authorize()` returns them on the user: they are
copied user → token → `session.user`, and swapped on impersonation like the
built-in ones (the target's value while it lasts, the actor's back on
stop/expiry), with no wrapper of your own:

```ts
const base = createAuthCallbacks({ claims: ['tenantId'] })

// the impersonation token carries the target's value
await createImpersonationToken({
  target: { ...target, claims: { tenantId: target.tenantId } },
  actor,
  logId: log.id,
})
```

A target with no value for a claim gets none: the actor's never leaks into
the impersonation. Type the claim on the session with the usual
`declare module 'next-auth' { interface Session { user: { tenantId?: string } } }`.

## Nest side: one line

```ts
import { createJwtAuthGuard, Public } from '@telamonjs/auth/nest'

export const JwtAuthGuard = createJwtAuthGuard()
```

The guard reads the token from `Authorization: Bearer`, then `?token=` (for
EventSource/SSE, which can't send headers), then the NextAuth cookies. Cookie
decoding is salt-aware (`__Secure-` names under HTTPS) and reassembles chunked
cookies. While a `__Secure-` cookie is present, the plain one is never read; an
HTTPS-only API passes `cookieNames: ['__Secure-authjs.session-token']` so it is
never read at all. Opt a route out with `@Public()`. A Bearer that fails to
decode falls through to `?token=` and the cookies; `bearerFallthrough: false`
makes it a hard 401.

A token in the URL ends up in access logs, proxies and Referer headers, so
read `?token=` only on SSE requests (`Accept: text/event-stream`, which
`EventSource` always sends):

```ts
import { createJwtAuthGuard, sseOnlyQueryToken } from '@telamonjs/auth/nest'

export const JwtAuthGuard = createJwtAuthGuard({ allowQueryToken: sseOnlyQueryToken })
```

The default still reads it on every request (no breaking change), but the
guard logs a one-time warning the first time a `?token=` authenticates a
request that is not SSE.

The guard is built when its module is imported, before Nest DI and env
loading. To read the secret late, pass a function (sync or async), called on
every request; `undefined` falls back to the env vars:

```ts
createJwtAuthGuard({ secret: () => process.env.AUTH_SECRET })
```

With no secret at all (option and env vars empty), every request that needs a
session fails with a configuration error, a 500 logged once, instead of a 401:
a missing secret is a deployment error, not a bad token.

While the package is linked (`link:`/`file:`), its `@nestjs/common` is not the
host's, and the host's filters turn the guard's 401 into a 500. Pass
`createException` so the guard throws the host's class (same signature as the
option of `createPermissionsGuard`):

```ts
import { ForbiddenException, UnauthorizedException } from '@nestjs/common'

const createException = (status: 401 | 403, message: string) =>
  status === 401 ? new UnauthorizedException(message) : new ForbiddenException(message)

createJwtAuthGuard({ createException })
```

The 401 texts are English. Replace any of them with `messages` (a key left out
keeps its default; `createException` receives the replaced text):

```ts
createJwtAuthGuard({
  messages: {
    invalidToken: 'Token inválido ou expirado',         // 'Invalid or expired token'
    missingToken: 'Faça login para continuar',           // no token sent; default: invalidToken's text
    sessionInvalid: 'Sessão não é mais válida',          // 'Session is no longer valid'
    userRejected: 'Usuário inativo',                     // validateUser said no; default: sessionInvalid's text
    impersonationInactive: 'Personificação encerrada',   // 'Impersonation session is no longer active'
  },
})
```

### Who made the request, inside a service

Register `RequestUserInterceptor` once and any service reads `request.user`
with `currentUser()`, without a parameter in every signature:

```ts
import { RequestUserInterceptor } from '@telamonjs/auth/nest'

providers: [
  { provide: APP_GUARD, useClass: JwtAuthGuard },
  // before the other interceptors, so they can call it too
  { provide: APP_INTERCEPTOR, useClass: RequestUserInterceptor },
]
```

```ts
import { currentUser, optionalCurrentUser, runAsUser } from '@telamonjs/auth/nest'

currentUser().id                    // throws when the request has no user
currentUser<AppUser>().tenantId     // your guard's own user type
optionalCurrentUser()               // null on a @Public() route or with an API key
await runAsUser(owner, () => this.invoices.list({})) // a job, a script, a test
```

All of them but `runAsUser` throw when there is no context (the interceptor is
not registered, or the code runs outside a request): an `undefined` user in a
`where` would list everything. Guards run before interceptors, so a guard reads
`request.user`. Only HTTP requests get a context. The interceptor needs `rxjs`,
which every Nest app has.

An answer that depends on `currentUser()` must not be cached across people
(`CacheInterceptor`, a CDN, a shared key in Redis): put the user in the cache
key, or do not cache it.

## Impersonation

```ts
import { createImpersonationToken } from '@telamonjs/auth'

const token = await createImpersonationToken({ target, actor, logId: log.id })
```

The impersonation token **is** the API credential: the callbacks swap
`accessToken` too, so impersonation is not cosmetic. Wire the cookies through
`createAuthCallbacks({ getImpersonationCookies, clearImpersonationCookies })`.
The cookie only applies to the session of the actor who started it (the
token's `originalUserId`), so another user signing in on the same browser
keeps their own identity. For immediate revocation, pass `isImpersonationActive` to the guard; tokens
without a `logId` are then rejected. Without the hook an impersonation token
stays valid until it expires, and the guard logs a one-time warning (Nest
`Logger`) the first time it accepts one:

```ts
createJwtAuthGuard({
  isImpersonationActive: async logId =>
    !!(await prisma.impersonationLog.findFirst({ where: { id: logId, endedAt: null } })),
})
```

`ImpersonationBanner` and `ImpersonationDialog` in `@telamonjs/ui` are the UI side.

## Session freshness & revocation

Permissions live in the token, so DB changes apply at the next login. To
apply them sooner, or to revoke every session of a user, the `jwt` callback
stamps `authTime`/`accessAt` at login and `sessionState(token, marks)` compares
them with two per-user timestamps your app keeps:

```ts
import { sessionState } from '@telamonjs/auth'

sessionState(payload, { revokedAt: user.sessionsRevokedAt, accessChangedAt: user.accessChangedAt })
// → 'revoked' | 'idle' | 'stale' | 'fresh'
```

`'idle'` only comes back when you pass `idleMs` (see [Idle timeout](#idle-timeout)).
Precedence: `revoked` > `idle` > `stale` > `fresh`.

`stampSessionTimes(token, now?)` sets both claims to the same instant (it
mutates and returns `token`). `encodeSessionToken` stamps a payload that has no
`authTime` on its own, so tokens issued on the API (server-side login,
impersonation) are compared correctly too.

> **Refreshing a `stale` token:** recompute roles/permissions and set only
> `token.accessAt = Date.now()`. Never call `stampSessionTimes` again there: it
> also moves `authTime` forward, which would resurrect a revoked session.

On the Nest side, subclass the guard (`createJwtAuthGuard()` returns a subclass
of `JwtAuthGuardBase`, exported for apps built with `declaration: true`) and
override `resolveUser` (its return becomes `request.user`, `null` is a 401);
overriding `allowQueryToken` replaces the option of the same name. Full recipe
on the docs site.

For yes/no checks on a user that comes from the token (still active, not
suspended, session not ended), override `validateUser` instead: it runs after
`resolveUser` and its verdict can be cached per session token, so the
database is not hit on every request:

```ts
@Injectable()
export class JwtAuthGuard extends createJwtAuthGuard({ validateUserCacheTtlMs: 30_000 }) {
  constructor(reflector: Reflector, private readonly users: UsersService) {
    super(reflector)
  }

  protected override async validateUser(user: AuthUser) {
    return (await this.users.isActive(user.id)) || 'user inactive'
  }
}
```

`true` passes; `false` or a reason string is a 401 with a generic message, the
reason going to the Nest `Logger`. A thrown error propagates (a 5xx), like
`resolveUser`'s, so a database outage doesn't sign users out. The cache is in
memory, per process, bounded to 1000 tokens, and never keeps a thrown error.

The cache is keyed by a hash of the session token and indexed by user, so
`JwtAuthGuard.invalidateUser(userId)` (a static of the guard class) drops every
cached verdict of that user, including the impersonations they started. Call it
from the flows that deactivate a user or end their sessions. On several
replicas, pass a shared store so the call reaches all of them: an object with
`get(key)`, `set(key, value, ttlMs, userIds)` and `deleteUser(userId)`, string
values with a millisecond TTL, the shape of a Redis client:

```ts
import Redis from 'ioredis'
import { createJwtAuthGuard, type ValidateUserCacheStore } from '@telamonjs/auth/nest'

const redis = new Redis(process.env.REDIS_URL!)
const validateUserCache: ValidateUserCacheStore = {
  get: (key) => redis.get(`authz:${key}`),
  set: (key, value, ttlMs, userIds) => {
    const tx = redis.multi().set(`authz:${key}`, value, 'PX', ttlMs)
    for (const id of userIds) tx.sadd(`authz:user:${id}`, key).pexpire(`authz:user:${id}`, ttlMs)
    return tx.exec()
  },
  deleteUser: async (userId) => {
    const keys = await redis.smembers(`authz:user:${userId}`)
    await redis.del(`authz:user:${userId}`, ...keys.map((key) => `authz:${key}`))
  },
}

export class JwtAuthGuard extends createJwtAuthGuard({
  validateUserCacheTtlMs: 300_000,
  validateUserCache,
}) { /* validateUser as above */ }

// users.service.ts, after setting active = false
await JwtAuthGuard.invalidateUser(user.id)
```

A store error is logged and treated as a miss (`validateUser` runs), so a
Redis outage costs database checks, never logins. Without a shared store the
TTL is the bound: each replica forgets a verdict at most that long after it
was cached.

### Idle timeout

End a session after N minutes without use, enforced on both halves. Pass the
same object to both:

```ts
const idle = { ms: 30 * 60_000 } // touchEveryMs defaults to 60_000

const base = createAuthCallbacks({ idle })          // web
export const JwtAuthGuard = createJwtAuthGuard({ idle }) // API
```

- **Web:** `jwt` stamps `activeAt` (epoch ms, like `authTime`) at sign-in and
  renews it when at least `touchEveryMs` passed since the last stamp, so the
  token is not rewritten on every request. Once more than `ms` passed, `jwt`
  resolves `null`, which makes next-auth clear the session cookie, the same
  way the recipe ends a revoked session; an impersonation in progress also has
  its cookies cleared. Return that `null` from your own `jwt`
  (`const token = await base.jwt(args); if (!token) return null`).
- **API:** the guard answers 401 'Session is no longer valid' (the
  `sessionInvalid` message, as for a revoked session) before `resolveUser`.
  The API cannot renew the cookie: the web does, while the user is active, so
  the user's activity has to reach the web (navigation, `useSession`
  refetches), not only the API. Because the last stamp can lag the last
  activity by up to `touchEveryMs`, the API rejects only past
  `ms + touchEveryMs`. Keep both halves on the same values.
- **Without `activeAt`:** a token issued before idle was enabled is not idle.
  The web stamps it at the next call; the API lets it through. With
  `missingActiveAt: 'authTime'` both halves measure such a token from its
  login time instead (a token with neither is still not idle). That includes
  the Bearer tokens minted by `createImpersonationToken`: they end on the API
  once their `authTime` is older than `ms + touchEveryMs`.
- **Impersonation:** the session cookie keeps the actor's `activeAt` while
  impersonating, so the session idles out as a whole. A token minted by
  `createImpersonationToken`, sent to the API as the Bearer, carries no
  `activeAt` (the web cannot renew it): its own `maxAge` and
  `isImpersonationActive` bound it. End the impersonation log when the web
  session ends if that matters to you.
- **API keys** (`apiKey`, `createApiKeyGuard`) are not sessions and never idle.

**A limit per session** (a per-tenant setting): `ms` can be a function,
sync or async, returning the limit in ms, or `null`/`undefined` for no idle
limit on that session.

```ts
// web: the token, with the app's own claims (`claims: ['tenantId']`)
createAuthCallbacks({
  claims: ['tenantId'],
  idle: { ms: ({ token }) => idleMsOfTenant(token.tenantId as string) },
})

// API: the decoded token and what resolveUser returned
export class JwtAuthGuard extends createJwtAuthGuard<AppUser>({
  idle: { ms: ({ user }) => user.settings.idleMinutes * 60_000 },
}) { /* resolveUser loads the user row */ }
```

- The web calls it on every `jwt` call after sign-in; the API on every
  authenticated request, right after `resolveUser` and before `validateUser`
  (a numeric `ms` is still checked before `resolveUser`). Caching is yours:
  a function that reads the database should read through a cache.
- A result that is not a number above `touchEveryMs` (too low, `0`,
  negative, `NaN`) is raised to `touchEveryMs`, the shortest limit the
  renewal can honor, instead of failing the request. Return `null` when the
  tenant has no limit. The construction-time `touchEveryMs < ms` check only
  applies to a numeric `ms`.
- To share one object between the halves, type the function with
  `SessionIdleContext` and branch on `ctx.side` (`'web'` gets
  `SessionIdleWebContext`, `'api'` gets `SessionIdleApiContext<TUser>`).
- While impersonating, both halves pass the target's token and user.

In your own checks, `sessionState(token, { ..., idleMs, missingActiveAt? })`
returns `'idle'` when more than `idleMs` passed since `activeAt`. It stays
synchronous: resolve a function `ms` first and pass the number.

## Service-to-service (API keys)

Jobs, CI and other APIs call with a key instead of a session. A route that
only takes a key:

```ts
import { createApiKeyGuard, staticApiKey, Public } from '@telamonjs/auth/nest'

export const InternalKeyGuard = createApiKeyGuard({
  header: 'x-internal-token', // default 'x-api-key'
  bearer: true,               // also read Authorization: Bearer <key>
  verify: staticApiKey(() => process.env.INTERNAL_API_TOKEN, 'jobs'),
})

@Public() @UseGuards(InternalKeyGuard) @Post('emit') emit() {}
```

`verify(key, request)` returns a principal, or `null` (any falsy value) to
reject (sync or async, so a database lookup fits too). The principal goes to `request.servicePrincipal`;
`request.user` is left alone. Anything else is a generic 401 'Invalid or
missing API key' (`createException` applies; `messages: { invalidKey: '…' }`
replaces the text); the guard logs nothing, and a thrown verifier error
propagates. `staticApiKey` compares sha256 digests with `timingSafeEqual` and
rejects everything while the expected key is unset: a missing env var is that
same 401, on purpose (fail closed), not a 500.

A route that takes a session **or** a key: give the session guard `apiKey` and
mark the route.

```ts
import { AllowServiceToken } from '@telamonjs/auth/nest'

export const JwtAuthGuard = createJwtAuthGuard({
  apiKey: { verify: staticApiKey(() => process.env.INTERNAL_API_KEY) },
})

@AllowServiceToken() @Post('send') send() {}
```

A valid key passes; anything else falls through to the session check.
Unmarked routes never read the key.

Keys stored in the database: `generateApiKey(prefix?)` (32 random bytes,
base64url) and `await hashApiKey(key)` (hex sha256) from the core entry. Store
the hash, show the key once, look it up by `hashApiKey(key)` in `verify`.
`inject` hands Nest providers to `verify`, after `request` (the guard is then
built by DI):

```ts
export const IntegrationKeyGuard = createApiKeyGuard({
  inject: [PrismaService],
  verify: async (key, _request, prisma: PrismaService) =>
    prisma.integration.findUnique({ where: { keyHash: await hashApiKey(key) } }),
})
```

A principal with a `permissions` array is checked by `@telamonjs/permissions`'
guard on routes marked `@AllowServiceToken()`.
Scopes, rotation and audit logging stay in your app.

## Core (isomorphic)

```ts
encodeSessionToken(payload, config?)   // JwtPayload → JWE string
decodeSessionToken(token, config?)     // → JwtPayload | null (invalid or expired)
payloadToAuthUser(payload)             // claims → typed AuthUser
generateApiKey(prefix?)                // random URL-safe API key
hashApiKey(key)                        // → Promise<hex sha256>, to store
```

`TokenConfig` is `{ secret?, salt?, maxAge? }`. Defaults: salt
`'authjs.session-token'` (`DEFAULT_SALT`), maxAge 24 h (`DEFAULT_MAX_AGE`),
impersonation 1 h (`DEFAULT_IMPERSONATION_MAX_AGE`). Those maxAge defaults
set the lifetime of the tokens you encode. On the decoding side
(`decodeSessionToken`, the guard, `createAuthCallbacks({ tokenConfig })`) a
`maxAge` you pass also rejects a token issued longer ago than that; without
one, the token's own `exp` is the only limit.

`AuthUser` structurally satisfies `UserWithPermissions` from
[`@telamonjs/permissions`](https://www.npmjs.com/package/@telamonjs/permissions),
with no dependency between the packages. Order the guards as
`@UseGuards(JwtAuthGuard, PermissionsGuard)`.

## Troubleshooting

**Updating the session from the server ends in "no matching decryption
secret".** Calling next-auth's `unstable_update` from a server action has been
seen (next-auth `5.0.0-beta.31`) to write a session cookie that the next
request cannot decrypt. Update the session the way the client `update()` does
instead: `POST /api/auth/session` with a JSON body `{ csrfToken, data }`
(the token from `GET /api/auth/csrf`, with its cookie). The `jwt` callback
then runs with `trigger: 'update'` and `session: data`.

## Entry points

<!-- generated:entries -->
- `@telamonjs/auth`
- `@telamonjs/auth/nest`
- `@telamonjs/auth/next`

Every name each entry point exports, runtime and types: [Public API index](https://github.com/telamonjs/telamonjs/blob/main/docs/exports.md).
<!-- /generated:entries -->

## Full docs

**Full docs →** [the auth page of the docs site](https://telamonjs.com/docs/packages/auth)
(MDX sources, readable on GitHub).
