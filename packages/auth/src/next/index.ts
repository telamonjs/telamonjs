import { decodeSessionToken, type TokenConfig } from '../jwt'
import {
  idleLimit,
  resolveIdle,
  sessionState,
  stampSessionTimes,
  type SessionIdleOptions,
  type SessionIdleWebContext,
  type SessionTimes,
} from '../session'
import type { MfJwtPayload, RoleInfo } from '../types'

/**
 * Canonical claims the app's authorize() must return on the user object
 * so the callbacks can copy them into the token.
 */
export interface SessionClaims {
  id: string
  pessoaId?: string
  name?: string
  email: string
  role: RoleInfo
  roles?: RoleInfo[]
  permissions: string[]
  accessToken?: string
  refreshToken?: string
  /** Stable per-login session id, kept across cookie renewals */
  sid?: string
  /** Login time, epoch ms. Stamped by `jwt` at login — authorize() need not return it */
  authTime?: number
  /** When roles/permissions were computed, epoch ms. Stamped by `jwt` at login */
  accessAt?: number
}

/** Impersonation cookies read by the app (the package does not import next/headers). */
export interface ImpersonationCookies {
  /** Token issued by `createImpersonationToken` */
  token?: string
  /** Audit log id */
  logId?: string
}

export interface AuthCallbacksOptions {
  /**
   * Enables impersonation in the callbacks (opt-in). Reads the cookies in the app:
   *
   * ```ts
   * createAuthCallbacks({
   *   getImpersonationCookies: async () => {
   *     const c = await cookies()
   *     return {
   *       token: c.get('impersonation-token')?.value,
   *       logId: c.get('impersonation-log-id')?.value
   *     }
   *   },
   *   clearImpersonationCookies: async () => {
   *     const c = await cookies()
   *     c.delete('impersonation-token')
   *     c.delete('impersonation-log-id')
   *   }
   * })
   * ```
   */
  getImpersonationCookies?: () => Promise<
    ImpersonationCookies | null | undefined
  >
  /**
   * Called when an active impersonation ends because its token expired, is
   * invalid or was not started by this session's user. Optional.
   */
  clearImpersonationCookies?: () => Promise<void> | void
  /** secret/salt to decode the impersonation token. Default: env + v5 salt. */
  tokenConfig?: TokenConfig
  /**
   * The app's own claims, copied like the built-in ones: user → token at
   * login, token → `session.user`, and swapped for the target's on
   * impersonation (from `createImpersonationToken({ target: { claims } })`),
   * the actor's value coming back on stop/expiry. Type them on the session
   * with the usual `declare module 'next-auth'` augmentation.
   *
   * ```ts
   * createAuthCallbacks({ claims: ['tenantId'] })
   * ```
   */
  claims?: readonly string[]
  /**
   * Idle timeout: the session ends after `ms` without use. `jwt` stamps
   * `activeAt` (epoch ms) at sign-in, renews it when at least `touchEveryMs`
   * (default `60_000`) passed since the last stamp, and returns `null` once
   * more than `ms` passed, which makes next-auth clear the session cookie
   * (the same way a revoked session ends). An impersonation in progress has
   * its cookies cleared too (`clearImpersonationCookies`). A token without
   * `activeAt` (issued before idle was enabled) is not ended: it gets one
   * (with `missingActiveAt: 'authTime'`, it is ended once its login is older
   * than `ms`).
   *
   * `ms` may be a function of the token (`{ side: 'web', token }`), resolved
   * on every `jwt` call after sign-in, for a per-session limit.
   *
   * With `idle`, `jwt` resolves `null` for an ended session: return that
   * `null` from your own `jwt`. Pass the same object to
   * `createJwtAuthGuard({ idle })` so the API enforces it too.
   *
   * ```ts
   * createAuthCallbacks({ idle: { ms: 30 * 60_000 } })
   * ```
   */
  idle?: SessionIdleOptions<SessionIdleWebContext>
}

/**
 * Token field ↔ claim where the ACTOR's value is kept while impersonation
 * is active. `refreshToken` is left out on purpose: it stays the actor's,
 * which is what keeps the session refresh healthy.
 */
const IMPERSONATION_SWAP = {
  id: 'originalUserId',
  pessoaId: 'originalPessoaId',
  name: 'originalUserName',
  email: 'originalUserEmail',
  role: 'originalUserRole',
  roles: 'originalUserRoles',
  permissions: 'originalPermissions',
  accessToken: 'originalAccessToken',
  // when the actor's permissions above were computed: restored with them, so
  // a target-side refresh during impersonation cannot hide an actor change
  accessAt: 'originalAccessAt',
} as const

type MutableToken = Record<string, unknown>

/** Ends the impersonation: restores the actor's values and clears the claims. */
function restoreActor(token: MutableToken, claims: readonly string[]): void {
  if (token.originalUserId) {
    for (const [field, claim] of Object.entries(IMPERSONATION_SWAP)) {
      token[field] = token[claim]
    }
    // by the declared names, not the stored keys: an actor value that was
    // undefined is not in the cookie, and the target's must not survive
    const kept = (token.originalClaims ?? {}) as MutableToken
    for (const claim of claims) token[claim] = kept[claim]
  }
  for (const claim of Object.values(IMPERSONATION_SWAP)) delete token[claim]
  delete token.originalClaims
  delete token.impersonatedUserId
  delete token.impersonationLogId
  delete token.isImpersonating
}

async function applyImpersonation(
  token: MutableToken,
  options: AuthCallbacksOptions
): Promise<void> {
  // The expiry flag lives for EXACTLY one cycle: set below on restore,
  // read by `session` in the same pass, deleted here on the next pass.
  delete token.impersonationExpired

  const claims = options.claims ?? []
  const cookies = await options.getImpersonationCookies?.()
  const impersonationToken = cookies?.token
  const logId = cookies?.logId

  if (!impersonationToken || !logId) {
    // Cookie is gone (stop-impersonate) → back to the actor, silently.
    if (token.impersonatedUserId) restoreActor(token, claims)
    return
  }

  const decoded = await decodeSessionToken(
    impersonationToken,
    options.tokenConfig
  )
  // Only a real impersonation token (with its own log id) started by THIS
  // session's actor counts: a cookie left behind never applies to another user
  const actorId = token.originalUserId ?? token.id
  const payload =
    decoded?.impersonatedUserId &&
    decoded.impersonationLogId &&
    decoded.originalUserId &&
    decoded.originalUserId === actorId
      ? decoded
      : null

  if (!payload) {
    // Expired/invalid/not ours. Orphan cookie with no active impersonation: ignore.
    if (!token.impersonatedUserId) return
    restoreActor(token, claims)
    token.impersonationExpired = true
    await options.clearImpersonationCookies?.()
    return
  }

  if (!token.originalUserId) {
    for (const [field, claim] of Object.entries(IMPERSONATION_SWAP)) {
      token[claim] = token[field]
    }
    if (claims.length) {
      token.originalClaims = Object.fromEntries(
        claims.map((claim) => [claim, token[claim]])
      )
    }
  }

  // the target's value, or none: the actor's never leaks into the impersonation
  for (const claim of claims) token[claim] = payload[claim]
  token.id = payload.id
  token.pessoaId = payload.pessoaId
  token.name = payload.name
  token.email = payload.email
  token.role = payload.role
  token.roles = payload.roles ?? (payload.role ? [payload.role] : [])
  token.permissions = payload.permissions ?? []
  // The impersonation token IS the API credential. Without swapping the
  // accessToken the impersonation is merely cosmetic: the UI shows the target
  // while API calls keep going out with the admin's credential.
  token.accessToken = payload.accessToken ?? impersonationToken
  token.impersonatedUserId = payload.id
  token.impersonationLogId = payload.impersonationLogId
  token.isImpersonating = true
}

type JwtArgs = { token: Record<string, unknown>; user?: unknown }
// Generic over the app's session type (next-auth's `Session` is an interface
// without an index signature), so `base.session` plugs straight into
// `callbacks.session` and keeps fields like `expires`.
type SessionArgs<S> = { session: S; token: Record<string, unknown> }

/** What `session` adds on top of the app's session object. */
export interface SessionExtras {
  user: Record<string, unknown> & {
    id?: string
    pessoaId?: string
    role?: RoleInfo
    roles: RoleInfo[]
    permissions?: string[]
    accessToken?: string
    refreshToken?: string
  }
  isImpersonating: boolean
  impersonationLogId?: string
  impersonationExpired: boolean
  originalUser?: {
    id: string
    name?: string
    email?: string
    role?: RoleInfo
    roles: RoleInfo[]
  }
}

/** What `createAuthCallbacks` returns; `TJwt` is what `jwt` resolves. */
export interface AuthCallbacks<TJwt> {
  jwt(args: JwtArgs): Promise<TJwt>
  session<S extends { user?: object | null }>(
    args: SessionArgs<S>
  ): S & SessionExtras
}

/**
 * jwt/session callbacks with the canonical claim-copy of the session
 * contract (id, role, roles[], permissions, impersonation), plus the app's
 * own claims named in `claims`.
 *
 * When `getImpersonationCookies` is passed, `jwt` also applies/ends
 * impersonation (swaps id/role/permissions **and accessToken** for the
 * target's, restoring everything on stop/expiry). Without that option the
 * behavior is exactly as before. The app composes on top for its own logic
 * (sliding window etc.):
 *
 * ```ts
 * const base = createAuthCallbacks()
 * callbacks: {
 *   jwt: async (args) => { const token = await base.jwt(args); ...; return token },
 *   session: base.session
 * }
 * ```
 */
// ponytail: overloads keep `jwt` non-null for apps without `idle` (no type break
// for composers); with `idle`, or options typed loosely, it may resolve null.
export function createAuthCallbacks(
  options?: AuthCallbacksOptions & { idle?: undefined }
): AuthCallbacks<Record<string, unknown>>
/**
 * jwt/session callbacks with an idle timeout: `jwt` resolves `null` once the
 * session idles out (see `AuthCallbacksOptions.idle`); return that `null`.
 */
// eslint-disable-next-line no-redeclare -- TS overload signature (the base rule does not know TS overloads)
export function createAuthCallbacks(
  options: AuthCallbacksOptions & { idle: SessionIdleOptions<SessionIdleWebContext> }
): AuthCallbacks<Record<string, unknown> | null>
/** jwt/session callbacks; `jwt` may resolve `null` when the options carry `idle`. */
// eslint-disable-next-line no-redeclare -- TS overload signature
export function createAuthCallbacks(
  options?: AuthCallbacksOptions
): AuthCallbacks<Record<string, unknown> | null>
// eslint-disable-next-line no-redeclare -- TS overload implementation
export function createAuthCallbacks(
  options: AuthCallbacksOptions = {}
): AuthCallbacks<Record<string, unknown> | null> {
  const idle = options.idle && resolveIdle(options.idle, 'createAuthCallbacks')
  return {
    async jwt({ token, user }: JwtArgs): Promise<Record<string, unknown> | null> {
      const now = Date.now()
      if (idle && !user) {
        const idleMs = await idleLimit(idle, { side: 'web', token })
        const marks = { idleMs, missingActiveAt: idle.missingActiveAt }
        if (sessionState(token as SessionTimes, marks, now) === 'idle') {
          // a live impersonation cookie would apply again at the actor's next sign-in
          if (token.impersonatedUserId) await options.clearImpersonationCookies?.()
          // ends the session like a revoked one: next-auth clears the session cookie
          return null
        }
        if (
          typeof token.activeAt !== 'number' ||
          now - token.activeAt >= idle.touchEveryMs
        ) {
          token.activeAt = now
        }
      }
      if (user) {
        const u = user as Partial<SessionClaims>
        token.id = u.id
        token.pessoaId = u.pessoaId
        token.name = u.name
        token.email = u.email
        token.role = u.role
        token.roles = u.roles || (u.role ? [u.role] : [])
        token.permissions = u.permissions
        token.accessToken = u.accessToken
        token.refreshToken = u.refreshToken
        // stable across renewals (NextAuth rotates jti on every encode)
        if (u.sid) token.sid = u.sid
        for (const claim of options.claims ?? []) {
          token[claim] = (user as Record<string, unknown>)[claim]
        }
        // only at a real login — renewals and impersonation swaps keep the times
        stampSessionTimes(token, now)
        if (idle) token.activeAt = now
      }
      if (options.getImpersonationCookies) {
        await applyImpersonation(token, options)
      }
      return token
    },

    session<S extends { user?: object | null }>({
      session,
      token,
    }: SessionArgs<S>): S & SessionExtras {
      const t = token as Partial<MfJwtPayload> &
        Pick<SessionClaims, 'accessToken' | 'refreshToken'> &
        Record<string, unknown>
      const extras: SessionExtras = {
        user: {
          ...(session.user as Record<string, unknown> | null | undefined),
          ...Object.fromEntries(
            (options.claims ?? []).map((claim) => [claim, t[claim]])
          ),
          id: t.id,
          pessoaId: t.pessoaId,
          role: t.role,
          roles: t.roles || (t.role ? [t.role] : []),
          permissions: t.permissions,
          accessToken: t.accessToken,
          refreshToken: t.refreshToken,
        },
        isImpersonating: !!t.impersonatedUserId,
        impersonationLogId: t.impersonationLogId,
        // true for ONE pass, right after the impersonation expires (toast)
        impersonationExpired: !!t.impersonationExpired,
        originalUser: t.originalUserId
          ? {
              id: t.originalUserId,
              name: t.originalUserName,
              email: t.originalUserEmail,
              role: t.originalUserRole,
              roles:
                t.originalUserRoles ||
                (t.originalUserRole ? [t.originalUserRole] : []),
            }
          : undefined,
      }
      return { ...session, ...extras }
    },
  }
}

export type { MfJwtPayload, RoleInfo } from '../types'
