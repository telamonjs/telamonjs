/**
 * Session freshness, revocation & idle timeout — pure, isomorphic, DB-agnostic.
 *
 * Roles/permissions are materialized in the session token, so a change in the
 * database only reaches the token at the next login, and a token cannot be
 * revoked by itself. The app keeps two per-user timestamps (e.g.
 * `accessChangedAt`, `sessionsRevokedAt`) and compares them with the times
 * stamped into the token at login; these helpers do the comparison. The idle
 * timeout compares the token's `activeAt` (renewed by the web while the user
 * is active) with the clock.
 */

import type { MfJwtPayload } from './types'

/** Login/claims/activity times stamped into the session token. */
export interface SessionTimes {
  /** Login time, epoch ms */
  authTime?: number
  /** When roles/permissions in the token were computed, epoch ms */
  accessAt?: number
  /**
   * Last activity, epoch ms. Stamped and renewed by
   * `createAuthCallbacks({ idle })`; absent while idle is not enabled.
   */
  activeAt?: number
}

/** Per-user marks the app stores. `null`/`undefined` mean "nothing changed". */
export interface SessionMarks {
  /** Every session that logged in before this instant is revoked */
  revokedAt?: Date | number | null
  /** Roles/permissions changed at this instant */
  accessChangedAt?: Date | number | null
  /**
   * Idle timeout, ms: the session is `idle` once more than this passed since
   * the token's `activeAt`. `null`/`undefined` disable the check.
   */
  idleMs?: number | null
  /**
   * How a token without `activeAt` is measured for `idleMs`. `'active'`
   * (default): it is never `idle`. `'authTime'`: it is measured from its
   * `authTime` (a token without either is never `idle`).
   */
  missingActiveAt?: 'active' | 'authTime'
}

/**
 * - `revoked`: the session must end (sign out / 401)
 * - `idle`: the session must end, unused for longer than `idleMs` (sign out / 401)
 * - `stale`: the session is valid, but its roles/permissions must be recomputed
 * - `fresh`: the token is up to date
 */
export type SessionState = 'revoked' | 'idle' | 'stale' | 'fresh'

/** What a function `idle.ms` receives on the web, in the `jwt` callback. */
export interface SessionIdleWebContext {
  side: 'web'
  /** The session token as `jwt` receives it, the app's own `claims` included */
  token: Partial<MfJwtPayload>
}

/** What a function `idle.ms` receives on the API, in the guard. */
export interface SessionIdleApiContext<TUser = unknown> {
  side: 'api'
  /** The decoded session token */
  token: MfJwtPayload
  /** What `resolveUser` returned for it (the guard's `TUser`) */
  user: TUser
}

/** Either half's context: a function typed with it fits both halves. */
export type SessionIdleContext = SessionIdleWebContext | SessionIdleApiContext

/**
 * Idle timeout, the same object on both halves: `createAuthCallbacks({ idle })`
 * on the web and `createJwtAuthGuard({ idle })` on the API.
 */
export interface SessionIdleOptions<TContext = SessionIdleContext> {
  /**
   * The session ends after this many ms without use. A function resolves it
   * per session (a per-tenant setting): it runs on every `jwt` call on the web
   * (not at sign-in) and on every authenticated request on the API, so cache
   * it yourself if it reads a database. `null`/`undefined` means no idle limit
   * for that session. A result that is not a number above `touchEveryMs`
   * (`0`, negative, `NaN`, too low) is raised to `touchEveryMs`, the shortest
   * limit the renewal can honor.
   */
  ms:
    | number
    | ((
        context: TContext
      ) => number | null | undefined | Promise<number | null | undefined>)
  /**
   * The web renews `activeAt` at most this often, in ms (default `60_000`),
   * so the token is not rewritten on every request. Must be less than a
   * numeric `ms`. The API accepts a token up to `ms + touchEveryMs` after its
   * `activeAt`: the last activity can be that much newer than the stamp.
   */
  touchEveryMs?: number
  /**
   * A token without `activeAt` (issued before idle was enabled, or minted
   * outside the web, such as impersonation tokens): `'active'` (default)
   * never ends it for idleness, `'authTime'` measures it from its login time.
   */
  missingActiveAt?: 'active' | 'authTime'
}

/** Validated idle options with defaults. Throws on a configuration that could never renew in time. */
export function resolveIdle<TContext>(
  idle: SessionIdleOptions<TContext>,
  owner: string
): Required<SessionIdleOptions<TContext>> {
  const { ms, touchEveryMs = 60_000, missingActiveAt = 'active' } = idle
  if (
    !(touchEveryMs >= 0) ||
    (typeof ms === 'number' && (!(ms > 0) || touchEveryMs >= ms))
  ) {
    throw new Error(
      `${owner}: idle.ms must be > 0 and idle.touchEveryMs (default 60000) >= 0 and less than idle.ms`
    )
  }
  return { ms, touchEveryMs, missingActiveAt }
}

/**
 * The idle limit of one session, in ms, or `null` for none: a numeric `ms`
 * as is, a function's result raised to `touchEveryMs` (never thrown: a bad
 * per-tenant value must not fail every request).
 */
export async function idleLimit<TContext>(
  idle: Required<SessionIdleOptions<TContext>>,
  context: TContext
): Promise<number | null> {
  if (typeof idle.ms === 'number') return idle.ms
  const ms = await idle.ms(context)
  if (ms == null) return null
  return ms > idle.touchEveryMs ? ms : idle.touchEveryMs
}

/** Stamps `authTime` and `accessAt` (epoch ms). Mutates and returns the token. */
export function stampSessionTimes<T extends object>(
  token: T,
  now: number = Date.now()
): T & Required<Pick<SessionTimes, 'authTime' | 'accessAt'>> {
  return Object.assign(token, { authTime: now, accessAt: now })
}

function toMs(mark: Date | number | null | undefined): number | null {
  if (mark == null) return null
  return typeof mark === 'number' ? mark : mark.getTime()
}

/**
 * Compares the token's times with the user's marks and the clock.
 *
 * Precedence: `revoked` > `idle` > `stale` > `fresh`. `revoked` and `idle`
 * both end the session, the explicit revocation is reported first; a session
 * that must end is never reported `stale`.
 *
 * A missing `authTime`/`accessAt` counts as 0, so tokens issued before
 * adoption are caught by the next revocation/access change. A missing
 * `activeAt` is never `idle` unless `marks.missingActiveAt` is `'authTime'`:
 * tokens issued before the app enabled idle, and tokens minted outside the
 * web (impersonation, server-side login), carry none.
 *
 * @param now epoch ms, default `Date.now()`
 */
export function sessionState(
  token: SessionTimes,
  marks: SessionMarks,
  now: number = Date.now()
): SessionState {
  const revokedAt = toMs(marks.revokedAt)
  if (revokedAt !== null && revokedAt > (token.authTime ?? 0)) return 'revoked'
  const activeAt =
    typeof token.activeAt === 'number'
      ? token.activeAt
      : marks.missingActiveAt === 'authTime'
        ? token.authTime
        : undefined
  if (
    marks.idleMs != null &&
    typeof activeAt === 'number' &&
    now - activeAt > marks.idleMs
  ) {
    return 'idle'
  }
  const accessChangedAt = toMs(marks.accessChangedAt)
  if (accessChangedAt !== null && accessChangedAt > (token.accessAt ?? 0)) {
    return 'stale'
  }
  return 'fresh'
}
