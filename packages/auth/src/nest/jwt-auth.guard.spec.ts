import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import {
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
  type Type,
} from '@nestjs/common'
import { Injectable, Logger } from '@nestjs/common'
import type { Reflector } from '@nestjs/core'
import { createJwtAuthGuard } from './jwt-auth.guard'
import { staticApiKey } from './api-key.guard'
import { ALLOW_SERVICE_TOKEN_KEY } from './allow-service-token.decorator'
import {
  createJwtAuthGuard as createFromBarrel,
  sseOnlyQueryToken,
  type RequestLike,
} from './index'
import { encodeSessionToken, payloadToAuthUser } from '../jwt'
import { createImpersonationToken } from '../impersonation'
import type { AuthUser, MfJwtPayload } from '../types'
import type {
  SessionIdleApiContext,
  SessionIdleContext,
  SessionIdleOptions,
} from '../index'

const SECRET = 'test-secret-with-at-least-32-characters!!'

const payload: MfJwtPayload = {
  id: 'u1',
  email: 'a@b.c',
  role: { id: 'r1', code: 'agente', name: 'Agente' },
  permissions: ['produtos.read'],
  jti: 'session-1',
}

interface FakeRequest {
  headers: Record<string, string | undefined>
  query?: Record<string, unknown>
  cookies?: Record<string, string | undefined>
  user?: AuthUser
}

function ctx(
  request: FakeRequest | Record<string, unknown>,
  isPublic = false
): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext
}

function guard(
  options?: Parameters<typeof createJwtAuthGuard>[0],
  isPublic = false
) {
  const Guard = createJwtAuthGuard(options)
  const reflector = {
    getAllAndOverride: () => isPublic,
  } as unknown as Reflector
  return new Guard(reflector)
}

describe('createJwtAuthGuard', () => {
  it('Bearer token in the Authorization header authenticates and attaches request.user', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    expect(await guard({ secret: SECRET }).canActivate(ctx(request))).toBe(true)
    expect(request.user?.id).toBe('u1')
    expect(request.user?.permissions).toEqual(['produtos.read'])
  })

  it('?token= (SSE) takes priority over the cookie', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: {},
      query: { token },
      cookies: { 'authjs.session-token': 'token-invalido' },
    }
    expect(await guard({ secret: SECRET }).canActivate(ctx(request))).toBe(true)
  })

  it('HTTPS production: __Secure- cookie encoded with the __Secure- salt (NextAuth convention) authenticates', async () => {
    // NextAuth derives the key with salt = the cookie NAME; under
    // useSecureCookies the name (and the salt) become
    // __Secure-authjs.session-token. Regression of the 2.0.0 bug: the guard
    // decoded with the non-secure salt and 401ed production.
    const secureName = '__Secure-authjs.session-token'
    const token = await encodeSessionToken(payload, {
      secret: SECRET,
      salt: secureName,
    })
    const request: FakeRequest = {
      headers: {},
      cookies: { [secureName]: token },
    }
    expect(await guard({ secret: SECRET }).canActivate(ctx(request))).toBe(true)
    expect(request.user?.id).toBe('u1')
  })

  it('chunked cookie (name.0/name.1) is reassembled before decoding', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const cut = Math.ceil(token.length / 2)
    const request: FakeRequest = {
      headers: {},
      cookies: {
        'authjs.session-token.0': token.slice(0, cut),
        'authjs.session-token.1': token.slice(cut),
      },
    }
    expect(await guard({ secret: SECRET }).canActivate(ctx(request))).toBe(true)
  })

  it('default cookie (v5 salt) and __Secure- variant', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    for (const name of [
      'authjs.session-token',
      '__Secure-authjs.session-token',
    ]) {
      const request: FakeRequest = { headers: {}, cookies: { [name]: token } }
      expect(await guard({ secret: SECRET }).canActivate(ctx(request))).toBe(
        true
      )
    }
  })

  it('both cookies present → the __Secure- one (what NextAuth serves over HTTPS) wins', async () => {
    const secureName = '__Secure-authjs.session-token'
    const secure = await encodeSessionToken(payload, {
      secret: SECRET,
      salt: secureName,
    })
    // a cookie any non-secure origin could plant, minted with the default salt
    const planted = await encodeSessionToken(
      { ...payload, id: 'planted' },
      { secret: SECRET }
    )
    const request: FakeRequest = {
      headers: {},
      cookies: { [secureName]: secure, 'authjs.session-token': planted },
    }
    expect(await guard({ secret: SECRET }).canActivate(ctx(request))).toBe(true)
    expect(request.user?.id).toBe('u1')
  })

  it('an expired/invalid __Secure- cookie never falls back to a plain one', async () => {
    const secureName = '__Secure-authjs.session-token'
    const expired = await encodeSessionToken(payload, {
      secret: SECRET,
      salt: secureName,
      maxAge: -60,
    })
    const planted = await encodeSessionToken(
      { ...payload, id: 'planted' },
      { secret: SECRET }
    )
    for (const secureCookies of [
      { [secureName]: expired },
      { [secureName]: 'garbage' },
      { [`${secureName}.0`]: 'gar', [`${secureName}.1`]: 'bage' },
    ]) {
      const request: FakeRequest = {
        headers: {},
        cookies: { ...secureCookies, 'authjs.session-token': planted },
      }
      await expect(
        guard({ secret: SECRET }).canActivate(ctx(request))
      ).rejects.toThrow(UnauthorizedException)
      expect(request.user).toBeUndefined()
    }
  })

  it('custom cookieNames (legacy v4 cookie with v5 salt — real consumer app case)', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: {},
      cookies: { 'next-auth.session-token': token },
    }
    const g = guard({
      secret: SECRET,
      cookieNames: [
        'next-auth.session-token',
        '__Secure-next-auth.session-token',
      ],
    })
    expect(await g.canActivate(ctx(request))).toBe(true)
    // without custom cookieNames, the legacy cookie is not read
    await expect(
      guard({ secret: SECRET }).canActivate(ctx(request))
    ).rejects.toThrow(UnauthorizedException)
  })

  it('an explicit maxAge rejects an older token (Bearer and cookie); the default only checks exp', async () => {
    const token = await encodeSessionToken(payload, {
      secret: SECRET,
      maxAge: 30 * 24 * 60 * 60,
    })
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000) // 2h later
      const capped = guard({ secret: SECRET, maxAge: 60 * 60 })
      await expect(
        capped.canActivate(
          ctx({ headers: { authorization: `Bearer ${token}` } })
        )
      ).rejects.toThrow(UnauthorizedException)
      await expect(
        capped.canActivate(
          ctx({ headers: {}, cookies: { 'authjs.session-token': token } })
        )
      ).rejects.toThrow(UnauthorizedException)
      expect(
        await guard({ secret: SECRET }).canActivate(
          ctx({ headers: { authorization: `Bearer ${token}` } })
        )
      ).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('custom salt decodes a token issued with the legacy salt', async () => {
    const salt = 'next-auth.session-token'
    const token = await encodeSessionToken(payload, { secret: SECRET, salt })
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    expect(
      await guard({ secret: SECRET, salt }).canActivate(ctx(request))
    ).toBe(true)
    await expect(
      guard({ secret: SECRET }).canActivate(ctx(request))
    ).rejects.toThrow(UnauthorizedException)
  })

  it('no token → 401; invalid token → 401 with a generic message', async () => {
    await expect(
      guard({ secret: SECRET }).canActivate(ctx({ headers: {} }))
    ).rejects.toThrow(UnauthorizedException)
    await expect(
      guard({ secret: SECRET }).canActivate(
        ctx({ headers: { authorization: 'Bearer lixo' } })
      )
    ).rejects.toThrowError(
      new UnauthorizedException('Invalid or expired token')
    )
  })

  it('@Public allows access without a token', async () => {
    expect(
      await guard({ secret: SECRET }, true).canActivate(ctx({ headers: {} }))
    ).toBe(true)
  })

  it('impersonation: request user carries originalUser', async () => {
    const token = await encodeSessionToken(
      {
        ...payload,
        impersonatedUserId: 'u1',
        originalUserId: 'admin-1',
        originalUserName: 'Admin',
        originalUserEmail: 'admin@b.c',
        originalUserRole: { id: 'r9', code: 'superadmin', name: 'SuperAdmin' },
      },
      { secret: SECRET }
    )
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    await guard({ secret: SECRET }).canActivate(ctx(request))
    expect(request.user?.isImpersonating).toBe(true)
    expect(request.user?.originalUser?.id).toBe('admin-1')
  })
})

describe('createJwtAuthGuard — impersonation revocation', () => {
  async function impersonationRequest(): Promise<FakeRequest> {
    const token = await createImpersonationToken(
      {
        target: {
          id: 'u1',
          email: 'a@b.c',
          role: { id: 'r1', code: 'agente', name: 'Agente' },
          permissions: ['produtos.read'],
        },
        actor: {
          id: 'admin-1',
          name: 'Admin',
          email: 'admin@b.c',
          role: { id: 'r9', code: 'superadmin', name: 'SuperAdmin' },
        },
        logId: 'log-1',
      },
      { secret: SECRET }
    )
    return { headers: { authorization: `Bearer ${token}` } }
  }

  it('hook true → passes, and receives the logId from the token', async () => {
    const seen: string[] = []
    const request = await impersonationRequest()
    const g = guard({
      secret: SECRET,
      isImpersonationActive: async logId => {
        seen.push(logId)
        return true
      },
    })
    expect(await g.canActivate(ctx(request))).toBe(true)
    expect(seen).toEqual(['log-1'])
    expect(request.user?.impersonationLogId).toBe('log-1')
  })

  it('hook false → 401 (impersonation ended in the app)', async () => {
    const request = await impersonationRequest()
    const g = guard({
      secret: SECRET,
      isImpersonationActive: async () => false,
    })
    await expect(g.canActivate(ctx(request))).rejects.toThrowError(
      new UnauthorizedException('Impersonation session is no longer active')
    )
    expect(request.user).toBeUndefined()
  })

  it('hook is not called on a normal request (no impersonation)', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    let called = false
    const g = guard({
      secret: SECRET,
      isImpersonationActive: async () => {
        called = true
        return false
      },
    })
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    expect(await g.canActivate(ctx(request))).toBe(true)
    expect(called).toBe(false)
  })

  it('without the hook, impersonation passes as before (backwards compatibility)', async () => {
    const request = await impersonationRequest()
    expect(await guard({ secret: SECRET }).canActivate(ctx(request))).toBe(true)
    expect(request.user?.isImpersonating).toBe(true)
  })

  it('with the hook, an impersonation token without logId (legacy) is rejected', async () => {
    const token = await encodeSessionToken(
      { ...payload, impersonatedUserId: 'u1', originalUserId: 'admin-1' },
      { secret: SECRET }
    )
    const g = guard({ secret: SECRET, isImpersonationActive: async () => true })
    await expect(
      g.canActivate(ctx({ headers: { authorization: `Bearer ${token}` } }))
    ).rejects.toThrow(UnauthorizedException)
  })

  describe('irrevocable impersonation warning', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('without the hook, warns once through the Nest Logger on the first impersonation token', async () => {
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined)
      const g = guard({ secret: SECRET })
      const normal = await encodeSessionToken(payload, { secret: SECRET })

      // a normal session does not warn
      await g.canActivate(ctx({ headers: { authorization: `Bearer ${normal}` } }))
      expect(warn).not.toHaveBeenCalled()

      expect(await g.canActivate(ctx(await impersonationRequest()))).toBe(true)
      expect(await g.canActivate(ctx(await impersonationRequest()))).toBe(true)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(String(warn.mock.calls[0]?.[0])).toMatch(/isImpersonationActive/)
    })

    it('with the hook, never warns', async () => {
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined)
      const g = guard({ secret: SECRET, isImpersonationActive: () => true })
      expect(await g.canActivate(ctx(await impersonationRequest()))).toBe(true)
      expect(warn).not.toHaveBeenCalled()
    })
  })
})

describe('createJwtAuthGuard — subclass hooks', () => {
  const reflector = { getAllAndOverride: () => false } as unknown as Reflector

  interface AppUser {
    id: string
    source: string
  }

  it('resolveUser override replaces request.user and receives the payload', async () => {
    const seen: MfJwtPayload[] = []
    class AppGuard extends createJwtAuthGuard<AppUser>({ secret: SECRET }) {
      constructor(
        r: Reflector,
        private readonly source: string
      ) {
        super(r)
      }
      protected override async resolveUser(
        p: MfJwtPayload,
        _context: ExecutionContext
      ): Promise<AppUser | null> {
        seen.push(p)
        return { id: p.id, source: this.source }
      }
    }
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: { headers: Record<string, string>; user?: unknown } = {
      headers: { authorization: `Bearer ${token}` },
    }
    expect(
      await new AppGuard(reflector, 'db').canActivate(ctx(request))
    ).toBe(true)
    expect(request.user).toEqual({ id: 'u1', source: 'db' })
    expect(seen[0]?.permissions).toEqual(['produtos.read'])
  })

  it('resolveUser returning null → 401 and no request.user', async () => {
    class AppGuard extends createJwtAuthGuard({ secret: SECRET }) {
      protected override resolveUser(): null {
        return null
      }
    }
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    await expect(
      new AppGuard(reflector).canActivate(ctx(request))
    ).rejects.toThrowError(
      new UnauthorizedException('Session is no longer valid')
    )
    expect(request.user).toBeUndefined()
  })

  it('errors thrown by resolveUser propagate unchanged (not masked as an invalid token)', async () => {
    const boom = new Error('db down')
    class AppGuard extends createJwtAuthGuard({ secret: SECRET }) {
      protected override resolveUser(): never {
        throw boom
      }
    }
    const token = await encodeSessionToken(payload, { secret: SECRET })
    await expect(
      new AppGuard(reflector).canActivate(
        ctx({ headers: { authorization: `Bearer ${token}` } })
      )
    ).rejects.toBe(boom)
  })

  it('runs after the impersonation check: a revoked impersonation is 401 before resolveUser', async () => {
    let called = false
    class AppGuard extends createJwtAuthGuard({
      secret: SECRET,
      isImpersonationActive: () => false,
    }) {
      protected override resolveUser(p: MfJwtPayload): AuthUser {
        called = true
        return payloadToAuthUser(p)
      }
    }
    const token = await encodeSessionToken(
      {
        ...payload,
        impersonatedUserId: 'u1',
        impersonationLogId: 'log-1',
        originalUserId: 'admin-1',
      },
      { secret: SECRET }
    )
    await expect(
      new AppGuard(reflector).canActivate(
        ctx({ headers: { authorization: `Bearer ${token}` } })
      )
    ).rejects.toThrowError(
      new UnauthorizedException('Impersonation session is no longer active')
    )
    expect(called).toBe(false)
  })

  it('allowQueryToken=false ignores ?token= but the cookie still authenticates', async () => {
    const seen: (string | undefined)[] = []
    class NoQueryGuard extends createJwtAuthGuard({ secret: SECRET }) {
      protected override allowQueryToken(request: { path?: string }): boolean {
        seen.push(request.path)
        return false
      }
    }
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const g = new NoQueryGuard(reflector)

    await expect(
      g.canActivate(ctx({ headers: {}, path: '/v1/x', query: { token } }))
    ).rejects.toThrow(UnauthorizedException)
    expect(seen).toEqual(['/v1/x'])

    const request: FakeRequest = {
      headers: {},
      query: { token },
      cookies: { 'authjs.session-token': token },
    }
    expect(await g.canActivate(ctx(request))).toBe(true)
    expect(request.user?.id).toBe('u1')
  })

  it('the default factory keeps working as a plain Type<CanActivate>', async () => {
    const Guard: Type<CanActivate> = createJwtAuthGuard({ secret: SECRET })
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = { headers: {}, query: { token } }
    expect(await new Guard(reflector).canActivate(ctx(request))).toBe(true)
    expect(request.user).toMatchObject({
      id: 'u1',
      email: 'a@b.c',
      permissions: ['produtos.read'],
    })
  })
})

// Consumer scenario: an EXPORTED subclass in a project compiled with
// `declaration: true` (this package's tsconfig). Before JwtAuthGuardBase,
// JwtAuthGuardClass and RequestLike were exported, this declaration failed
// `pnpm type-check` with TS4094/TS4020 — keep it at module level and exported.
interface SessionUser {
  id: string
  version: number
}

class UsersStore {
  version(id: string): number | null {
    return id === 'u1' ? 7 : null
  }
}

@Injectable()
export class ConsumerAppGuard extends createFromBarrel<SessionUser>({
  secret: SECRET,
}) {
  constructor(
    reflector: Reflector,
    private readonly users: UsersStore
  ) {
    super(reflector)
  }

  protected override allowQueryToken(request: RequestLike): boolean {
    return request.path?.startsWith('/sse/') ?? false
  }

  protected override async resolveUser(
    p: MfJwtPayload
  ): Promise<SessionUser | null> {
    const version = this.users.version(p.id)
    return version === null ? null : { id: p.id, version }
  }
}

describe('createJwtAuthGuard — exported subclass (declaration: true consumer)', () => {
  const reflector = { getAllAndOverride: () => false } as unknown as Reflector
  const appGuard = () => new ConsumerAppGuard(reflector, new UsersStore())

  it('resolveUser uses the injected dependency to build request.user', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: Record<string, unknown> = {
      headers: { authorization: `Bearer ${token}` },
    }
    expect(await appGuard().canActivate(ctx(request))).toBe(true)
    expect(request.user).toEqual({ id: 'u1', version: 7 })
  })

  it('resolveUser returning null (unknown user) → 401', async () => {
    const token = await encodeSessionToken(
      { ...payload, id: 'gone' },
      { secret: SECRET }
    )
    await expect(
      appGuard().canActivate(
        ctx({ headers: { authorization: `Bearer ${token}` } })
      )
    ).rejects.toThrowError(
      new UnauthorizedException('Session is no longer valid')
    )
  })

  it('allowQueryToken: ?token= works only on the SSE routes', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    await expect(
      appGuard().canActivate(
        ctx({ headers: {}, path: '/v1/users', query: { token } })
      )
    ).rejects.toThrow(UnauthorizedException)
    expect(
      await appGuard().canActivate(
        ctx({ headers: {}, path: '/sse/events', query: { token } })
      )
    ).toBe(true)
  })
})

describe('createJwtAuthGuard — secret resolved per request', () => {
  it('a sync function is called per request, so a value set after module load is used', async () => {
    let current: string | undefined
    const g = guard({ secret: () => current })
    current = SECRET // e.g. env loaded by Nest after the guard module was imported
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    expect(await g.canActivate(ctx(request))).toBe(true)
    expect(request.user?.id).toBe('u1')

    // rotated secret: the next request decodes with the new value
    current = 'another-secret-with-at-least-32-characters'
    await expect(g.canActivate(ctx(request))).rejects.toThrowError(
      new UnauthorizedException('Invalid or expired token')
    )
  })

  it('an async function is awaited', async () => {
    const g = guard({ secret: async () => SECRET })
    const token = await encodeSessionToken(payload, { secret: SECRET })
    expect(
      await g.canActivate(ctx({ headers: { authorization: `Bearer ${token}` } }))
    ).toBe(true)
  })

  it('is resolved once per request, not once per candidate/salt', async () => {
    let calls = 0
    const g = guard({
      secret: () => {
        calls++
        return SECRET
      },
    })
    const token = await encodeSessionToken(payload, { secret: SECRET })
    // two invalid candidates before the valid cookie
    expect(
      await g.canActivate(
        ctx({
          headers: { authorization: 'Bearer lixo' },
          query: { token: 'lixo' },
          cookies: { 'authjs.session-token': token },
        })
      )
    ).toBe(true)
    expect(calls).toBe(1)
  })

  it('works through a subclass (resolveUser override)', async () => {
    const reflector = { getAllAndOverride: () => false } as unknown as Reflector
    class AppGuard extends createJwtAuthGuard({ secret: () => SECRET }) {
      protected override resolveUser(p: MfJwtPayload): AuthUser {
        return { ...payloadToAuthUser(p), name: 'from-subclass' }
      }
    }
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    expect(await new AppGuard(reflector).canActivate(ctx(request))).toBe(true)
    expect(request.user?.name).toBe('from-subclass')
  })
})

describe('createJwtAuthGuard — createException (linked package)', () => {
  // Stands in for the host's own UnauthorizedException class
  class HostException extends Error {
    constructor(
      readonly status: number,
      message: string
    ) {
      super(message)
    }
  }
  const createException = (status: 401 | 403, message: string) =>
    new HostException(status, message)
  const reflector = { getAllAndOverride: () => false } as unknown as Reflector

  it('no/invalid token → the host exception', async () => {
    const rejected = guard({ secret: SECRET, createException }).canActivate(
      ctx({ headers: {} })
    )
    await expect(rejected).rejects.toBeInstanceOf(HostException)
    await expect(rejected).rejects.toMatchObject({
      status: 401,
      message: 'Invalid or expired token',
    })
  })

  it('resolveUser → null → the host exception', async () => {
    class NullGuard extends createJwtAuthGuard({
      secret: SECRET,
      createException,
    }) {
      protected override resolveUser(): null {
        return null
      }
    }
    const token = await encodeSessionToken(payload, { secret: SECRET })
    await expect(
      new NullGuard(reflector).canActivate(
        ctx({ headers: { authorization: `Bearer ${token}` } })
      )
    ).rejects.toMatchObject({
      constructor: HostException,
      status: 401,
      message: 'Session is no longer valid',
    })
  })

  it('revoked impersonation → the host exception', async () => {
    const token = await encodeSessionToken(
      { ...payload, impersonatedUserId: 'u1', originalUserId: 'admin-1' },
      { secret: SECRET }
    )
    await expect(
      guard({
        secret: SECRET,
        createException,
        isImpersonationActive: () => true,
      }).canActivate(ctx({ headers: { authorization: `Bearer ${token}` } }))
    ).rejects.toMatchObject({
      constructor: HostException,
      status: 401,
      message: 'Impersonation session is no longer active',
    })
  })
})

describe('createJwtAuthGuard — messages', () => {
  const reflector = { getAllAndOverride: () => false } as unknown as Reflector
  const messages = {
    invalidToken: 'Token inválido ou expirado',
    sessionInvalid: 'Sessão não é mais válida',
    impersonationInactive: 'Personificação encerrada',
  }

  it('replaces the text of every 401, also through createException', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
    await expect(
      guard({ secret: SECRET, messages }).canActivate(ctx({ headers: {} }))
    ).rejects.toThrowError(new UnauthorizedException(messages.invalidToken))

    class Rejecting extends createJwtAuthGuard({ secret: SECRET, messages }) {
      protected override resolveUser(p: MfJwtPayload): AuthUser | null {
        return p.id === 'gone' ? null : payloadToAuthUser(p)
      }
      protected override validateUser(): string {
        return 'suspended'
      }
    }
    for (const id of ['gone', 'u1']) {
      const token = await encodeSessionToken({ ...payload, id }, { secret: SECRET })
      await expect(
        new Rejecting(reflector).canActivate(
          ctx({ headers: { authorization: `Bearer ${token}` } })
        )
      ).rejects.toThrowError(new UnauthorizedException(messages.sessionInvalid))
    }

    const impersonation = await encodeSessionToken(
      { ...payload, impersonatedUserId: 'u1', originalUserId: 'admin-1' },
      { secret: SECRET }
    )
    const seen: string[] = []
    await expect(
      guard({
        secret: SECRET,
        messages,
        isImpersonationActive: () => true,
        createException: (_status, message) => {
          seen.push(message)
          return new Error(message)
        },
      }).canActivate(ctx({ headers: { authorization: `Bearer ${impersonation}` } }))
    ).rejects.toThrow(messages.impersonationInactive)
    expect(seen).toEqual([messages.impersonationInactive])
  })

  it('missingToken and userRejected separate their cases from invalidToken and sessionInvalid', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
    const split = { ...messages, missingToken: 'Faça login', userRejected: 'Usuário inativo' }
    await expect(
      guard({ secret: SECRET, messages: split }).canActivate(ctx({ headers: {} }))
    ).rejects.toThrowError(new UnauthorizedException('Faça login'))
    await expect(
      guard({ secret: SECRET, messages: split }).canActivate(
        ctx({ headers: { authorization: 'Bearer garbage' } })
      )
    ).rejects.toThrowError(new UnauthorizedException(messages.invalidToken))

    class Rejecting extends createJwtAuthGuard({ secret: SECRET, messages: split }) {
      protected override resolveUser(p: MfJwtPayload): AuthUser | null {
        return p.id === 'gone' ? null : payloadToAuthUser(p)
      }
      protected override validateUser(): string {
        return 'suspended'
      }
    }
    for (const [id, text] of [['gone', messages.sessionInvalid], ['u1', 'Usuário inativo']]) {
      const token = await encodeSessionToken({ ...payload, id }, { secret: SECRET })
      await expect(
        new Rejecting(reflector).canActivate(
          ctx({ headers: { authorization: `Bearer ${token}` } })
        )
      ).rejects.toThrowError(new UnauthorizedException(text))
    }
  })

  it('a key left out keeps the English default', async () => {
    await expect(
      guard({ secret: SECRET, messages: { sessionInvalid: 'x' } }).canActivate(
        ctx({ headers: {} })
      )
    ).rejects.toThrowError(new UnauthorizedException('Invalid or expired token'))
  })
})

describe('createJwtAuthGuard — validateUser', () => {
  const reflector = { getAllAndOverride: () => false } as unknown as Reflector
  type Verdict = boolean | string | Promise<boolean | string>
  type Check = (
    user: AuthUser,
    payload: MfJwtPayload,
    context: ExecutionContext
  ) => Verdict

  function checked(
    check: Check,
    options?: Parameters<typeof createJwtAuthGuard>[0]
  ) {
    const spy = vi.fn(check)
    class AppGuard extends createJwtAuthGuard({ secret: SECRET, ...options }) {
      protected override validateUser(
        user: AuthUser,
        p: MfJwtPayload,
        context: ExecutionContext
      ): Verdict {
        return spy(user, p, context)
      }
    }
    return { g: new AppGuard(reflector), spy, Guard: AppGuard }
  }

  async function bearer(extra: Partial<MfJwtPayload> = {}) {
    const token = await encodeSessionToken(
      { ...payload, ...extra },
      { secret: SECRET }
    )
    return (): FakeRequest => ({ headers: { authorization: `Bearer ${token}` } })
  }

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('true → passes; receives the resolved user, the payload and the context', async () => {
    const { g, spy } = checked(() => true)
    const request = (await bearer())()
    const context = ctx(request)
    expect(await g.canActivate(context)).toBe(true)
    expect(request.user?.id).toBe('u1')
    const [user, p, c] = spy.mock.calls[0] ?? []
    expect(user).toBe(request.user)
    expect(p?.permissions).toEqual(['produtos.read'])
    expect(c).toBe(context)
  })

  it('false → 401 with the generic message, no request.user, rejection logged', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined)
    const { g } = checked(() => false)
    const request = (await bearer())()
    await expect(g.canActivate(ctx(request))).rejects.toThrowError(
      new UnauthorizedException('Session is no longer valid')
    )
    expect(request.user).toBeUndefined()
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/u1/)
  })

  it('a reason string → 401 whose message does not leak the reason; the reason is logged', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined)
    const { g } = checked(() => 'account suspended')
    const rejected = g.canActivate(ctx((await bearer())()))
    await expect(rejected).rejects.toThrowError(
      new UnauthorizedException('Session is no longer valid')
    )
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/account suspended/)
  })

  it('a thrown error propagates unchanged (an outage is a 5xx, not a 401)', async () => {
    const boom = new Error('db down')
    const { g } = checked(() => {
      throw boom
    })
    await expect(g.canActivate(ctx((await bearer())()))).rejects.toBe(boom)
  })

  it('a rejected promise propagates too', async () => {
    const boom = new Error('timeout')
    const { g } = checked(() => Promise.reject(boom))
    await expect(g.canActivate(ctx((await bearer())()))).rejects.toBe(boom)
  })

  it('runs after resolveUser: gets its user, and is skipped when it returns null', async () => {
    const seen: unknown[] = []
    class AppGuard extends createJwtAuthGuard<{ id: string }>({
      secret: SECRET,
    }) {
      protected override resolveUser(p: MfJwtPayload): { id: string } | null {
        return p.id === 'gone' ? null : { id: `db:${p.id}` }
      }
      protected override validateUser(user: { id: string }): boolean {
        seen.push(user)
        return true
      }
    }
    const g = new AppGuard(reflector)
    expect(await g.canActivate(ctx((await bearer())()))).toBe(true)
    await expect(
      g.canActivate(ctx((await bearer({ id: 'gone' }))()))
    ).rejects.toThrow(UnauthorizedException)
    expect(seen).toEqual([{ id: 'db:u1' }])
  })

  it('a rejection goes through createException (linked package)', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
    class HostException extends Error {}
    const { g } = checked(() => false, {
      createException: (_status, message) => new HostException(message),
    })
    await expect(g.canActivate(ctx((await bearer())()))).rejects.toBeInstanceOf(
      HostException
    )
  })

  it('without validateUserCacheTtlMs it runs on every request', async () => {
    const { g, spy } = checked(() => true)
    const request = await bearer()
    await g.canActivate(ctx(request()))
    await g.canActivate(ctx(request()))
    expect(spy).toHaveBeenCalledTimes(2)
  })

  describe('validateUserCacheTtlMs', () => {
    it('caches the verdict per token: a second request is a hit', async () => {
      const { g, spy } = checked(() => true, { validateUserCacheTtlMs: 30_000 })
      const request = await bearer()
      expect(await g.canActivate(ctx(request()))).toBe(true)
      const second = request()
      expect(await g.canActivate(ctx(second))).toBe(true)
      expect(second.user?.id).toBe('u1')
      expect(spy).toHaveBeenCalledTimes(1)
    })

    it('caches a rejection too', async () => {
      vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
      const { g, spy } = checked(() => false, { validateUserCacheTtlMs: 30_000 })
      const request = await bearer()
      await expect(g.canActivate(ctx(request()))).rejects.toThrow(
        UnauthorizedException
      )
      await expect(g.canActivate(ctx(request()))).rejects.toThrow(
        UnauthorizedException
      )
      expect(spy).toHaveBeenCalledTimes(1)
    })

    it('another token of the same user is a miss (a new login is not held by an old verdict)', async () => {
      vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
      const { g, spy } = checked((_user, p) => p['generation'] !== 'old', {
        validateUserCacheTtlMs: 30_000,
      })
      await expect(
        g.canActivate(ctx((await bearer({ generation: 'old' }))()))
      ).rejects.toThrow(UnauthorizedException)
      expect(
        await g.canActivate(ctx((await bearer({ generation: 'new' }))()))
      ).toBe(true)
      expect(spy).toHaveBeenCalledTimes(2)
    })

    it('expires after the TTL', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      const { g, spy } = checked(() => true, { validateUserCacheTtlMs: 30_000 })
      const request = await bearer()
      await g.canActivate(ctx(request()))
      vi.advanceTimersByTime(29_000)
      await g.canActivate(ctx(request()))
      expect(spy).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(2_000)
      await g.canActivate(ctx(request()))
      expect(spy).toHaveBeenCalledTimes(2)
    })

    it('never caches a thrown error', async () => {
      let calls = 0
      const { g } = checked(
        () => {
          calls++
          if (calls === 1) throw new Error('db down')
          return true
        },
        { validateUserCacheTtlMs: 30_000 }
      )
      const request = await bearer()
      await expect(g.canActivate(ctx(request()))).rejects.toThrow('db down')
      expect(await g.canActivate(ctx(request()))).toBe(true)
      expect(calls).toBe(2)
    })

    it('is bounded: past 1000 tokens the oldest entry is evicted', async () => {
      const { g, spy } = checked(() => true, { validateUserCacheTtlMs: 60_000 })
      const first = await bearer({ n: 0 })
      await g.canActivate(ctx(first()))
      for (let n = 1; n <= 1000; n++) {
        await g.canActivate(ctx((await bearer({ n }))()))
      }
      expect(spy).toHaveBeenCalledTimes(1001)
      await g.canActivate(ctx(first()))
      expect(spy).toHaveBeenCalledTimes(1002)
    })
  })
  describe('invalidateUser (default in-memory cache)', () => {
    it('drops the cached verdicts of that user only', async () => {
      const active = new Set(['u1', 'u2'])
      const { g, spy, Guard } = checked((user) => active.has(user.id), {
        validateUserCacheTtlMs: 30_000,
      })
      const u1 = await bearer()
      const u2 = await bearer({ id: 'u2' })
      await g.canActivate(ctx(u1()))
      await g.canActivate(ctx(u2()))
      expect(spy).toHaveBeenCalledTimes(2)

      vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
      active.delete('u1')
      await Guard.invalidateUser('u1')
      await expect(g.canActivate(ctx(u1()))).rejects.toThrow(UnauthorizedException)
      expect(await g.canActivate(ctx(u2()))).toBe(true)
      expect(spy).toHaveBeenCalledTimes(3)
    })

    it('without validateUserCacheTtlMs there is nothing to drop', async () => {
      const { Guard } = checked(() => true)
      await expect(Guard.invalidateUser('u1')).resolves.toBeUndefined()
    })
  })

  describe('validateUserCache (pluggable store)', () => {
    /** Redis-like store shared by replicas: string values, PX ttl, a set per user. */
    function fakeRedis() {
      const strings = new Map<string, { value: string; expiresAt: number }>()
      const sets = new Map<string, Set<string>>()
      const store = {
        get: vi.fn(async (key: string) => {
          const hit = strings.get(key)
          return hit && hit.expiresAt > Date.now() ? hit.value : null
        }),
        set: vi.fn(
          async (key: string, value: string, ttlMs: number, userIds: string[]) => {
            strings.set(key, { value, expiresAt: Date.now() + ttlMs })
            for (const id of userIds) {
              sets.set(id, (sets.get(id) ?? new Set()).add(key))
            }
          }
        ),
        deleteUser: vi.fn(async (userId: string) => {
          for (const key of sets.get(userId) ?? []) strings.delete(key)
          sets.delete(userId)
        }),
      }
      return { store, strings }
    }

    it('replicas share verdicts; invalidateUser on one makes every replica reject', async () => {
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined)
      const { store } = fakeRedis()
      const active = new Set(['u1'])
      const options = { validateUserCacheTtlMs: 300_000, validateUserCache: store }
      const a = checked((user) => active.has(user.id) || 'user inactive', options)
      const b = checked((user) => active.has(user.id) || 'user inactive', options)
      const request = await bearer()

      expect(await a.g.canActivate(ctx(request()))).toBe(true)
      expect(await b.g.canActivate(ctx(request()))).toBe(true)
      expect(a.spy).toHaveBeenCalledTimes(1)
      expect(b.spy).not.toHaveBeenCalled()

      // The admin deactivates u1 through replica A
      active.delete('u1')
      await a.Guard.invalidateUser('u1')
      await expect(b.g.canActivate(ctx(request()))).rejects.toThrow(
        UnauthorizedException
      )
      expect(b.spy).toHaveBeenCalledTimes(1)
      expect(String(warn.mock.calls.at(-1)?.[0])).toMatch(/user inactive/)
      // The rejection is cached for the other replica too
      await expect(a.g.canActivate(ctx(request()))).rejects.toThrow(
        UnauthorizedException
      )
      expect(a.spy).toHaveBeenCalledTimes(1)
    })

    it('stores a serialized verdict under a hash of the token, never the token itself', async () => {
      vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
      const { store, strings } = fakeRedis()
      const options = { validateUserCacheTtlMs: 30_000, validateUserCache: store }
      const token = await encodeSessionToken(payload, { secret: SECRET })
      await checked(() => 'suspended', options)
        .g.canActivate(ctx({ headers: { authorization: `Bearer ${token}` } }))
        .catch(() => undefined)
      const [key, value, ttl, userIds] = store.set.mock.calls[0] ?? []
      expect(key).not.toContain(token)
      expect(key).toMatch(/^[\w-]{43}$/)
      expect(value).toBe('"suspended"')
      expect(ttl).toBe(30_000)
      expect(userIds).toEqual(['u1'])
      expect([...strings.keys()]).toEqual([key])
    })

    it('indexes an impersonation entry under the actor too', async () => {
      const { store } = fakeRedis()
      const { g, spy, Guard } = checked(() => true, {
        validateUserCacheTtlMs: 30_000,
        validateUserCache: store,
      })
      vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
      const request = await bearer({ impersonatedUserId: 'u1', originalUserId: 'admin' })
      await g.canActivate(ctx(request()))
      expect(store.set.mock.calls[0]?.[3]).toEqual(['u1', 'admin'])
      await Guard.invalidateUser('admin')
      await g.canActivate(ctx(request()))
      expect(spy).toHaveBeenCalledTimes(2)
    })

    it('never caches a thrown error', async () => {
      const { store } = fakeRedis()
      const { g } = checked(
        () => {
          throw new Error('db down')
        },
        { validateUserCacheTtlMs: 30_000, validateUserCache: store }
      )
      await expect(g.canActivate(ctx((await bearer())()))).rejects.toThrow('db down')
      expect(store.set).not.toHaveBeenCalled()
    })

    it('a failing store is a miss, not an outage: validateUser decides and the error is logged', async () => {
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined)
      const store = {
        get: () => Promise.reject(new Error('ECONNREFUSED')),
        set: () => {
          throw new Error('ECONNREFUSED')
        },
      }
      const { g, spy } = checked(() => true, {
        validateUserCacheTtlMs: 30_000,
        validateUserCache: store,
      })
      expect(await g.canActivate(ctx((await bearer())()))).toBe(true)
      expect(spy).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls.map((c) => String(c[0])).join('\n')).toMatch(
        /ECONNREFUSED/
      )
    })

    it('an unreadable stored value is a miss', async () => {
      const store = { get: () => 'not json', set: vi.fn() }
      const { g, spy } = checked(() => true, {
        validateUserCacheTtlMs: 30_000,
        validateUserCache: store,
      })
      expect(await g.canActivate(ctx((await bearer())()))).toBe(true)
      expect(spy).toHaveBeenCalledTimes(1)
      expect(store.set).toHaveBeenCalledTimes(1)
    })

    it('invalidateUser rejects when the store has no deleteUser', async () => {
      const { Guard } = checked(() => true, {
        validateUserCacheTtlMs: 30_000,
        validateUserCache: { get: () => null, set: () => undefined },
      })
      await expect(Guard.invalidateUser('u1')).rejects.toThrow(/deleteUser/)
    })

    it('needs validateUserCacheTtlMs', () => {
      expect(() =>
        createJwtAuthGuard({ validateUserCache: { get: () => null, set: () => undefined } })
      ).toThrow(/validateUserCacheTtlMs/)
    })
  })
})

describe('createJwtAuthGuard — apiKey option (@AllowServiceToken)', () => {
  const KEY = 'k-0123456789abcdef'
  const apiKey = { verify: staticApiKey(KEY) }

  /** Reflector that answers per metadata key, like the real one. */
  function keyedGuard(
    options: Parameters<typeof createJwtAuthGuard>[0],
    metadata: Record<string, boolean>
  ) {
    const Guard = createJwtAuthGuard(options)
    const reflector = {
      getAllAndOverride: (key: string) => metadata[key],
    } as unknown as Reflector
    return new Guard(reflector)
  }
  const marked = { [ALLOW_SERVICE_TOKEN_KEY]: true }

  it('marked route + valid key → passes, attaches servicePrincipal, no request.user', async () => {
    const request: FakeRequest & { servicePrincipal?: unknown } = {
      headers: { 'x-api-key': KEY },
    }
    const g = keyedGuard({ secret: SECRET, apiKey }, marked)
    expect(await g.canActivate(ctx(request))).toBe(true)
    expect(request.servicePrincipal).toEqual({ name: 'service' })
    expect(request.user).toBeUndefined()
  })

  it('marked route + valid session (no key) → the JWT flow still authenticates', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    const g = keyedGuard({ secret: SECRET, apiKey }, marked)
    expect(await g.canActivate(ctx(request))).toBe(true)
    expect(request.user?.id).toBe('u1')
  })

  it('bearer: true + session JWE as Bearer → the key misses, the session authenticates', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: { authorization: `Bearer ${token}` },
    }
    const g = keyedGuard(
      { secret: SECRET, apiKey: { ...apiKey, bearer: true } },
      marked
    )
    expect(await g.canActivate(ctx(request))).toBe(true)
    expect(request.user?.id).toBe('u1')
  })

  it('marked route + wrong key and no session → 401', async () => {
    const g = keyedGuard({ secret: SECRET, apiKey }, marked)
    await expect(
      g.canActivate(ctx({ headers: { 'x-api-key': 'wrong' } }))
    ).rejects.toThrow(UnauthorizedException)
  })

  it('marked route + verifier returning false and no session → 401, no servicePrincipal', async () => {
    const request: FakeRequest & { servicePrincipal?: unknown } = {
      headers: { 'x-api-key': 'wrong' },
    }
    const g = keyedGuard(
      { secret: SECRET, apiKey: { verify: (key: string) => key === KEY } },
      marked
    )
    await expect(g.canActivate(ctx(request))).rejects.toThrow(
      UnauthorizedException
    )
    expect(request.servicePrincipal).toBeUndefined()
  })

  it('unmarked route ignores a valid key (opt-in per route)', async () => {
    const verify = vi.fn(staticApiKey(KEY))
    const g = keyedGuard({ secret: SECRET, apiKey: { verify } }, {})
    await expect(
      g.canActivate(ctx({ headers: { 'x-api-key': KEY } }))
    ).rejects.toThrow(UnauthorizedException)
    expect(verify).not.toHaveBeenCalled()
  })

  it('marked route without the apiKey option → session only', async () => {
    const g = keyedGuard({ secret: SECRET }, marked)
    await expect(
      g.canActivate(ctx({ headers: { 'x-api-key': KEY } }))
    ).rejects.toThrow(UnauthorizedException)
  })

  it('a thrown verifier error propagates (5xx), it does not fall back to the session', async () => {
    const outage = new Error('db down')
    const g = keyedGuard(
      { secret: SECRET, apiKey: { verify: () => Promise.reject(outage) } },
      marked
    )
    await expect(
      g.canActivate(ctx({ headers: { 'x-api-key': KEY } }))
    ).rejects.toBe(outage)
  })
})

describe('tokens in URLs (?token=)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const sse = { accept: 'text/event-stream' }

  describe('sseOnlyQueryToken', () => {
    it('is true when Accept includes text/event-stream', () => {
      expect(sseOnlyQueryToken({ headers: sse })).toBe(true)
      expect(
        sseOnlyQueryToken({ headers: { accept: 'text/event-stream, */*;q=0.1' } })
      ).toBe(true)
      expect(
        sseOnlyQueryToken({ headers: { accept: ['application/json', 'text/event-stream'] } })
      ).toBe(true)
    })

    it('is false without the SSE Accept', () => {
      expect(sseOnlyQueryToken({ headers: {} })).toBe(false)
      expect(sseOnlyQueryToken({ headers: { accept: 'application/json' } })).toBe(false)
      expect(sseOnlyQueryToken({ headers: { accept: '*/*' } })).toBe(false)
    })
  })

  describe('allowQueryToken option', () => {
    it('false ignores ?token=', async () => {
      const token = await encodeSessionToken(payload, { secret: SECRET })
      await expect(
        guard({ secret: SECRET, allowQueryToken: false }).canActivate(
          ctx({ headers: sse, query: { token } })
        )
      ).rejects.toThrow(UnauthorizedException)
    })

    it('sseOnlyQueryToken reads ?token= only on SSE requests', async () => {
      const token = await encodeSessionToken(payload, { secret: SECRET })
      const g = guard({ secret: SECRET, allowQueryToken: sseOnlyQueryToken })
      await expect(
        g.canActivate(ctx({ headers: {}, query: { token } }))
      ).rejects.toThrow(UnauthorizedException)
      const request: FakeRequest = { headers: sse, query: { token } }
      expect(await g.canActivate(ctx(request))).toBe(true)
      expect(request.user?.id).toBe('u1')
    })

    it('a subclass override still wins over the option', async () => {
      class AlwaysGuard extends createJwtAuthGuard({
        secret: SECRET,
        allowQueryToken: false,
      }) {
        protected override allowQueryToken(): boolean {
          return true
        }
      }
      const token = await encodeSessionToken(payload, { secret: SECRET })
      const reflector = { getAllAndOverride: () => false } as unknown as Reflector
      expect(
        await new AlwaysGuard(reflector).canActivate(
          ctx({ headers: {}, query: { token } })
        )
      ).toBe(true)
    })
  })

  describe('non-SSE query token warning', () => {
    it('warns once per guard class, without the token, when ?token= authenticates a non-SSE request', async () => {
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined)
      const token = await encodeSessionToken(payload, { secret: SECRET })
      const g = guard({ secret: SECRET })

      expect(await g.canActivate(ctx({ headers: {}, query: { token } }))).toBe(true)
      expect(await g.canActivate(ctx({ headers: {}, query: { token } }))).toBe(true)
      expect(warn).toHaveBeenCalledTimes(1)
      const message = String(warn.mock.calls[0]?.[0])
      expect(message).toMatch(/allowQueryToken/)
      expect(message).toMatch(/sseOnlyQueryToken/)
      expect(message).not.toContain(token)

      // another guard class has its own flag
      expect(
        await guard({ secret: SECRET }).canActivate(ctx({ headers: {}, query: { token } }))
      ).toBe(true)
      expect(warn).toHaveBeenCalledTimes(2)
    })

    it('does not warn on SSE requests, Bearer, or cookies', async () => {
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined)
      const token = await encodeSessionToken(payload, { secret: SECRET })
      const g = guard({ secret: SECRET })

      await g.canActivate(ctx({ headers: sse, query: { token } }))
      await g.canActivate(ctx({ headers: { authorization: `Bearer ${token}` }, query: { token } }))
      await g.canActivate(ctx({ headers: {}, cookies: { 'authjs.session-token': token } }))
      expect(warn).not.toHaveBeenCalled()
    })
  })
})

describe('createJwtAuthGuard — bearerFallthrough', () => {
  const cookie = async () => ({
    'authjs.session-token': await encodeSessionToken(payload, { secret: SECRET }),
  })

  it('default (true): an invalid Bearer falls through to the cookie', async () => {
    const request: FakeRequest = {
      headers: { authorization: 'Bearer garbage' },
      cookies: await cookie(),
    }
    expect(await guard({ secret: SECRET }).canActivate(ctx(request))).toBe(true)
    expect(request.user?.id).toBe('u1')
  })

  it('false: an invalid Bearer is a hard 401, even with a valid cookie or ?token=', async () => {
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request: FakeRequest = {
      headers: { authorization: 'Bearer garbage' },
      query: { token },
      cookies: await cookie(),
    }
    await expect(
      guard({ secret: SECRET, bearerFallthrough: false }).canActivate(ctx(request))
    ).rejects.toThrowError(new UnauthorizedException('Invalid or expired token'))
    expect(request.user).toBeUndefined()
  })

  it('false: a valid Bearer, or no Bearer at all, still authenticates', async () => {
    const g = guard({ secret: SECRET, bearerFallthrough: false })
    const token = await encodeSessionToken(payload, { secret: SECRET })
    expect(await g.canActivate(ctx({ headers: { authorization: `Bearer ${token}` } }))).toBe(true)
    expect(await g.canActivate(ctx({ headers: {}, cookies: await cookie() }))).toBe(true)
  })
})

describe('createJwtAuthGuard — missing secret (deployment error)', () => {
  const saved = { AUTH_SECRET: process.env.AUTH_SECRET, NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET }
  const restore = (name: keyof typeof saved) => {
    if (saved[name] === undefined) delete process.env[name]
    else process.env[name] = saved[name]
  }
  beforeEach(() => {
    delete process.env.AUTH_SECRET
    delete process.env.NEXTAUTH_SECRET
  })
  afterEach(() => {
    restore('AUTH_SECRET')
    restore('NEXTAUTH_SECRET')
    vi.restoreAllMocks()
  })

  it('no secret anywhere → a configuration error (500), never a 401, logged once', async () => {
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
    const createException = vi.fn((_status: 401 | 403, message: string) => new Error(message))
    const g = guard({ createException })
    const token = await encodeSessionToken(payload, { secret: SECRET })
    for (const request of [
      { headers: {} },
      { headers: { authorization: `Bearer ${token}` } },
      { headers: {}, cookies: { 'authjs.session-token': token } },
    ]) {
      const rejected = g.canActivate(ctx(request))
      await expect(rejected).rejects.toThrow(/no secret configured/)
      await expect(rejected).rejects.not.toBeInstanceOf(UnauthorizedException)
    }
    expect(createException).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledTimes(1)
    expect(String(error.mock.calls[0]?.[0])).toMatch(/AUTH_SECRET/)
  })

  it('a secret function returning empty falls back to the env, and fails the same without it', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
    const token = await encodeSessionToken(payload, { secret: SECRET })
    const request = () => ({ headers: { authorization: `Bearer ${token}` } })
    const g = guard({ secret: () => '' })
    await expect(g.canActivate(ctx(request()))).rejects.toThrow(/no secret configured/)
    process.env.NEXTAUTH_SECRET = SECRET
    expect(await g.canActivate(ctx(request()))).toBe(true)
  })

  it('@Public routes and accepted API keys never need the secret', async () => {
    expect(await guard({}, true).canActivate(ctx({ headers: {} }))).toBe(true)
    const Guard = createJwtAuthGuard({ apiKey: { verify: staticApiKey('k-0123456789abcdef') } })
    const reflector = {
      getAllAndOverride: (key: string) => key === ALLOW_SERVICE_TOKEN_KEY,
    } as unknown as Reflector
    expect(
      await new Guard(reflector).canActivate(ctx({ headers: { 'x-api-key': 'k-0123456789abcdef' } }))
    ).toBe(true)
  })
})

describe('createJwtAuthGuard — idle', () => {
  const MIN = 60_000
  const idle = { ms: 30 * MIN }

  async function bearer(claims: Partial<MfJwtPayload>): Promise<FakeRequest> {
    const token = await encodeSessionToken({ ...payload, ...claims }, { secret: SECRET })
    return { headers: { authorization: `Bearer ${token}` } }
  }

  it('an idle token is a 401, the same as a revoked session', async () => {
    const request = await bearer({ activeAt: Date.now() - 32 * MIN })
    const g = guard({ secret: SECRET, idle })
    await expect(g.canActivate(ctx(request))).rejects.toThrow(UnauthorizedException)
    await expect(g.canActivate(ctx(request))).rejects.toThrow('Session is no longer valid')
  })

  it('tolerates touchEveryMs past ms: the web renews activeAt at most that often', async () => {
    const g = guard({ secret: SECRET, idle })
    // older than ms, within ms + the default touchEveryMs (60s)
    const within = await bearer({ activeAt: Date.now() - 30 * MIN - 50_000 })
    expect(await g.canActivate(ctx(within))).toBe(true)
    const custom = guard({ secret: SECRET, idle: { ms: 30 * MIN, touchEveryMs: 5 * MIN } })
    const withinCustom = await bearer({ activeAt: Date.now() - 34 * MIN })
    expect(await custom.canActivate(ctx(withinCustom))).toBe(true)
    const past = await bearer({ activeAt: Date.now() - 36 * MIN })
    await expect(custom.canActivate(ctx(past))).rejects.toThrow(UnauthorizedException)
  })

  it('a token without activeAt (issued before idle was enabled) passes', async () => {
    const request = await bearer({})
    expect(await guard({ secret: SECRET, idle }).canActivate(ctx(request))).toBe(true)
  })

  it('an idle token never reaches resolveUser', async () => {
    const resolveUser = vi.fn()
    class AppGuard extends createJwtAuthGuard({ secret: SECRET, idle }) {
      protected override resolveUser(p: MfJwtPayload) {
        resolveUser()
        return payloadToAuthUser(p)
      }
    }
    const request = await bearer({ activeAt: Date.now() - 60 * MIN })
    await expect(new AppGuard().canActivate(ctx(request))).rejects.toThrow(UnauthorizedException)
    expect(resolveUser).not.toHaveBeenCalled()
  })

  it('an impersonation token (no activeAt: the web cannot renew it) passes', async () => {
    const token = await createImpersonationToken(
      {
        target: payload,
        actor: {
          id: 'admin-1',
          name: 'Admin',
          email: 'admin@b.c',
          role: { id: 'r9', code: 'superadmin', name: 'SuperAdmin' },
        },
        logId: 'log-1',
      },
      { secret: SECRET }
    )
    const request: FakeRequest = { headers: { authorization: `Bearer ${token}` } }
    const g = guard({ secret: SECRET, idle, isImpersonationActive: () => true })
    expect(await g.canActivate(ctx(request))).toBe(true)
    expect(request.user?.isImpersonating).toBe(true)
  })

  it('an idle impersonating session cookie is a 401', async () => {
    const request = await bearer({
      impersonatedUserId: 'u1',
      impersonationLogId: 'log-1',
      originalUserId: 'admin-1',
      activeAt: Date.now() - 32 * MIN,
    })
    const g = guard({ secret: SECRET, idle, isImpersonationActive: () => true })
    await expect(g.canActivate(ctx(request))).rejects.toThrow(UnauthorizedException)
  })

  it('a service token (API key) on a marked route is not subject to idle', async () => {
    const Guard = createJwtAuthGuard({
      secret: SECRET,
      idle,
      apiKey: { verify: staticApiKey('k-0123456789abcdef') },
    })
    const reflector = {
      getAllAndOverride: (key: string) => key === ALLOW_SERVICE_TOKEN_KEY,
    } as unknown as Reflector
    expect(
      await new Guard(reflector).canActivate(ctx({ headers: { 'x-api-key': 'k-0123456789abcdef' } }))
    ).toBe(true)
  })

  it('rejects a configuration that could never renew in time', () => {
    expect(() => createJwtAuthGuard({ idle: { ms: 0 } })).toThrow()
    expect(() => createJwtAuthGuard({ idle: { ms: MIN, touchEveryMs: 2 * MIN } })).toThrow()
  })

  describe('ms as a function (per session)', () => {
    interface TenantUser {
      id: string
      settings: { idleMinutes: number | null }
    }

    /** A guard whose resolveUser loads the user row (here: a fixed one). */
    function tenantGuard(
      idleMinutes: number | null,
      ms: SessionIdleOptions<SessionIdleApiContext<TenantUser>>['ms'],
      resolved = vi.fn()
    ) {
      class AppGuard extends createJwtAuthGuard<TenantUser>({ secret: SECRET, idle: { ms } }) {
        protected override resolveUser(p: MfJwtPayload): TenantUser {
          resolved()
          return { id: p.id, settings: { idleMinutes } }
        }
      }
      return new AppGuard()
    }
    const fromUser = ({ user }: SessionIdleApiContext<TenantUser>) =>
      user.settings.idleMinutes == null ? null : user.settings.idleMinutes * MIN

    it('reads the limit from the resolved user, tolerating touchEveryMs past it', async () => {
      const g = tenantGuard(10, fromUser)
      expect(await g.canActivate(ctx(await bearer({ activeAt: Date.now() - 10 * MIN - 50_000 })))).toBe(true)
      await expect(
        g.canActivate(ctx(await bearer({ activeAt: Date.now() - 12 * MIN })))
      ).rejects.toThrow('Session is no longer valid')
    })

    it('receives the decoded payload and the user, after resolveUser ran', async () => {
      const resolved = vi.fn()
      const ms = vi.fn((_: SessionIdleApiContext<TenantUser>) => 10 * MIN)
      const g = tenantGuard(10, ms, resolved)
      await expect(
        g.canActivate(ctx(await bearer({ tenantId: 't1', activeAt: Date.now() - 60 * MIN })))
      ).rejects.toThrow(UnauthorizedException)
      expect(resolved).toHaveBeenCalledOnce()
      expect(ms).toHaveBeenCalledWith({
        side: 'api',
        token: expect.objectContaining({ id: 'u1', tenantId: 't1' }),
        user: { id: 'u1', settings: { idleMinutes: 10 } },
      })
    })

    it('null or undefined means no idle limit for that session', async () => {
      const request = await bearer({ activeAt: Date.now() - 24 * 60 * MIN })
      expect(await tenantGuard(null, fromUser).canActivate(ctx(request))).toBe(true)
      expect(await tenantGuard(null, () => undefined).canActivate(ctx(request))).toBe(true)
    })

    it('may resolve asynchronously', async () => {
      const g = tenantGuard(10, async (c) => fromUser(c))
      await expect(
        g.canActivate(ctx(await bearer({ activeAt: Date.now() - 12 * MIN })))
      ).rejects.toThrow(UnauthorizedException)
    })

    it('a value at or below touchEveryMs (or not a number) is raised to touchEveryMs, never thrown', async () => {
      for (const value of [10_000, 0, Number.NaN]) {
        const g = tenantGuard(null, () => value)
        // raised to 60s, plus the 60s renewal tolerance
        expect(await g.canActivate(ctx(await bearer({ activeAt: Date.now() - 110_000 })))).toBe(true)
        await expect(
          g.canActivate(ctx(await bearer({ activeAt: Date.now() - 130_000 })))
        ).rejects.toThrow(UnauthorizedException)
      }
    })

    it('skips the construction-time touchEveryMs < ms check', () => {
      expect(() =>
        createJwtAuthGuard({ idle: { ms: () => MIN, touchEveryMs: 10 * MIN } })
      ).not.toThrow()
    })

    it('one object typed with the shared context fits the guard too', () => {
      const shared: SessionIdleOptions = {
        ms: (c: SessionIdleContext) => (c.side === 'api' ? 10 * MIN : 10 * MIN),
      }
      expect(() => createJwtAuthGuard<TenantUser>({ idle: shared })).not.toThrow()
    })
  })

  describe('missingActiveAt', () => {
    it("'authTime' measures a token without activeAt from its login time", async () => {
      const g = guard({ secret: SECRET, idle: { ...idle, missingActiveAt: 'authTime' } })
      await expect(
        g.canActivate(ctx(await bearer({ authTime: Date.now() - 32 * MIN })))
      ).rejects.toThrow('Session is no longer valid')
      expect(await g.canActivate(ctx(await bearer({ authTime: Date.now() - 30 * MIN })))).toBe(true)
    })

    it("'authTime' applies to a function ms as well", async () => {
      const g = guard({
        secret: SECRET,
        idle: { ms: () => 10 * MIN, missingActiveAt: 'authTime' },
      })
      await expect(
        g.canActivate(ctx(await bearer({ authTime: Date.now() - 12 * MIN })))
      ).rejects.toThrow(UnauthorizedException)
    })

    it("'active' (the default) lets a token without activeAt through", async () => {
      const g = guard({ secret: SECRET, idle: { ...idle, missingActiveAt: 'active' } })
      expect(await g.canActivate(ctx(await bearer({ authTime: Date.now() - 60 * MIN })))).toBe(true)
    })
  })
})
