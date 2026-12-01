import { describe, it, expect, expectTypeOf, vi, beforeEach, afterEach } from 'vitest'
import {
  createAuthCallbacks,
  type AuthCallbacksOptions,
  type ImpersonationCookies,
} from './index'
import { createImpersonationToken } from '../impersonation'
import { encodeSessionToken } from '../jwt'
import type {
  SessionIdleContext,
  SessionIdleOptions,
  SessionIdleWebContext,
} from '../index'

const SECRET = 'test-secret-with-at-least-32-characters!!'
const tokenConfig = { secret: SECRET }

const actorRole = { id: 'r9', code: 'superadmin', name: 'SuperAdmin' }
const targetRole = { id: 'r1', code: 'agente', name: 'Agente' }

/** The logged-in actor's token, as `jwt` leaves it after login. */
function actorToken(): Record<string, unknown> {
  return {
    id: 'admin-1',
    pessoaId: 'p-admin',
    name: 'Admin',
    email: 'admin@b.c',
    role: actorRole,
    roles: [actorRole],
    permissions: ['admin.impersonate'],
    accessToken: 'ACTOR_ACCESS',
    refreshToken: 'ACTOR_REFRESH',
  }
}

const target = {
  id: 'u1',
  pessoaId: 'p1',
  name: 'Alvo',
  email: 'alvo@b.c',
  role: targetRole,
  permissions: ['produtos.read'],
}

async function impersonationToken(maxAge?: number, actorId = 'admin-1') {
  return createImpersonationToken(
    {
      target,
      actor: {
        id: actorId,
        name: 'Admin',
        email: 'admin@b.c',
        role: actorRole,
      },
      logId: 'log-1',
      maxAge,
    },
    tokenConfig
  )
}

/** Callbacks with a mutable "cookie jar" in place of next/headers. */
function setup(jar: ImpersonationCookies) {
  const callbacks = createAuthCallbacks({
    tokenConfig,
    getImpersonationCookies: async () => jar,
    clearImpersonationCookies: () => {
      delete jar.token
      delete jar.logId
    },
  })
  return {
    jar,
    jwt: (token: Record<string, unknown>, user?: unknown) =>
      callbacks.jwt({ token, user }),
    session: (token: Record<string, unknown>) =>
      callbacks.session({ session: { user: {} }, token }),
  }
}

describe('createAuthCallbacks — backwards compatibility', () => {
  it('without impersonation config, jwt does not touch the token', async () => {
    const base = createAuthCallbacks()
    const token = { ...actorToken(), impersonatedUserId: 'u1' }
    expect(await base.jwt({ token })).toEqual(token)
  })

  it('copies the user claims on login (2.0 behavior)', async () => {
    const base = createAuthCallbacks()
    const token = await base.jwt({
      token: {},
      user: {
        id: 'admin-1',
        email: 'admin@b.c',
        role: actorRole,
        permissions: ['x'],
        accessToken: 'A',
      },
    })
    expect(token.roles).toEqual([actorRole])
    expect(token.accessToken).toBe('A')
  })

  it('keeps the login sid on the token and across renewals', async () => {
    const base = createAuthCallbacks()
    const user = {
      id: 'u',
      email: 'u@b.c',
      role: actorRole,
      permissions: [],
      sid: 'login-1',
    }
    const token = await base.jwt({ token: {}, user })
    expect(token.sid).toBe('login-1')
    // renewal: no user, token carries over
    expect((await base.jwt({ token })).sid).toBe('login-1')
  })

  it('session without impersonation: flags false, originalUser undefined', () => {
    const s = createAuthCallbacks().session({
      session: { user: {} },
      token: actorToken(),
    })
    expect(s.isImpersonating).toBe(false)
    expect(s.impersonationExpired).toBe(false)
    expect(s.originalUser).toBeUndefined()
  })
})

describe('createAuthCallbacks — session times', () => {
  const user = {
    id: 'u',
    email: 'u@b.c',
    role: actorRole,
    permissions: [],
  }

  it('login stamps authTime and accessAt with the same instant', async () => {
    const before = Date.now()
    const token = await createAuthCallbacks().jwt({ token: {}, user })
    expect(token.authTime).toBeGreaterThanOrEqual(before)
    expect(token.accessAt).toBe(token.authTime)
  })

  it('a renewal (no user) does not restamp', async () => {
    const base = createAuthCallbacks()
    const token = await base.jwt({
      token: { ...actorToken(), authTime: 1, accessAt: 2 },
    })
    expect(token.authTime).toBe(1)
    expect(token.accessAt).toBe(2)
  })

  it('starting impersonation does not restamp', async () => {
    const { jwt } = setup({ token: await impersonationToken(), logId: 'log-1' })
    const token = await jwt({ ...actorToken(), authTime: 1, accessAt: 2 })
    expect(token.isImpersonating).toBe(true)
    expect(token.authTime).toBe(1)
    expect(token.accessAt).toBe(2)
  })

  it("stopping restores the actor's accessAt with the actor's permissions", async () => {
    const ctx = setup({ token: await impersonationToken(), logId: 'log-1' })
    const impersonated = await ctx.jwt({ ...actorToken(), authTime: 1, accessAt: 2 })
    // the app refreshed the target's claims while impersonating
    impersonated.accessAt = 999
    delete ctx.jar.token
    const restored = await ctx.jwt(impersonated)
    expect(restored.permissions).toEqual(['admin.impersonate'])
    expect(restored.accessAt).toBe(2)
    expect(restored.authTime).toBe(1)
  })
})

describe('createAuthCallbacks — impersonation', () => {
  it('swaps identity AND accessToken; refreshToken remains the actor one', async () => {
    const impToken = await impersonationToken()
    const { jwt, session } = setup({ token: impToken, logId: 'log-1' })

    const token = await jwt(actorToken())

    expect(token.id).toBe('u1')
    expect(token.pessoaId).toBe('p1')
    expect(token.email).toBe('alvo@b.c')
    expect(token.role).toEqual(targetRole)
    expect(token.permissions).toEqual(['produtos.read'])
    // the central point: the API credential becomes the target's
    expect(token.accessToken).toBe(impToken)
    expect(token.refreshToken).toBe('ACTOR_REFRESH')

    // actor preserved
    expect(token.originalUserId).toBe('admin-1')
    expect(token.originalAccessToken).toBe('ACTOR_ACCESS')
    expect(token.impersonationLogId).toBe('log-1')

    const s = session(token)
    expect(s.isImpersonating).toBe(true)
    expect(s.user.accessToken).toBe(impToken)
    expect(s.originalUser).toMatchObject({ id: 'admin-1', roles: [actorRole] })
  })

  it('repeated passes do not overwrite the stored actor', async () => {
    const { jwt } = setup({ token: await impersonationToken(), logId: 'log-1' })
    const token = await jwt(await jwt(actorToken()))
    expect(token.originalUserId).toBe('admin-1')
    expect(token.originalAccessToken).toBe('ACTOR_ACCESS')
  })

  it('removed cookie (stop-impersonate) restores everything, accessToken included', async () => {
    const ctx = setup({ token: await impersonationToken(), logId: 'log-1' })
    const impersonated = await ctx.jwt(actorToken())
    expect(impersonated.accessToken).not.toBe('ACTOR_ACCESS')

    delete ctx.jar.token
    delete ctx.jar.logId
    const token = await ctx.jwt(impersonated)

    expect(token).toEqual(actorToken())
    const s = ctx.session(token)
    expect(s.isImpersonating).toBe(false)
    expect(s.impersonationExpired).toBe(false)
  })

  it('expired: restores, clears cookies, and the flag lives exactly one cycle', async () => {
    const ctx = setup({ token: await impersonationToken(), logId: 'log-1' })
    const impersonated = await ctx.jwt(actorToken())

    // expired token in place of the valid one
    ctx.jar.token = await impersonationToken(-60)
    const restored = await ctx.jwt(impersonated)

    expect(restored.id).toBe('admin-1')
    expect(restored.accessToken).toBe('ACTOR_ACCESS')
    expect(restored.originalUserId).toBeUndefined()
    expect(ctx.jar.token).toBeUndefined() // clearImpersonationCookies ran
    expect(ctx.session(restored).impersonationExpired).toBe(true)

    // next pass: flag cleared (the toast does not repeat forever)
    const next = await ctx.jwt(restored)
    expect(ctx.session(next).impersonationExpired).toBe(false)
    expect(next).toEqual(actorToken())
  })

  it("another user's login does not inherit the actor's leftover impersonation cookie", async () => {
    const { jwt, session } = setup({
      token: await impersonationToken(),
      logId: 'log-1',
    })
    const token = await jwt(
      {},
      { id: 'low-b', email: 'b@b.c', role: targetRole, permissions: [] }
    )
    expect(token.id).toBe('low-b')
    expect(token.permissions).toEqual([])
    expect(token.impersonatedUserId).toBeUndefined()
    expect(token.originalUserId).toBeUndefined()
    expect(session(token).isImpersonating).toBe(false)
  })

  it('a plain session token in the impersonation cookie is not applied', async () => {
    const plain = await encodeSessionToken(
      { ...target, id: 'u-d', permissions: ['finance.write'] },
      tokenConfig
    )
    const { jwt } = setup({ token: plain, logId: 'client-chosen-log' })
    expect(await jwt(actorToken())).toEqual(actorToken())
  })

  it('an impersonation token without its own log id is not applied', async () => {
    const logless = await encodeSessionToken(
      { ...target, impersonatedUserId: 'u1', originalUserId: 'admin-1' },
      tokenConfig
    )
    const { jwt } = setup({ token: logless, logId: 'active-log' })
    expect(await jwt(actorToken())).toEqual(actorToken())
  })

  it("a cookie swapped for another actor's token ends the impersonation", async () => {
    const ctx = setup({ token: await impersonationToken(), logId: 'log-1' })
    const impersonated = await ctx.jwt(actorToken())
    ctx.jar.token = await impersonationToken(undefined, 'admin-2')
    const restored = await ctx.jwt(impersonated)
    expect(restored.id).toBe('admin-1')
    expect(restored.accessToken).toBe('ACTOR_ACCESS')
    expect(restored.impersonatedUserId).toBeUndefined()
    expect(ctx.jar.token).toBeUndefined() // clearImpersonationCookies ran
  })

  it('invalid orphan cookie with no active impersonation is ignored', async () => {
    const ctx = setup({ token: 'lixo', logId: 'log-1' })
    const token = await ctx.jwt(actorToken())
    expect(token).toEqual(actorToken())
    expect(ctx.session(token).impersonationExpired).toBe(false)
  })
})

describe('session callback typing', () => {
  // next-auth's Session/DefaultSession are interfaces without an index
  // signature; `base.session` must plug into `callbacks.session` as-is.
  interface AppSession {
    user?: { name?: string | null; email?: string | null }
    expires: string
  }
  type NextAuthSessionCallback = (params: {
    session: AppSession
    token: Record<string, unknown>
  }) => AppSession

  it('is assignable to a next-auth style session callback and keeps expires', () => {
    const callback: NextAuthSessionCallback = createAuthCallbacks().session
    const out = callback({
      session: { user: { name: 'Ana' }, expires: '2030-01-01' },
      token: { id: 'u1', permissions: ['a'] },
    })
    expect(out.expires).toBe('2030-01-01')
    expect(out.user).toMatchObject({ name: 'Ana', id: 'u1', permissions: ['a'] })
  })
})

describe('createAuthCallbacks — extra claims', () => {
  const user = {
    id: 'admin-1',
    email: 'admin@b.c',
    role: actorRole,
    permissions: ['admin.impersonate'],
    tenantId: 't-admin',
  }

  async function claimsToken(targetTenant?: string) {
    return createImpersonationToken(
      {
        target: { ...target, claims: { tenantId: targetTenant } },
        actor: { id: 'admin-1', email: 'admin@b.c', role: actorRole },
        logId: 'log-1',
      },
      tokenConfig
    )
  }

  function claimsSetup(jar: ImpersonationCookies) {
    return createAuthCallbacks({
      tokenConfig,
      claims: ['tenantId'],
      getImpersonationCookies: async () => jar,
    })
  }

  it('copies a declared claim user → token → session', async () => {
    const base = createAuthCallbacks({ claims: ['tenantId'] })
    const token = await base.jwt({ token: {}, user })
    expect(token.tenantId).toBe('t-admin')
    const s = base.session({ session: { user: {} }, token })
    expect(s.user.tenantId).toBe('t-admin')
  })

  it('an undeclared claim is not copied (no option, same behavior)', async () => {
    const base = createAuthCallbacks()
    const token = await base.jwt({ token: {}, user })
    expect(token).not.toHaveProperty('tenantId')
    const s = base.session({ session: { user: {} }, token })
    expect(s.user).not.toHaveProperty('tenantId')
  })

  it("impersonation swaps the claim for the target's and restores it on stop", async () => {
    const jar: ImpersonationCookies = {
      token: await claimsToken('t-target'),
      logId: 'log-1',
    }
    const base = claimsSetup(jar)
    const login = await base.jwt({ token: {}, user })

    const impersonated = await base.jwt({ token: login })
    expect(impersonated.tenantId).toBe('t-target')
    const s = base.session({ session: { user: {} }, token: impersonated })
    expect(s.user.tenantId).toBe('t-target')

    delete jar.token
    const restored = await base.jwt({ token: impersonated })
    expect(restored.tenantId).toBe('t-admin')
    expect(restored).not.toHaveProperty('originalClaims')
  })

  it("a target without the claim does not keep the actor's value", async () => {
    const jar: ImpersonationCookies = {
      token: await claimsToken(),
      logId: 'log-1',
    }
    const base = claimsSetup(jar)
    const login = await base.jwt({ token: {}, user })
    const impersonated = await base.jwt({ token: login })
    expect(impersonated.tenantId).toBeUndefined()
  })

  it("an actor without the claim gets none back after the target's", async () => {
    const jar: ImpersonationCookies = {
      token: await claimsToken('t-target'),
      logId: 'log-1',
    }
    const base = claimsSetup(jar)
    const { tenantId: _omit, ...noTenant } = user
    const login = await base.jwt({ token: {}, user: noTenant })
    // round-trip through JSON, as the cookie does (undefined is dropped)
    const impersonated = JSON.parse(
      JSON.stringify(await base.jwt({ token: login }))
    ) as Record<string, unknown>
    delete jar.token
    const restored = await base.jwt({ token: impersonated })
    expect(restored.tenantId).toBeUndefined()
  })
})

describe('createAuthCallbacks — idle timeout', () => {
  const MIN = 60_000
  const user = { id: 'u', email: 'u@b.c', role: actorRole, permissions: [] }
  const T0 = 1_700_000_000_000

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(T0)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('sign-in stamps activeAt (epoch ms, like authTime)', async () => {
    const base = createAuthCallbacks({ idle: { ms: 30 * MIN } })
    const token = await base.jwt({ token: {}, user })
    expect(token?.activeAt).toBe(T0)
    expect(token?.authTime).toBe(T0)
  })

  it('without the idle option activeAt is never written', async () => {
    const token = await createAuthCallbacks().jwt({ token: {}, user })
    expect(token).not.toHaveProperty('activeAt')
  })

  it('renews activeAt at most once per touchEveryMs (default 60s)', async () => {
    const base = createAuthCallbacks({ idle: { ms: 30 * MIN } })
    const token = await base.jwt({ token: {}, user })

    vi.setSystemTime(T0 + MIN - 1)
    expect((await base.jwt({ token: token! }))?.activeAt).toBe(T0)

    vi.setSystemTime(T0 + MIN)
    expect((await base.jwt({ token: token! }))?.activeAt).toBe(T0 + MIN)
  })

  it('touchEveryMs is configurable', async () => {
    const base = createAuthCallbacks({ idle: { ms: 30 * MIN, touchEveryMs: 5 * MIN } })
    const token = { ...actorToken(), activeAt: T0 }
    vi.setSystemTime(T0 + 4 * MIN)
    expect((await base.jwt({ token }))?.activeAt).toBe(T0)
    vi.setSystemTime(T0 + 5 * MIN)
    expect((await base.jwt({ token }))?.activeAt).toBe(T0 + 5 * MIN)
  })

  it('more than ms without use → null (next-auth clears the session cookie)', async () => {
    const base = createAuthCallbacks({ idle: { ms: 30 * MIN } })
    vi.setSystemTime(T0 + 30 * MIN)
    expect(await base.jwt({ token: { ...actorToken(), activeAt: T0 } })).not.toBeNull()
    vi.setSystemTime(T0 + 30 * MIN + 1)
    expect(await base.jwt({ token: { ...actorToken(), activeAt: T0 } })).toBeNull()
  })

  it('a token without activeAt (issued before idle was enabled) is kept and starts being tracked', async () => {
    const base = createAuthCallbacks({ idle: { ms: 30 * MIN } })
    const token = await base.jwt({ token: actorToken() })
    expect(token).not.toBeNull()
    expect(token?.activeAt).toBe(T0)
  })

  it('a sign-in over an idle token is a new session, not an idle one', async () => {
    const base = createAuthCallbacks({ idle: { ms: 30 * MIN } })
    const token = await base.jwt({ token: { activeAt: T0 - 60 * MIN }, user })
    expect(token?.activeAt).toBe(T0)
  })

  it('jwt is typed nullable only when idle may be on', () => {
    type Resolved<T> = T extends { jwt: (...args: never[]) => Promise<infer R> } ? R : never
    const plain = createAuthCallbacks({ claims: ['tenantId'] })
    expectTypeOf<Resolved<typeof plain>>().toEqualTypeOf<Record<string, unknown>>()
    const withIdle = createAuthCallbacks({ idle: { ms: 30 * MIN } })
    expectTypeOf<Resolved<typeof withIdle>>().toEqualTypeOf<Record<string, unknown> | null>()
    // options typed loosely may carry idle at runtime
    const loose: AuthCallbacksOptions = {}
    const fromLoose = createAuthCallbacks(loose)
    expectTypeOf<Resolved<typeof fromLoose>>().toEqualTypeOf<Record<string, unknown> | null>()
  })

  it('rejects a configuration that could never renew in time', () => {
    expect(() => createAuthCallbacks({ idle: { ms: 0 } })).toThrow()
    expect(() => createAuthCallbacks({ idle: { ms: MIN, touchEveryMs: MIN } })).toThrow()
  })

  describe('ms as a function (per session)', () => {
    const tenantToken = (activeAt: number) => ({ ...actorToken(), tenantId: 't1', activeAt })

    it('receives the token and ends the session past the value it returns', async () => {
      const ms = vi.fn(({ token }: SessionIdleWebContext) =>
        token.tenantId === 't1' ? 10 * MIN : 30 * MIN
      )
      const base = createAuthCallbacks({ idle: { ms } })
      vi.setSystemTime(T0 + 10 * MIN)
      expect(await base.jwt({ token: tenantToken(T0) })).not.toBeNull()
      vi.setSystemTime(T0 + 10 * MIN + 1)
      expect(await base.jwt({ token: tenantToken(T0) })).toBeNull()
      expect(ms).toHaveBeenLastCalledWith({
        side: 'web',
        token: expect.objectContaining({ tenantId: 't1' }),
      })
    })

    it('null or undefined means no idle limit for that session, activeAt still renewed', async () => {
      for (const value of [null, undefined]) {
        const base = createAuthCallbacks({ idle: { ms: () => value } })
        vi.setSystemTime(T0 + 24 * 60 * MIN)
        const token = await base.jwt({ token: tenantToken(T0) })
        expect(token).not.toBeNull()
        expect(token?.activeAt).toBe(T0 + 24 * 60 * MIN)
        vi.setSystemTime(T0)
      }
    })

    it('may resolve asynchronously', async () => {
      const base = createAuthCallbacks({ idle: { ms: async () => 10 * MIN } })
      vi.setSystemTime(T0 + 11 * MIN)
      expect(await base.jwt({ token: tenantToken(T0) })).toBeNull()
    })

    it('is not called at sign-in (a new session is never idle)', async () => {
      const ms = vi.fn(() => MIN)
      const base = createAuthCallbacks({ idle: { ms } })
      const token = await base.jwt({ token: {}, user })
      expect(token?.activeAt).toBe(T0)
      expect(ms).not.toHaveBeenCalled()
    })

    it('a value at or below touchEveryMs (or not a number) is raised to touchEveryMs, never thrown', async () => {
      for (const value of [10_000, 0, -1, Number.NaN]) {
        const base = createAuthCallbacks({ idle: { ms: () => value } })
        vi.setSystemTime(T0 + MIN)
        expect(await base.jwt({ token: tenantToken(T0) })).not.toBeNull()
        vi.setSystemTime(T0 + MIN + 1)
        expect(await base.jwt({ token: tenantToken(T0) })).toBeNull()
      }
    })

    it('skips the construction-time touchEveryMs < ms check, keeps the touchEveryMs one', () => {
      expect(() =>
        createAuthCallbacks({ idle: { ms: () => MIN, touchEveryMs: 10 * MIN } })
      ).not.toThrow()
      expect(() =>
        createAuthCallbacks({ idle: { ms: () => MIN, touchEveryMs: -1 } })
      ).toThrow()
    })

    it('jwt stays typed nullable', () => {
      type Resolved<T> = T extends { jwt: (...args: never[]) => Promise<infer R> } ? R : never
      const withFn = createAuthCallbacks({ idle: { ms: () => 30 * MIN } })
      expectTypeOf<Resolved<typeof withFn>>().toEqualTypeOf<Record<string, unknown> | null>()
    })

    it('one function typed with the shared context fits both halves', () => {
      const idle: SessionIdleOptions = {
        ms: (ctx: SessionIdleContext) => (ctx.side === 'web' ? 10 * MIN : null),
      }
      expect(() => createAuthCallbacks({ idle })).not.toThrow()
    })
  })

  describe('missingActiveAt', () => {
    it("'authTime' ends a token without activeAt once its login is older than ms", async () => {
      const base = createAuthCallbacks({ idle: { ms: 30 * MIN, missingActiveAt: 'authTime' } })
      expect(await base.jwt({ token: { ...actorToken(), authTime: T0 - 31 * MIN } })).toBeNull()
      const recent = await base.jwt({ token: { ...actorToken(), authTime: T0 - 29 * MIN } })
      expect(recent?.activeAt).toBe(T0)
    })

    it("'active' (the default) keeps it and starts tracking it", async () => {
      const base = createAuthCallbacks({ idle: { ms: 30 * MIN, missingActiveAt: 'active' } })
      const token = await base.jwt({ token: { ...actorToken(), authTime: T0 - 60 * MIN } })
      expect(token?.activeAt).toBe(T0)
    })
  })

  describe('with impersonation', () => {
    function idleSetup(jar: ImpersonationCookies) {
      const cleared = vi.fn(() => {
        delete jar.token
        delete jar.logId
      })
      const callbacks = createAuthCallbacks({
        idle: { ms: 30 * MIN },
        tokenConfig,
        getImpersonationCookies: async () => jar,
        clearImpersonationCookies: cleared,
      })
      return {
        jar,
        cleared,
        jwt: (token: Record<string, unknown>) => callbacks.jwt({ token }),
      }
    }

    it('impersonating keeps the session activeAt and renews it like any session', async () => {
      const { jwt } = idleSetup({ token: await impersonationToken(), logId: 'log-1' })
      const token = await jwt({ ...actorToken(), activeAt: T0 })
      expect(token?.isImpersonating).toBe(true)
      expect(token?.activeAt).toBe(T0)
      vi.setSystemTime(T0 + MIN)
      expect((await jwt(token!))?.activeAt).toBe(T0 + MIN)
    })

    it('an idle impersonating session ends and clears the impersonation cookies', async () => {
      const ctx = idleSetup({ token: await impersonationToken(), logId: 'log-1' })
      const token = await ctx.jwt({ ...actorToken(), activeAt: T0 })
      expect(token?.isImpersonating).toBe(true)
      vi.setSystemTime(T0 + 31 * MIN)
      expect(await ctx.jwt(token!)).toBeNull()
      expect(ctx.cleared).toHaveBeenCalledOnce()
      expect(ctx.jar.token).toBeUndefined()
    })

    it('an idle session that is not impersonating leaves the cookies alone', async () => {
      const ctx = idleSetup({})
      vi.setSystemTime(T0 + 31 * MIN)
      expect(await ctx.jwt({ ...actorToken(), activeAt: T0 })).toBeNull()
      expect(ctx.cleared).not.toHaveBeenCalled()
    })
  })
})
