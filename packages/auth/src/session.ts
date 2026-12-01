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
}

/**
 * - `revoked`: the session must end (sign out / 401)
 * - `idle`: the session must end, unused for longer than `idleMs` (sign out / 401)
 * - `stale`: the session is valid, but its roles/permissions must be recomputed
 * - `fresh`: the token is up to date
 */
export type SessionState = 'revoked' | 'idle' | 'stale' | 'fresh'

/**
 * Idle timeout, the same object on both halves: `createAuthCallbacks({ idle })`
 * on the web and `createJwtAuthGuard({ idle })` on the API.
 */
export interface SessionIdleOptions {
  /** The session ends after this many ms without use */
  ms: number
  /**
   * The web renews `activeAt` at most this often, in ms (default `60_000`),
   * so the token is not rewritten on every request. Must be less than `ms`.
   * The API accepts a token up to `ms + touchEveryMs` after its `activeAt`:
   * the last activity can be that much newer than the stamp.
   */
  touchEveryMs?: number
}

/** Validated idle options with defaults. Throws on a configuration that could never renew in time. */
export function resolveIdle(
  idle: SessionIdleOptions,
  owner: string
): Required<SessionIdleOptions> {
  const { ms, touchEveryMs = 60_000 } = idle
  if (!(ms > 0) || !(touchEveryMs >= 0) || touchEveryMs >= ms) {
    throw new Error(
      `${owner}: idle.ms must be > 0 and idle.touchEveryMs (default 60000) less than idle.ms`
    )
  }
  return { ms, touchEveryMs }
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
 * `activeAt` is never `idle`: tokens issued before the app enabled idle, and
 * tokens minted outside the web (impersonation, server-side login), carry
 * none.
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
  if (
    marks.idleMs != null &&
    typeof token.activeAt === 'number' &&
    now - token.activeAt > marks.idleMs
  ) {
    return 'idle'
  }
  const accessChangedAt = toMs(marks.accessChangedAt)
  if (accessChangedAt !== null && accessChangedAt > (token.accessAt ?? 0)) {
    return 'stale'
  }
  return 'fresh'
}
