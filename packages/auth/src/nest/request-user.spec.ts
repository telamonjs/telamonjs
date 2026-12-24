import 'reflect-metadata'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, beforeAll, describe, expect, expectTypeOf, it, vi } from 'vitest'
import {
  ConflictException,
  Controller,
  Get,
  Module,
  Query,
  type CallHandler,
  type ExecutionContext,
  type INestApplication,
  type NestInterceptor,
} from '@nestjs/common'
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from '@nestjs/core'
import { Observable, defer, lastValueFrom, of } from 'rxjs'
import { encodeSessionToken } from '../jwt'
import type { AuthUser } from '../types'
import {
  AllowServiceToken,
  Public,
  RequestUserInterceptor,
  createJwtAuthGuard,
  currentUser,
  optionalCurrentUser,
  runAsUser,
  staticApiKey,
} from './index'

const SECRET = 'test-secret-with-at-least-32-characters!!'
const KEY = 'k-0123456789abcdef'

/** Reads the requester far from the request, after the event loop turned. */
async function whoAmI(wait = 0): Promise<string> {
  await sleep(wait)
  return currentUser().id
}

@Controller()
class WhoController {
  @Get('promise')
  async promise(@Query('wait') wait?: string) {
    return { before: currentUser().id, after: await whoAmI(Number(wait ?? 0)) }
  }

  /** Lazy: the user is read when Nest subscribes, not when the handler returns. */
  @Get('observable')
  observable(@Query('wait') wait?: string) {
    return defer(async () => ({ before: currentUser().id, after: await whoAmI(Number(wait ?? 0)) }))
  }

  @Get('throws')
  async throws() {
    throw new ConflictException(`refused for ${await whoAmI()}`)
  }

  @Public()
  @Get('public')
  open() {
    return { user: optionalCurrentUser() }
  }

  @Public()
  @Get('public-strict')
  openStrict() {
    return attempt(() => currentUser())
  }

  @AllowServiceToken()
  @Get('service')
  service() {
    return { user: optionalCurrentUser()?.id ?? null, ...attempt(() => currentUser()) }
  }
}

/** The message of what `read` throws. */
function attempt(read: () => unknown): { error: string | null } {
  try {
    read()
    return { error: null }
  } catch (error) {
    return { error: (error as Error).message }
  }
}

const seenByNext: string[] = []

/** Registered after: what an app's own interceptor (an audit) sees. */
class NextInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    seenByNext.push(optionalCurrentUser()?.id ?? 'nobody')
    return next.handle()
  }
}

const JwtAuthGuard = createJwtAuthGuard({ secret: SECRET, apiKey: { verify: staticApiKey(KEY) } })

@Module({
  controllers: [WhoController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: RequestUserInterceptor },
    { provide: APP_INTERCEPTOR, useClass: NextInterceptor },
  ],
})
class AppModule {}

describe('RequestUserInterceptor (real Nest application)', () => {
  let app: INestApplication
  let base = ''

  beforeAll(async () => {
    app = await NestFactory.create(AppModule, { logger: false })
    await app.listen(0, '127.0.0.1')
    base = await app.getUrl()
  })
  afterAll(() => app.close())

  async function get(path: string, id?: string, headers: Record<string, string> = {}) {
    const token = id
      ? await encodeSessionToken(
          { id, email: `${id}@example.test`, role: { id: 'r', code: 'r', name: 'R' }, permissions: [] },
          { secret: SECRET }
        )
      : undefined
    const res = await fetch(`${base}/${path}`, {
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    })
    return { status: res.status, body: (await res.json()) as Record<string, unknown> }
  }

  it.each(['promise', 'observable'])('%s handler: the requester, before and after an await', async path => {
    expect(await get(path, 'u1')).toEqual({ status: 200, body: { before: 'u1', after: 'u1' } })
  })

  it.each(['promise', 'observable'])('%s handler: concurrent requests never mix users', async path => {
    // the first to arrive answers last, so each request reads its user while others are open
    const ids = ['u1', 'u2', 'u3', 'u4']
    const answers = await Promise.all(ids.map((id, i) => get(`${path}?wait=${(ids.length - i) * 25}`, id)))
    expect(answers.map(a => a.body)).toEqual(ids.map(id => ({ before: id, after: id })))
  })

  it('an exception of the handler keeps its status, and the next request its own user', async () => {
    const failed = await get('throws', 'u1')
    expect(failed.status).toBe(409)
    expect(failed.body.message).toBe('refused for u1')
    expect((await get('promise', 'u2')).body.after).toBe('u2')
  })

  it('@Public(): optionalCurrentUser() is null and currentUser() throws', async () => {
    expect((await get('public')).body).toEqual({ user: null })
    expect((await get('public-strict')).body.error).toMatch(/no user.*optionalCurrentUser/s)
  })

  it('service token: no user, even though the request is authenticated; a session on the same route has one', async () => {
    const service = await get('service', undefined, { 'x-api-key': KEY })
    expect(service.status).toBe(200)
    expect(service.body.user).toBeNull()
    expect(service.body.error).toMatch(/no user/)
    expect((await get('service', 'u1')).body).toEqual({ user: 'u1', error: null })
  })

  it('an interceptor registered after it reads the requester too', async () => {
    seenByNext.length = 0
    await get('promise', 'u7')
    expect(seenByNext).toEqual(['u7'])
  })

  it('leaves nothing behind outside the request', async () => {
    await get('promise', 'u1')
    expect(() => currentUser()).toThrow(/RequestUserInterceptor/)
  })
})

describe('RequestUserInterceptor — other contexts', () => {
  it('passes a non-HTTP context through untouched', async () => {
    const handled = of('done')
    const context = { getType: () => 'rpc' } as unknown as ExecutionContext
    const result = new RequestUserInterceptor().intercept(context, { handle: () => handled })
    expect(result).toBe(handled)
    expect(await lastValueFrom(result)).toBe('done')
  })
})

describe('without a context', () => {
  it('both readers throw, naming the interceptor and runAsUser', () => {
    expect(() => currentUser()).toThrow(/RequestUserInterceptor.*runAsUser/s)
    expect(() => optionalCurrentUser()).toThrow(/RequestUserInterceptor.*runAsUser/s)
  })
})

describe('runAsUser', () => {
  const user: AuthUser = {
    id: 'job-owner',
    email: 'job@example.test',
    role: { id: 'r', code: 'r', name: 'R' },
    roles: [],
    permissions: [],
  }

  it('gives a sync and an async function the user, and returns its result', async () => {
    expect(await runAsUser(user, () => currentUser().id)).toBe('job-owner')
    expect(await runAsUser(user, () => whoAmI(1))).toBe('job-owner')
    expect(() => currentUser()).toThrow()
  })

  it('a lazy thenable (a Prisma query) runs inside the context', async () => {
    const query: PromiseLike<string> = {
      then: (resolve, reject) => Promise.resolve().then(() => currentUser().id).then(resolve, reject),
    }
    expect(await runAsUser(user, () => query)).toBe('job-owner')
  })

  it('rejects with what the function throws, sync or not', async () => {
    const boom = new Error('boom')
    await expect(runAsUser(user, () => { throw boom })).rejects.toBe(boom)
    await expect(runAsUser(user, () => Promise.reject(boom))).rejects.toBe(boom)
  })

  it('nests: the inner user inside, the outer one after', async () => {
    const seen = await runAsUser(user, async () => {
      const inner = await runAsUser({ ...user, id: 'inner' }, () => whoAmI(1))
      return [inner, currentUser().id]
    })
    expect(seen).toEqual(['inner', 'job-owner'])
  })

  it('null stands for a request without a user', async () => {
    expect(await runAsUser(null, () => optionalCurrentUser())).toBeNull()
    await expect(runAsUser(null, () => currentUser())).rejects.toThrow(/no user/)
  })

  it('types: AuthUser by default, the app user when named', () => {
    expectTypeOf(() => currentUser()).returns.toEqualTypeOf<AuthUser>()
    expectTypeOf(() => currentUser<{ id: string; tenantId: string }>()).returns.toEqualTypeOf<{ id: string; tenantId: string }>()
    expectTypeOf(() => optionalCurrentUser()).returns.toEqualTypeOf<AuthUser | null>()
    expectTypeOf(runAsUser<AuthUser, number>).returns.toEqualTypeOf<Promise<number>>()
  })
})

describe('two copies of the package', () => {
  it('share one context (Symbol.for on globalThis)', async () => {
    vi.resetModules()
    const copy = await import('./request-user')
    expect(copy.currentUser).not.toBe(currentUser)
    expect(await runAsUser({ id: 'u1' }, () => copy.currentUser().id)).toBe('u1')
  })
})
