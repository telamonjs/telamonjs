import { createHash } from 'node:crypto'
import {
  Injectable,
  Logger,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import {
  decodeSessionToken,
  payloadToAuthUser,
  DEFAULT_SALT,
  type TokenConfig,
} from '../jwt'
import {
  idleLimit,
  resolveIdle,
  sessionState,
  type SessionIdleApiContext,
  type SessionIdleOptions,
} from '../session'
import type { AuthUser, MfJwtPayload } from '../types'
import { IS_PUBLIC_KEY } from './public.decorator'
import { ALLOW_SERVICE_TOKEN_KEY } from './allow-service-token.decorator'
import { verifyApiKey, type ApiKeyOptions } from './api-key.guard'

/** Minimal request shape (Express/Fastify) — avoids depending on @types/express */
export interface RequestLike {
  headers: Record<string, string | string[] | undefined>
  query?: Record<string, unknown>
  cookies?: Record<string, string | undefined>
  user?: unknown
  /** Set by an accepted API key (`createApiKeyGuard`, `apiKey` option). */
  servicePrincipal?: unknown
  path?: string
  url?: string
}

/** The 401s `createJwtAuthGuard` emits; keys of its `messages` option. */
export type JwtAuthGuardMessage =
  | 'invalidToken'
  | 'missingToken'
  | 'sessionInvalid'
  | 'userRejected'
  | 'impersonationInactive'

// The finer keys default to the text of the key they split from (custom or
// not), so an app that translated only the older key keeps one language
const SPLIT_FROM = { missingToken: 'invalidToken', userRejected: 'sessionInvalid' } as const
type BaseMessage = Exclude<JwtAuthGuardMessage, keyof typeof SPLIT_FROM>

const DEFAULT_MESSAGES: Record<BaseMessage, string> = {
  invalidToken: 'Invalid or expired token',
  sessionInvalid: 'Session is no longer valid',
  impersonationInactive: 'Impersonation session is no longer active',
}

/**
 * Options of `createJwtAuthGuard`. `TUser` types the user a function
 * `idle.ms` receives; the default `unknown` keeps an options object typed
 * without it valid for any guard.
 */
export interface JwtAuthGuardOptions<TUser = unknown> extends Omit<TokenConfig, 'secret'> {
  /**
   * The JWE secret, or a function resolved on every request (sync or async).
   * The guard class is built when its module is imported, before Nest DI and
   * env loading, so pass a function to read the value late:
   *
   * ```ts
   * createJwtAuthGuard({ secret: () => process.env.AUTH_SECRET })
   * ```
   *
   * `undefined` or `''` (static or returned) falls back to
   * `process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET`. When all of
   * them are empty, the guard throws a configuration `Error` (a 500, logged
   * once through Nest's `Logger`) on every request that needs a session,
   * instead of a 401: a missing secret is a deployment error, not a bad
   * token. `@Public()` routes and accepted API keys do not need it.
   */
  secret?: string | (() => string | undefined | Promise<string | undefined>)
  /**
   * Builds the 401 the guard throws. Default: Nest's `UnauthorizedException`
   * from the package's own `@nestjs/common`. While the package is linked
   * (`link:`/`file:`), that copy differs from the host's and its filters
   * (`instanceof HttpException`) turn the 401 into a 500 — pass the host's class:
   *
   * ```ts
   * import { ForbiddenException, UnauthorizedException } from '@nestjs/common'
   *
   * createJwtAuthGuard({
   *   createException: (status, message) =>
   *     status === 401 ? new UnauthorizedException(message) : new ForbiddenException(message),
   * })
   * ```
   *
   * Same signature as the option of `createPermissionsGuard`, so one function
   * serves both guards (this guard only ever passes 401).
   */
  createException?: (status: 401 | 403, message: string) => Error
  /**
   * Replaces the English text of the guard's 401s (also what
   * `createException` receives). A key left out keeps its default:
   *
   * - `invalidToken`: 'Invalid or expired token' (no token decodes)
   * - `missingToken`: the request carries no token at all. Default: the
   *   `invalidToken` text
   * - `sessionInvalid`: 'Session is no longer valid' (`resolveUser` returned
   *   `null`, or the token is idle, see `idle`)
   * - `userRejected`: `validateUser` rejected the user (inactive, blocked).
   *   Default: the `sessionInvalid` text
   * - `impersonationInactive`: 'Impersonation session is no longer active'
   *   (`isImpersonationActive` said no)
   */
  messages?: Partial<Record<JwtAuthGuardMessage, string>>
  /**
   * Cookie names to look for the session token in, in priority order.
   * Default: [`__Secure-${salt}`, salt]. The `__Secure-` cookie, which only a
   * secure origin can set, wins, and while it is present (even expired) the
   * plain one is never read. An HTTPS-only deployment passes
   * [`__Secure-${salt}`] so a planted plain cookie is never read at all.
   * Projects that decode with the v5 salt but still serve the legacy cookie
   * pass ['next-auth.session-token', ...].
   */
  cookieNames?: string[]
  /**
   * Impersonation revocation. Called only when the request is an
   * impersonation one; `false` → 401. The package knows nothing about the
   * database/Redis — the app checks its log:
   *
   * ```ts
   * createJwtAuthGuard({
   *   isImpersonationActive: async (logId) => !!(await prisma.impersonationLog
   *     .findFirst({ where: { id: logId, endedAt: null } }))
   * })
   * ```
   *
   * With the hook configured, an impersonation token WITHOUT
   * `impersonationLogId` (issued before the contract, hence irrevocable)
   * is rejected as well. Without it, an impersonation token stays valid until
   * it expires; the guard logs a one-time warning (Nest `Logger`) the first
   * time it accepts one.
   */
  isImpersonationActive?: (
    logId: string,
    context: ExecutionContext
  ) => boolean | Promise<boolean>
  /**
   * Caches the verdict of `validateUser` for this many milliseconds, per
   * session token, so a database check does not run on every request.
   * Default: no cache. The cache is in memory, per guard class (per process),
   * bounded to 1000 tokens; a thrown error is never cached. A change in the
   * database (user deactivated, sessions revoked) takes up to this long to
   * apply — keep it short (e.g. `30_000`), or call the guard's static
   * `invalidateUser(userId)` from the flow that makes the change.
   */
  validateUserCacheTtlMs?: number
  /**
   * Where the `validateUser` verdicts live instead of the in-memory default.
   * Pass a shared store (Redis) when the API runs on several replicas, so
   * `invalidateUser(userId)` on one of them reaches all. Needs
   * `validateUserCacheTtlMs`. See `ValidateUserCacheStore`.
   */
  validateUserCache?: ValidateUserCacheStore
  /**
   * Lets routes marked `@AllowServiceToken()` take an API key instead of a
   * session. On those routes a valid key passes and attaches the verifier's
   * principal to `request.servicePrincipal` (no `request.user`); no key or a
   * rejected one falls through to the session check. Other routes never read
   * the key. A thrown verifier error propagates.
   *
   * ```ts
   * createJwtAuthGuard({
   *   apiKey: { verify: staticApiKey(() => process.env.INTERNAL_API_KEY) },
   * })
   * ```
   */
  apiKey?: ApiKeyOptions<unknown>
  /**
   * Whether `?token=` is read for a request. Default: `true` (every request).
   * A token in the URL ends up in access logs, proxies and Referer headers, so
   * restrict it to your SSE routes — `EventSource` cannot send headers, which
   * is the only reason the query param exists:
   *
   * ```ts
   * createJwtAuthGuard({ allowQueryToken: sseOnlyQueryToken })
   * ```
   *
   * A subclass that overrides the `allowQueryToken` method replaces this
   * option.
   */
  allowQueryToken?: boolean | ((request: RequestLike) => boolean)
  /**
   * Whether a Bearer token that fails to decode falls through to `?token=`
   * and the cookies. Default: `true`. Pass `false` so an invalid or expired
   * Bearer is a hard 401 ('Invalid or expired token'): an API client that
   * sends a Bearer then never authenticates by an ambient cookie instead.
   */
  bearerFallthrough?: boolean
  /**
   * Idle timeout: a token whose `activeAt` is older than
   * `ms + touchEveryMs` is a 401 'Session is no longer valid' (the
   * `sessionInvalid` message, as for a revoked session), checked on every
   * request (before `resolveUser` for a numeric `ms`) and never cached. Pass the same object as
   * `createAuthCallbacks({ idle })`: the API cannot renew the cookie, the web
   * renews `activeAt` while the user is active, at most every `touchEveryMs`
   * (default `60_000`), so the API tolerates that much past `ms`.
   *
   * Only tokens that carry `activeAt` are checked: the web's session token.
   * Tokens without it (issued before idle was enabled, impersonation tokens
   * minted by `createImpersonationToken`, other server-issued tokens) pass,
   * bounded by their own expiry and `isImpersonationActive`, unless
   * `missingActiveAt: 'authTime'` measures them from their login time. API
   * keys (`apiKey`) are not sessions and never idle.
   *
   * `ms` may be a function of `{ side: 'api', token, user }`, `user` being what
   * `resolveUser` returned, for a per-session limit (a per-tenant setting on
   * the user row). It runs on every authenticated request, right after
   * `resolveUser` and before `validateUser`; cache what it reads yourself.
   * `null`/`undefined` means no idle limit for that session.
   *
   * ```ts
   * createJwtAuthGuard<AppUser>({
   *   idle: { ms: ({ user }) => user.settings.idleMinutes * 60_000 },
   * })
   * ```
   */
  idle?: SessionIdleOptions<SessionIdleApiContext<TUser>>
}

/**
 * Storage for the `validateUser` verdicts, shaped after a Redis client: string
 * values with a millisecond TTL. Keys are a SHA-256 of the session token
 * (base64url), never the token itself; values are the JSON verdict (`true`,
 * `false` or a reason string). Methods may be sync or async. A store error is
 * logged and treated as a miss: `validateUser` decides, so a cache outage is
 * never an auth outage.
 *
 * ```ts
 * const redis = new Redis(process.env.REDIS_URL)
 * const store: ValidateUserCacheStore = {
 *   get: (key) => redis.get(`authz:${key}`),
 *   set: (key, value, ttlMs, userIds) => {
 *     const tx = redis.multi().set(`authz:${key}`, value, 'PX', ttlMs)
 *     for (const id of userIds) tx.sadd(`authz:user:${id}`, key).pexpire(`authz:user:${id}`, ttlMs)
 *     return tx.exec()
 *   },
 *   deleteUser: async (userId) => {
 *     const keys = await redis.smembers(`authz:user:${userId}`)
 *     await redis.del(`authz:user:${userId}`, ...keys.map((key) => `authz:${key}`))
 *   },
 * }
 * ```
 */
export interface ValidateUserCacheStore {
  /** The stored value, or `null`/`undefined` on a miss (or an expired entry). */
  get(key: string): string | null | undefined | Promise<string | null | undefined>
  /**
   * Stores `value` for `ttlMs`. `userIds` are the users whose
   * `invalidateUser` must drop this entry: the token's user and, while
   * impersonating, the actor too. Index the key under each (a Redis set).
   */
  set(key: string, value: string, ttlMs: number, userIds: string[]): unknown
  /** Drops every entry indexed under `userId`. Required by `invalidateUser`. */
  deleteUser?(userId: string): unknown
}

/**
 * `true` when the request asks for an event stream (`Accept` includes
 * `text/event-stream`, which `EventSource` always sends). Pass it as the
 * `allowQueryToken` option, or call it from an override, to read `?token=`
 * only on SSE requests. Narrow it further by path in your own predicate:
 * `(req) => sseOnlyQueryToken(req) && !!req.path?.startsWith('/v1/events')`.
 */
export function sseOnlyQueryToken(request: RequestLike): boolean {
  const accept = request.headers['accept']
  const value = Array.isArray(accept) ? accept.join(',') : (accept ?? '')
  return value.toLowerCase().includes('text/event-stream')
}

const MISSING_SECRET =
  'createJwtAuthGuard: no secret configured. Pass the `secret` option or set ' +
  'AUTH_SECRET (or NEXTAUTH_SECRET); every authenticated request fails with a 500 until then.'

/** Most tokens the `validateUser` cache keeps; past it, the oldest goes first. */
const VALIDATE_CACHE_MAX = 1000

/** Candidate token + the salts to try decoding it with. */
interface TokenCandidate {
  token: string
  salts: string[]
  /** Came from `?token=` (drives the non-SSE warning). */
  fromQuery?: boolean
  /** Came from `Authorization: Bearer` (drives `bearerFallthrough`). */
  fromBearer?: boolean
}

/**
 * What `createJwtAuthGuard` returns: subclass it to override the protected
 * hooks. Not abstract on purpose — an abstract `canActivate` would force every
 * subclass to implement it. Exported so that apps compiled with
 * `declaration: true` can `export class AppGuard extends createJwtAuthGuard()`
 * (otherwise TS4094/TS4020); instantiate it only through the factory.
 */
export class JwtAuthGuardBase<TUser> implements CanActivate {
  /** Overridden by the class `createJwtAuthGuard` builds (it owns the options). */
  canActivate(_context: ExecutionContext): Promise<boolean> {
    throw new Error('Build the guard with createJwtAuthGuard()')
  }

  /**
   * Per-request user resolution, called after the token is decoded and the
   * impersonation check passed. The return value becomes `request.user`;
   * `null` → 401 'Session is no longer valid'. Errors thrown here propagate
   * as-is (a database outage is not an "invalid token").
   *
   * Default: `payloadToAuthUser(payload)`. With a custom `TUser`, override it.
   */
  protected resolveUser(
    payload: MfJwtPayload,
    _context: ExecutionContext
  ): TUser | null | Promise<TUser | null> {
    // Correct for the default TUser = AuthUser; a custom TUser must override this
    return payloadToAuthUser(payload) as unknown as TUser
  }

  /**
   * Per-request yes/no check on the resolved user, called after `resolveUser`
   * (only when it returned a user). Return `true` to pass, or `false` / a
   * reason string to reject with a 401 'Session is no longer valid': the
   * reason is logged (Nest `Logger`), never sent to the client. A thrown error
   * propagates (a 5xx, never cached), like `resolveUser`'s: a database outage
   * must not look like an expired session and sign every user out.
   *
   * Unlike `resolveUser`, its verdict can be cached:
   * `validateUserCacheTtlMs` keeps it per session token. With the cache on,
   * the verdict must depend only on the token (user/payload), not on the
   * request. Default: `true`.
   */
  protected validateUser(
    _user: TUser,
    _payload: MfJwtPayload,
    _context: ExecutionContext
  ): boolean | string | Promise<boolean | string> {
    return true
  }

  /**
   * Whether `?token=` (SSE) is read for this request. Default: the
   * `allowQueryToken` option, else `true`. Return `false` (e.g.
   * `return sseOnlyQueryToken(request)`, or by `request.path`) to keep session
   * tokens out of URLs and access logs. Overriding it replaces the option.
   */
  protected allowQueryToken(_request: RequestLike): boolean {
    return true
  }
}

/** Constructor type returned by `createJwtAuthGuard` (subclassable, DI-friendly). */
export type JwtAuthGuardClass<TUser> = (new (
  reflector?: Reflector
) => JwtAuthGuardBase<TUser>) & {
  /**
   * Drops the cached `validateUser` verdicts of every session of `userId`
   * (and of the impersonations it started), so the next request of each runs
   * `validateUser` again. Call it after deactivating a user or ending their
   * sessions. With a shared `validateUserCache` it reaches every replica; the
   * in-memory default only reaches this process. Resolves at once without
   * `validateUserCacheTtlMs`; rejects when the store has no `deleteUser`.
   */
  invalidateUser(userId: string): Promise<void>
}

/** In-memory default for `validateUserCache`, per guard class. */
function memoryCache(): Required<ValidateUserCacheStore> {
  // ponytail: FIFO eviction via Map insertion order; an LRU if churn shows up.
  const entries = new Map<
    string,
    { value: string; expiresAt: number; userIds: string[] }
  >()
  return {
    get(key) {
      const hit = entries.get(key)
      if (hit && hit.expiresAt > Date.now()) return hit.value
      entries.delete(key)
      return undefined
    },
    set(key, value, ttlMs, userIds) {
      if (entries.size >= VALIDATE_CACHE_MAX) {
        entries.delete(entries.keys().next().value as string)
      }
      entries.set(key, { value, expiresAt: Date.now() + ttlMs, userIds })
    },
    deleteUser(userId) {
      for (const [key, entry] of entries) {
        if (entry.userIds.includes(userId)) entries.delete(key)
      }
    },
  }
}

/** A stored verdict, or `undefined` for a miss or an unreadable value. */
function parseVerdict(raw: string | null | undefined): boolean | string | undefined {
  if (raw == null) return undefined
  try {
    const verdict: unknown = JSON.parse(raw)
    return typeof verdict === 'boolean' || typeof verdict === 'string'
      ? verdict
      : undefined
  } catch {
    return undefined
  }
}

/**
 * Creates the authentication guard: decodes the NextAuth session JWE
 * (Bearer → ?token= for SSE → cookies) and attaches `request.user` (AuthUser).
 *
 * NextAuth derives the JWE key with salt = the cookie NAME — over HTTPS
 * (useSecureCookies) the name becomes `__Secure-<salt>`, so each cookie is
 * decoded using its own name as the salt. Large cookies are chunked
 * (`name.0`, `name.1`, …) and reassembled here.
 *
 * ```ts
 * export const JwtAuthGuard = createJwtAuthGuard()
 *
 * // per-request checks (session freshness, revocation): subclass it
 * @Injectable()
 * export class AppGuard extends createJwtAuthGuard<MyUser>() {
 *   constructor(reflector: Reflector, private readonly users: UsersService) {
 *     super(reflector)
 *   }
 *   protected override async resolveUser(payload: MfJwtPayload) { ... }
 * }
 * ```
 */
export function createJwtAuthGuard<TUser = AuthUser>(
  options?: JwtAuthGuardOptions<TUser>
): JwtAuthGuardClass<TUser> {
  const salt = options?.salt ?? DEFAULT_SALT
  const cookieNames = options?.cookieNames ?? [`__Secure-${salt}`, salt]
  // Bearer/query arrive without a cookie name — we try every possible salt
  const headerSalts = [...new Set([salt, ...cookieNames])]
  const text = (key: JwtAuthGuardMessage): string =>
    options?.messages?.[key] ??
    (key === 'missingToken' || key === 'userRejected'
      ? text(SPLIT_FROM[key])
      : DEFAULT_MESSAGES[key])
  const unauthorized = (key: JwtAuthGuardMessage): Error => {
    const message = text(key)
    return (
      options?.createException?.(401, message) ??
      new UnauthorizedException(message)
    )
  }
  // Once per guard class: a warning per request would flood the logs
  let warnedIrrevocable = false
  let warnedQueryToken = false
  let loggedMissingSecret = false
  const logger = new Logger('JwtAuthGuard')
  const idle = options?.idle && resolveIdle(options.idle, 'createJwtAuthGuard')
  /** Idle against `limit` (null: none); the web's last renewal can lag the last activity by up to touchEveryMs. */
  const isIdle = (payload: MfJwtPayload, limit: number | null): boolean =>
    !!idle &&
    limit !== null &&
    sessionState(payload, {
      idleMs: limit + idle.touchEveryMs,
      missingActiveAt: idle.missingActiveAt,
    }) === 'idle'
  // a numeric limit is checked before resolveUser; a function needs the user
  const staticLimit = idle && typeof idle.ms === 'number' ? idle.ms : null
  const cacheTtl = options?.validateUserCacheTtlMs ?? 0
  if (options?.validateUserCache && !(cacheTtl > 0)) {
    throw new Error('createJwtAuthGuard: validateUserCache needs validateUserCacheTtlMs')
  }
  // Keyed by the token, not the user id: a verdict can depend on its claims
  // (session id, authTime), and a new login must not inherit an old `false`.
  // Indexed by user id, so invalidateUser can still drop all of a user's.
  const verdicts = options?.validateUserCache ?? memoryCache()
  /** A store error is a miss, not an outage: validateUser decides. */
  const safely = async <T>(op: string, run: () => T): Promise<Awaited<T> | undefined> => {
    try {
      return await run()
    } catch (error) {
      logger.warn(`validateUser cache ${op} failed: ${String(error)}`)
      return undefined
    }
  }

  @Injectable()
  class JwtAuthGuard extends JwtAuthGuardBase<TUser> {
    private readonly reflector: Reflector

    static async invalidateUser(userId: string): Promise<void> {
      if (!(cacheTtl > 0)) return
      if (!verdicts.deleteUser) {
        throw new Error(
          'invalidateUser: the validateUserCache store has no deleteUser(userId)'
        )
      }
      await verdicts.deleteUser(userId)
    }

    // Reflector is stateless; the default covers instantiation outside DI (tests, @UseGuards)
    constructor(reflector?: Reflector) {
      super()
      this.reflector = reflector ?? new Reflector()
    }

    override async canActivate(context: ExecutionContext): Promise<boolean> {
      const isPublic = this.reflector.getAllAndOverride<boolean>(
        IS_PUBLIC_KEY,
        [context.getHandler(), context.getClass()]
      )
      if (isPublic) return true

      const request = context.switchToHttp().getRequest<RequestLike>()

      if (
        options?.apiKey &&
        this.reflector.getAllAndOverride<boolean>(ALLOW_SERVICE_TOKEN_KEY, [
          context.getHandler(),
          context.getClass(),
        ])
      ) {
        const principal = await verifyApiKey(request, options.apiKey)
        if (principal != null) {
          request.servicePrincipal = principal
          return true
        }
      }

      // Resolved here, per request: a function reads values loaded after import
      const configured =
        typeof options?.secret === 'function'
          ? await options.secret()
          : options?.secret
      const secret =
        configured || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
      // A deployment error, not a bad token: a 401 would sign every user out
      // and hide the cause, so fail loud (500) and log it once
      if (!secret) {
        if (!loggedMissingSecret) {
          loggedMissingSecret = true
          logger.error(MISSING_SECRET)
        }
        throw new Error(MISSING_SECRET)
      }

      const candidates = this.extractTokenCandidates(request)
      if (candidates.length === 0) throw unauthorized('missingToken')
      for (const candidate of candidates) {
        for (const candidateSalt of candidate.salts) {
          const payload = await decodeSessionToken(candidate.token, {
            secret,
            salt: candidateSalt,
            maxAge: options?.maxAge,
          })
          if (payload) {
            if (isIdle(payload, staticLimit)) {
              throw unauthorized('sessionInvalid')
            }
            if (payload.impersonatedUserId && options?.isImpersonationActive) {
              const active =
                !!payload.impersonationLogId &&
                (await options.isImpersonationActive(
                  payload.impersonationLogId,
                  context
                ))
              if (!active) {
                throw unauthorized('impersonationInactive')
              }
            }
            const user = await this.resolveUser(payload, context)
            if (user == null) {
              throw unauthorized('sessionInvalid')
            }
            if (
              idle &&
              typeof idle.ms === 'function' &&
              isIdle(payload, await idleLimit(idle, { side: 'api', token: payload, user }))
            ) {
              throw unauthorized('sessionInvalid')
            }
            // A thrown error propagates (5xx), like resolveUser's: an outage
            // must not look like an expired session and sign every user out
            const verdict = await this.cachedVerdict(
              candidate.token,
              user,
              payload,
              context
            )
            if (verdict !== true) {
              logger.warn(
                `validateUser rejected user ${payload.id}: ${verdict || 'returned false'}`
              )
              throw unauthorized('userRejected')
            }
            if (
              payload.impersonatedUserId &&
              !options?.isImpersonationActive &&
              !warnedIrrevocable
            ) {
              warnedIrrevocable = true
              logger.warn(
                'Accepted an impersonation token without an isImpersonationActive hook: ' +
                  'ending the impersonation cannot revoke it before it expires. ' +
                  'Pass isImpersonationActive to createJwtAuthGuard().'
              )
            }
            if (
              candidate.fromQuery &&
              !warnedQueryToken &&
              !sseOnlyQueryToken(request)
            ) {
              warnedQueryToken = true
              logger.warn(
                'Accepted a session token from ?token= on a request that is not SSE ' +
                  '(no Accept: text/event-stream): tokens in URLs end up in access logs, ' +
                  'proxies and Referer headers. Restrict allowQueryToken to your SSE routes: ' +
                  'createJwtAuthGuard({ allowQueryToken: sseOnlyQueryToken }), or in a subclass ' +
                  'protected override allowQueryToken(request: RequestLike) { return sseOnlyQueryToken(request) }.'
              )
            }
            request.user = user
            return true
          }
        }
        if (candidate.fromBearer && options?.bearerFallthrough === false) {
          throw unauthorized('invalidToken')
        }
      }

      throw unauthorized('invalidToken')
    }

    protected override allowQueryToken(request: RequestLike): boolean {
      const allow = options?.allowQueryToken ?? true
      return typeof allow === 'function' ? allow(request) : allow
    }

    private async cachedVerdict(
      token: string,
      user: TUser,
      payload: MfJwtPayload,
      context: ExecutionContext
    ): Promise<boolean | string> {
      if (!(cacheTtl > 0)) return this.validateUser(user, payload, context)
      const key = createHash('sha256').update(token).digest('base64url')
      const hit = parseVerdict(await safely('get', () => verdicts.get(key)))
      if (hit !== undefined) return hit
      const verdict = await this.validateUser(user, payload, context)
      const userIds = [payload.id, payload.originalUserId].filter(
        (id): id is string => !!id
      )
      await safely('set', () =>
        verdicts.set(key, JSON.stringify(verdict), cacheTtl, userIds)
      )
      return verdict
    }

    private extractTokenCandidates(request: RequestLike): TokenCandidate[] {
      const candidates: TokenCandidate[] = []

      // Priority 1: Bearer token from Authorization header (API pattern)
      const authHeader = request.headers['authorization']
      if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        candidates.push({ token: authHeader.substring(7), salts: headerSalts, fromBearer: true })
      }

      // Priority 2: query param (SSE/EventSource cannot send custom headers)
      const queryToken = request.query?.['token']
      if (
        typeof queryToken === 'string' &&
        queryToken &&
        this.allowQueryToken(request)
      ) {
        candidates.push({ token: queryToken, salts: headerSalts, fromQuery: true })
      }

      // Priority 3: NextAuth cookies. NextAuth convention: the cookie NAME
      // is the salt (over HTTPS the name gains __Secure- and the salt
      // changes with it). Custom setups encode with one salt but serve the
      // cookie under another name — hence we try both the name AND the
      // configured salt.
      for (const name of cookieNames) {
        // Only a secure origin can set a __Secure- cookie; while it is present
        // (even expired/invalid), its plain twin, which any origin can plant,
        // is never a fallback
        const secureTwin = `__Secure-${name}`
        if (cookieNames.includes(secureTwin) && this.readCookie(request, secureTwin)) {
          continue
        }
        const token = this.readCookie(request, name)
        if (token) {
          candidates.push({ token, salts: [...new Set([name, salt])] })
        }
      }

      return candidates
    }

    /** Reads the cookie, reassembling chunks (`name.0`, `name.1`, …) if needed. */
    private readCookie(request: RequestLike, name: string): string | undefined {
      const cookies = request.cookies
      if (!cookies) return undefined
      if (cookies[name]) return cookies[name]

      let assembled = ''
      for (let i = 0; ; i++) {
        const chunk = cookies[`${name}.${i}`]
        if (chunk === undefined) break
        assembled += chunk
      }
      return assembled || undefined
    }
  }

  return JwtAuthGuard
}
