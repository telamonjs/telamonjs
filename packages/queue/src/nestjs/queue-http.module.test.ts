import { describe, it, expect, vi } from 'vitest'
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants'
import { RequestMethod, SetMetadata } from '@nestjs/common'
import type { CanActivate } from '@nestjs/common'
import { PERMISSIONS_KEY } from '@telamonjs/permissions/nest'
import { QueueHttpModule } from './queue-http.module.js'
import { QueueControllerBase } from './queue-controller-base.js'
import { QUEUE_HTTP_DEPS, QUEUE_HTTP_GET_ACTOR, PERMISSIONS_METADATA_KEY } from './constants.js'

type AnyController = new (...args: unknown[]) => unknown

describe('QueueHttpModule.forRoot', () => {
  it('registers exactly one controller mounted at the "queue" path', () => {
    const dynamicModule = QueueHttpModule.forRoot({ depsFactory: vi.fn(), getActor: vi.fn() })

    expect(dynamicModule.module).toBe(QueueHttpModule)
    expect(dynamicModule.controllers).toHaveLength(1)
    const [controller] = dynamicModule.controllers as AnyController[]
    expect(Reflect.getMetadata(PATH_METADATA, controller)).toBe('queue')
  })

  it('provides QUEUE_HTTP_DEPS via the given depsFactory/inject and QUEUE_HTTP_GET_ACTOR via useValue', () => {
    const depsFactory = vi.fn()
    const getActor = vi.fn()
    const TOKEN = Symbol('some-token')

    const dynamicModule = QueueHttpModule.forRoot({ depsFactory, getActor, inject: [TOKEN] })

    expect(dynamicModule.providers).toEqual(
      expect.arrayContaining([
        { provide: QUEUE_HTTP_DEPS, useFactory: depsFactory, inject: [TOKEN] },
        { provide: QUEUE_HTTP_GET_ACTOR, useValue: getActor },
      ])
    )
  })

  it('merges `messages` over the ones depsFactory returns', async () => {
    const depsFactory = vi.fn(async (token: string) => ({
      token,
      messages: { invalidOffset: 'from deps', unknownQueue: 'from deps' },
    }))
    const dynamicModule = QueueHttpModule.forRoot({
      depsFactory: depsFactory as never,
      getActor: vi.fn(),
      inject: ['TOKEN'],
      messages: { unknownQueue: 'from forRoot' },
    })

    const depsProvider = (
      dynamicModule.providers as Array<{ provide: unknown; useFactory?: (...a: unknown[]) => unknown }>
    ).find(p => p.provide === QUEUE_HTTP_DEPS)
    await expect(depsProvider?.useFactory?.('t')).resolves.toEqual({
      token: 't',
      messages: { invalidOffset: 'from deps', unknownQueue: 'from forRoot' },
    })
  })

  it('defaults `inject` to an empty array when omitted', () => {
    const depsFactory = vi.fn()
    const dynamicModule = QueueHttpModule.forRoot({ depsFactory, getActor: vi.fn() })

    const depsProvider = (
      dynamicModule.providers as Array<{ provide: unknown; inject?: unknown[] }>
    ).find(p => p.provide === QUEUE_HTTP_DEPS)
    expect(depsProvider?.inject).toEqual([])
  })

  it('applies the given guard classes to the controller via @UseGuards', () => {
    class FakeGuard implements CanActivate {
      canActivate() {
        return true
      }
    }

    const dynamicModule = QueueHttpModule.forRoot({
      depsFactory: vi.fn(),
      getActor: vi.fn(),
      guards: [FakeGuard],
    })

    const [controller] = dynamicModule.controllers as AnyController[]
    expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([FakeGuard])
  })

  it('applies no guards when none are given (route is unprotected)', () => {
    const dynamicModule = QueueHttpModule.forRoot({ depsFactory: vi.fn(), getActor: vi.fn() })
    const [controller] = dynamicModule.controllers as AnyController[]
    expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([])
  })

  it('each forRoot() call produces an independently bound controller class', () => {
    const first = QueueHttpModule.forRoot({ depsFactory: vi.fn(), getActor: vi.fn() })
    const second = QueueHttpModule.forRoot({ depsFactory: vi.fn(), getActor: vi.fn() })

    const [c1] = first.controllers as AnyController[]
    const [c2] = second.controllers as AnyController[]
    expect(c1).not.toBe(c2)
  })

  describe('sseMaxAgeMs', () => {
    const maxAgeOf = (dynamicModule: ReturnType<typeof QueueHttpModule.forRoot>) => {
      const [controller] = dynamicModule.controllers as AnyController[]
      return (new controller() as { sseMaxAgeMs: number }).sseMaxAgeMs
    }

    it('bounds every SSE stream to 5 minutes by default, or to the given value', () => {
      const base = { depsFactory: vi.fn(), getActor: vi.fn() }
      expect(maxAgeOf(QueueHttpModule.forRoot(base))).toBe(300_000)
      expect(maxAgeOf(QueueHttpModule.forRoot({ ...base, sseMaxAgeMs: 60_000 }))).toBe(60_000)
    })

    it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 31])(
      'throws at boot for %s (setTimeout would fire at once and loop reconnects)',
      sseMaxAgeMs => {
        expect(() =>
          QueueHttpModule.forRoot({ depsFactory: vi.fn(), getActor: vi.fn(), sseMaxAgeMs })
        ).toThrow(/sseMaxAgeMs/)
      }
    )
  })

  it('mounts a second controller at "admin/metrics" (the ui adapter path) only with redisMetrics', () => {
    const withMetrics = QueueHttpModule.forRoot({
      depsFactory: vi.fn(),
      getActor: vi.fn(),
      redisMetrics: true,
    })
    const paths = (withMetrics.controllers as AnyController[]).map(c =>
      Reflect.getMetadata(PATH_METADATA, c)
    )
    expect(paths).toEqual(['queue', 'admin/metrics'])
  })

  it('applies decorators to the bound controller only, never to the base class', () => {
    const dynamicModule = QueueHttpModule.forRoot({
      depsFactory: vi.fn(),
      getActor: vi.fn(),
      decorators: {
        controller: [SetMetadata('class-mark', 'c')],
        read: [SetMetadata('route-mark', 'r')],
        write: [SetMetadata('route-mark', 'w')],
      },
    })
    const [controller] = dynamicModule.controllers as AnyController[]
    const proto = (c: AnyController) => c.prototype as Record<string, object>

    expect(Reflect.getMetadata('class-mark', controller)).toBe('c')
    expect(Reflect.getMetadata('route-mark', proto(controller).getStats)).toBe('r')
    expect(Reflect.getMetadata('route-mark', proto(controller).dispatch)).toBe('w')
    expect(Reflect.getMetadata('class-mark', QueueControllerBase)).toBeUndefined()
    const base = proto(QueueControllerBase as never)
    expect(Reflect.getMetadata('route-mark', base.getStats)).toBeUndefined()
    expect(Reflect.getMetadata('route-mark', base.dispatch)).toBeUndefined()
  })

  describe('decorators.routes', () => {
    const proto = (c: AnyController) => c.prototype as Record<string, object>
    // Records the order decorators run in, per route
    const mark = (label: string, calls: string[]): MethodDecorator => (_target, key) => {
      calls.push(`${String(key)}:${label}`)
    }

    it('applies a route decorator to that route only, keeping its name', () => {
      const dynamicModule = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        decorators: { routes: { events: [SetMetadata('skip-throttle', true)] } },
      })
      const [controller] = dynamicModule.controllers as AnyController[]

      expect(Reflect.getMetadata('skip-throttle', proto(controller).events)).toBe(true)
      expect((proto(controller).events as { name: string }).name).toBe('events')
      expect(Reflect.getMetadata(METHOD_METADATA, proto(controller).events)).toBe(RequestMethod.GET)
      expect(Reflect.getMetadata('skip-throttle', proto(controller).getStats)).toBeUndefined()
      expect(
        Reflect.getMetadata('skip-throttle', proto(QueueControllerBase as never).events)
      ).toBeUndefined()
    })

    it('runs after the read/write decorators and keeps the permission', () => {
      const calls: string[] = []
      const dynamicModule = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        readPermission: 'queue.read',
        decorators: { read: [mark('read', calls)], routes: { events: [mark('route', calls)] } },
      })
      const [controller] = dynamicModule.controllers as AnyController[]

      expect(calls.filter(c => c.startsWith('events:'))).toEqual(['events:read', 'events:route'])
      expect(Reflect.getMetadata(PERMISSIONS_KEY, proto(controller).events)).toEqual(['queue.read'])
    })

    it('reaches the Redis metrics route when it is mounted', () => {
      const dynamicModule = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        redisMetrics: true,
        decorators: { routes: { getRedisMetrics: [SetMetadata('route-mark', 'm')] } },
      })
      const [, metrics] = dynamicModule.controllers as AnyController[]
      expect(Reflect.getMetadata('route-mark', proto(metrics).getRedisMetrics)).toBe('m')
    })

    // A typo would leave e.g. a Roles() decorator off its route without a word
    it('throws at boot for a name that is not a mounted route', () => {
      const base = { depsFactory: vi.fn(), getActor: vi.fn() }
      expect(() =>
        QueueHttpModule.forRoot({
          ...base,
          decorators: { routes: { evnts: [SetMetadata('x', 1)] } as never },
        })
      ).toThrow(/decorators\.routes\.evnts/)
      expect(() =>
        QueueHttpModule.forRoot({
          ...base,
          decorators: { routes: { getRedisMetrics: [SetMetadata('x', 1)] } },
        })
      ).toThrow(/getRedisMetrics/)
    })
  })

  describe('readPermission / writePermission', () => {
    const routeNames = Object.getOwnPropertyNames(QueueControllerBase.prototype).filter(
      name =>
        name !== 'constructor' &&
        Reflect.getMetadata(
          METHOD_METADATA,
          (QueueControllerBase.prototype as unknown as Record<string, object>)[name]
        ) !== undefined
    )
    const handlerOf = (controller: AnyController, name: string) =>
      (controller.prototype as Record<string, object>)[name]
    const isRead = (name: string) =>
      Reflect.getMetadata(METHOD_METADATA, handlerOf(QueueControllerBase as never, name)) ===
      RequestMethod.GET

    // Swagger builds operationId from the handler's function name: a shared
    // "wrapper" name made every route's id collide (invalid OpenAPI)
    it('keeps each wrapped handler named after its route', () => {
      const dynamicModule = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        readPermission: 'queue.read',
        writePermission: 'queue.write',
      })
      const [controller] = dynamicModule.controllers as AnyController[]
      for (const name of routeNames) {
        expect((handlerOf(controller, name) as { name: string }).name).toBe(name)
      }
    })

    it('uses the exact metadata key @telamonjs/permissions reads', () => {
      expect(PERMISSIONS_METADATA_KEY).toBe(PERMISSIONS_KEY)
    })

    it('scans the routes of the controller, SSE included', () => {
      expect(routeNames).toEqual(
        expect.arrayContaining(['events', 'getStats', 'dispatch', 'getJobConfigHistory'])
      )
    })

    it('declares readPermission on every GET route and writePermission on every other route', () => {
      const dynamicModule = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        readPermission: 'queue.read',
        writePermission: ['queue.write', ['queue.read', 'queue.admin']],
      })
      const [controller] = dynamicModule.controllers as AnyController[]

      for (const name of routeNames) {
        expect(Reflect.getMetadata(PERMISSIONS_KEY, handlerOf(controller, name)), name).toEqual(
          isRead(name) ? ['queue.read'] : ['queue.write', ['queue.read', 'queue.admin']]
        )
      }
      expect(isRead('events')).toBe(true)
      expect(isRead('dispatch')).toBe(false)
      expect(isRead('updateJobConfig')).toBe(false)
    })

    it('keeps the route metadata on the re-bound handlers', () => {
      const dynamicModule = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        readPermission: 'queue.read',
        writePermission: 'queue.write',
      })
      const [controller] = dynamicModule.controllers as AnyController[]

      for (const name of routeNames) {
        const base = handlerOf(QueueControllerBase as never, name)
        const bound = handlerOf(controller, name)
        expect(Reflect.getMetadata(PATH_METADATA, bound)).toBe(
          Reflect.getMetadata(PATH_METADATA, base)
        )
        expect(Reflect.getMetadata(METHOD_METADATA, bound)).toBe(
          Reflect.getMetadata(METHOD_METADATA, base)
        )
      }
    })

    it('declares no permission at all when neither option is given (unchanged behaviour)', () => {
      const dynamicModule = QueueHttpModule.forRoot({ depsFactory: vi.fn(), getActor: vi.fn() })
      const [controller] = dynamicModule.controllers as AnyController[]

      for (const name of routeNames) {
        expect(Reflect.getMetadata(PERMISSIONS_KEY, handlerOf(controller, name))).toBeUndefined()
      }
      expect(Reflect.getMetadata(PERMISSIONS_KEY, controller)).toBeUndefined()
    })

    it('applies only the given side when one option is omitted', () => {
      const dynamicModule = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        writePermission: 'queue.write',
      })
      const [controller] = dynamicModule.controllers as AnyController[]

      expect(Reflect.getMetadata(PERMISSIONS_KEY, handlerOf(controller, 'getStats'))).toBeUndefined()
      expect(Reflect.getMetadata(PERMISSIONS_KEY, handlerOf(controller, 'dispatch'))).toEqual([
        'queue.write',
      ])
    })

    it('throws at boot when a permission is an empty list (it would leave the routes open)', () => {
      const base = { depsFactory: vi.fn(), getActor: vi.fn() }
      expect(() => QueueHttpModule.forRoot({ ...base, readPermission: [] })).toThrow(
        /readPermission/
      )
      expect(() => QueueHttpModule.forRoot({ ...base, writePermission: [] })).toThrow(
        /writePermission/
      )
      expect(() =>
        QueueHttpModule.forRoot({ ...base, writePermission: ['queue.write', []] })
      ).toThrow(/writePermission/)
    })

    it('throws at boot when authorize is combined with a permission option', () => {
      const base = { depsFactory: vi.fn(), getActor: vi.fn(), authorize: () => true }
      expect(() => QueueHttpModule.forRoot({ ...base, readPermission: 'queue.read' })).toThrow(
        /authorize.*readPermission/
      )
      expect(() => QueueHttpModule.forRoot({ ...base, writePermission: 'queue.write' })).toThrow(
        /authorize/
      )
    })

    it('keeps route names and declares no permission metadata with authorize', () => {
      const dynamicModule = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        authorize: () => true,
      })
      const [controller] = dynamicModule.controllers as AnyController[]
      for (const name of routeNames) {
        expect((handlerOf(controller, name) as { name: string }).name).toBe(name)
        expect(Reflect.getMetadata(PERMISSIONS_KEY, handlerOf(controller, name))).toBeUndefined()
      }
    })

    it('does not leak permissions between forRoot() calls or onto the base class', () => {
      const first = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        writePermission: 'a.write',
      })
      const second = QueueHttpModule.forRoot({
        depsFactory: vi.fn(),
        getActor: vi.fn(),
        writePermission: 'b.write',
      })
      const [c1] = first.controllers as AnyController[]
      const [c2] = second.controllers as AnyController[]

      expect(Reflect.getMetadata(PERMISSIONS_KEY, handlerOf(c1, 'dispatch'))).toEqual(['a.write'])
      expect(Reflect.getMetadata(PERMISSIONS_KEY, handlerOf(c2, 'dispatch'))).toEqual(['b.write'])
      expect(
        Reflect.getMetadata(PERMISSIONS_KEY, handlerOf(QueueControllerBase as never, 'dispatch'))
      ).toBeUndefined()
    })
  })
})
