import {
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Injectable,
  Module,
  RequestMethod,
  SetMetadata,
  UseGuards,
} from '@nestjs/common'
// `.js`: @nestjs/common has no `exports` map, so Node16 resolution needs the file name.
import { METHOD_METADATA } from '@nestjs/common/constants.js'
import type {
  CanActivate,
  DynamicModule,
  ExecutionContext,
  InjectionToken,
  OptionalFactoryDependency,
  Type,
} from '@nestjs/common'
import { QueueControllerBase } from './queue-controller-base.js'
import { mapQueueHttpError } from './errors.js'
import {
  DEFAULT_SSE_MAX_AGE_MS,
  PERMISSIONS_METADATA_KEY,
  QUEUE_HTTP_DEPS,
  QUEUE_HTTP_GET_ACTOR,
} from './constants.js'
import { handleGetRedisMetrics, type QueueHttpDeps, type QueueHttpMessages } from '../http/index.js'
import { messageFor } from '../http/helpers.js'
import type { ActorRequest, GetActorFn, QueueAuthorizeFn } from './types.js'

/**
 * Permissions a route requires, as `@telamonjs/permissions`' `@Permissions()`
 * takes them: a string is one permission; an array is a list of clauses
 * (OR between entries, an inner array is AND).
 */
type QueueRoutePermission = string | Array<string | string[]>

/** A route handler's name: `QueueControllerBase`'s public members, plus the `redisMetrics` route. */
type QueueRouteName = keyof QueueControllerBase | 'getRedisMetrics'

export interface QueueHttpModuleOptions {
  /**
   * Builds the deps the handlers run against — usually returns your app's
   * `queues` (a `QueueSource`, preferably `queueSourceFromRegistry` when
   * this process doesn't own every job class) / JobConfigStore / contracts
   * singletons.
   */
  depsFactory: (...args: never[]) => QueueHttpDeps | Promise<QueueHttpDeps>
  /** Tokens injected into `depsFactory`, in order (same convention as any Nest `useFactory`). */
  inject?: Array<InjectionToken | OptionalFactoryDependency>
  /**
   * Applied to every route via `@UseGuards(...guards)`. A guard class is
   * instantiated through this module's DI (register its own dependencies
   * there, e.g. by importing the module that provides them) — pass an
   * instance instead to sidestep DI entirely.
   */
  guards?: Array<Type<CanActivate> | CanActivate>
  /**
   * Required by every `GET` route (stats, jobs, history, configs, the SSE
   * stream). Declared as permission metadata that `@telamonjs/permissions`'
   * guard enforces (global or in `guards`). Omitted: read routes declare
   * nothing, so any request that gets past your guards can read.
   */
  readPermission?: QueueRoutePermission
  /**
   * Required by every `POST`/`PATCH` route (dispatch, retry, remove,
   * promote, bulk, queue actions, job config edits and toggles). Same
   * mechanism as `readPermission`. Omitted: any request that gets past your
   * guards can write.
   */
  writePermission?: QueueRoutePermission
  /**
   * For an app without `@telamonjs/permissions`: a callback run by a guard
   * this module adds to every route, after `guards` — `'read'` on `GET`
   * routes (SSE and Redis metrics included), `'write'` on `POST`/`PATCH`,
   * with `request.user` and the request. `false` answers 403, with the
   * `forbidden` message (`messages`; default `Forbidden resource`). Mutually
   * exclusive with `readPermission`/`writePermission` (`forRoot()` throws
   * when both are given).
   *
   * @example
   * ```ts
   * authorize: (access, user) => (user as AppUser | undefined)?.role === 'ADMIN' || access === 'read'
   * ```
   */
  authorize?: QueueAuthorizeFn
  /**
   * Your own decorators, for an app with its own guard stack: `controller`
   * goes on every controller this module mounts (a host guard, a tenant-skip
   * marker, `@SkipThrottle()`), `read` on every `GET` route (SSE included)
   * and `write` on every `POST`/`PATCH` route (e.g. `Roles('ADMIN')`). Same
   * read/write split as `readPermission`/`writePermission`, applied on top of
   * them and of `guards`; each `forRoot()` call gets its own copy, so they
   * never leak onto `QueueControllerBase`.
   *
   * `routes` targets single routes by handler name (`events` is the SSE
   * stream, `getRedisMetrics` the `redisMetrics` route), applied after
   * `read`/`write`. `forRoot()` throws on a name that is not a mounted route.
   *
   * @example
   * ```ts
   * decorators: { routes: { events: [SkipThrottle()] } } // a long-lived stream, not a burst
   * ```
   */
  decorators?: {
    controller?: ClassDecorator[]
    read?: MethodDecorator[]
    write?: MethodDecorator[]
    routes?: Partial<Record<QueueRouteName, MethodDecorator[]>>
  }
  /**
   * Mounts `GET /admin/metrics/redis`, the route the ui dashboard's Redis
   * panel reads, answering `getRedisConnectionMetrics(deps.redis)` (501 when
   * the deps carry no `redis`). A read route: `guards`, `readPermission` and
   * the `controller`/`read` decorators apply. Off by default, so it can't
   * shadow a route of the same path the app already serves.
   * @default false
   */
  redisMetrics?: boolean
  /**
   * Replaces the user-facing messages the routes answer with (e.g. to
   * translate them), by key — a string, or a function of the key's params.
   * Merged over any `messages` the `depsFactory` returns; keys left out keep
   * their English defaults. Keys: see `QueueHttpMessageParams`.
   */
  messages?: QueueHttpMessages
  /** Populates `triggeredBy`/`updatedBy` from the request — this package never assumes an auth/user shape. */
  getActor: GetActorFn
  /**
   * Longest an SSE stream (`GET /queue/events`) stays open, in ms. Guards run
   * once, when a stream opens; ending it here makes the client reconnect
   * through them again, so an expired token, a revoked session or a removed
   * `readPermission` stops the feed within this time. The ui dashboard
   * reconnects on its own.
   * @default 300_000 (5 minutes)
   */
  sseMaxAgeMs?: number
}

/**
 * Gives `target` its own copy of every route handler of `routes` that needs a
 * permission or a decorator, and declares them there. Nest reads handler
 * metadata off the method function, and the inherited ones are shared by
 * every `forRoot()` call — so each bound controller gets a wrapper carrying
 * the route metadata of the original plus its own permissions/decorators.
 * Returns the names of the routes it found.
 */
function bindRoutes(target: Type<object>, routes: object, options: QueueHttpModuleOptions): string[] {
  const { readPermission: read, writePermission: write, decorators = {} } = options
  const perRoute: Partial<Record<string, MethodDecorator[]>> = decorators.routes ?? {}
  const source = routes as Record<string, unknown>
  const found: string[] = []

  for (const name of Object.getOwnPropertyNames(source)) {
    const handler = source[name]
    if (name === 'constructor' || typeof handler !== 'function') continue
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler)
    if (method === undefined) continue // not a route
    found.push(name)

    const isRead = method === RequestMethod.GET
    const permission = isRead ? read : write
    const extra = [...((isRead ? decorators.read : decorators.write) ?? []), ...(perRoute[name] ?? [])]
    if (permission === undefined && extra.length === 0) continue

    const wrapper = function (this: unknown, ...args: unknown[]): unknown {
      return (handler as (...a: unknown[]) => unknown).apply(this, args)
    }
    // Swagger names operations `${Controller}_${fn.name}`: keep the route's name
    Object.defineProperty(wrapper, 'name', { value: name })
    for (const key of Reflect.getOwnMetadataKeys(handler)) {
      Reflect.defineMetadata(key, Reflect.getOwnMetadata(key, handler), wrapper)
    }
    if (permission !== undefined) {
      SetMetadata(PERMISSIONS_METADATA_KEY, typeof permission === 'string' ? [permission] : permission)(
        wrapper
      )
    }
    let descriptor: PropertyDescriptor = { value: wrapper, writable: true, configurable: true }
    for (const decorate of extra) descriptor = decorate(target.prototype, name, descriptor) ?? descriptor
    Object.defineProperty(target.prototype, name, descriptor)
  }
  return found
}

/**
 * The guard behind `authorize`: the route's HTTP method picks the access kind.
 * A class, so DI hands it the deps and their merged `messages`.
 */
function authorizeGuard(authorize: QueueAuthorizeFn): Type<CanActivate> {
  @Injectable()
  class QueueAuthorizeGuard implements CanActivate {
    @Inject(QUEUE_HTTP_DEPS)
    private readonly deps!: QueueHttpDeps

    async canActivate(context: ExecutionContext): Promise<boolean> {
      const method: unknown = Reflect.getMetadata(METHOD_METADATA, context.getHandler())
      const request = context.switchToHttp().getRequest<ActorRequest>()
      const access = method === RequestMethod.GET ? 'read' : 'write'
      if (await authorize(access, request.user, request)) return true
      throw new ForbiddenException(messageFor(this.deps, 'forbidden', { access }))
    }
  }
  return QueueAuthorizeGuard
}

/**
 * Wires the pure `./http` handlers + the SSE route to a NestJS controller.
 * `@nestjs/common`/`@nestjs/core` are optional peers — only a consumer that
 * imports `./nestjs` pays for them.
 */
@Module({})
export class QueueHttpModule {
  static forRoot(options: QueueHttpModuleOptions): DynamicModule {
    const { depsFactory, inject = [], getActor, messages, authorize } = options
    const { sseMaxAgeMs = DEFAULT_SSE_MAX_AGE_MS } = options
    // setTimeout fires at once outside 1..2^31-1: every stream would end on open
    if (!(sseMaxAgeMs >= 1 && sseMaxAgeMs <= 2 ** 31 - 1)) {
      throw new Error('QueueHttpModule.forRoot(): sseMaxAgeMs must be from 1 to 2147483647 (ms)')
    }

    // An empty list would declare `[]`, which leaves the routes open: fail at boot
    const permissions = { readPermission: options.readPermission, writePermission: options.writePermission }
    if (authorize) {
      for (const [option, value] of Object.entries(permissions)) {
        if (value !== undefined) {
          throw new Error(`QueueHttpModule.forRoot(): authorize and ${option} are mutually exclusive`)
        }
      }
    }
    const guards = [...(options.guards ?? []), ...(authorize ? [authorizeGuard(authorize)] : [])]
    for (const [option, value] of Object.entries(permissions)) {
      const empty = (v: unknown): boolean => Array.isArray(v) && v.length === 0
      if (empty(value) || (Array.isArray(value) && value.some(empty))) {
        throw new Error(`QueueHttpModule.forRoot(): ${option} must not be an empty list`)
      }
    }

    @UseGuards(...guards)
    @Controller('queue')
    class BoundQueueController extends QueueControllerBase {
      protected override readonly sseMaxAgeMs = sseMaxAgeMs
    }
    const routeNames = bindRoutes(BoundQueueController, QueueControllerBase.prototype, options)
    const controllers: Array<Type<object>> = [BoundQueueController]

    if (options.redisMetrics) {
      // Outside `queue`: this is the path the ui adapter reads
      @UseGuards(...guards)
      @Controller('admin/metrics')
      class BoundRedisMetricsController {
        @Inject(QUEUE_HTTP_DEPS)
        private readonly deps!: QueueHttpDeps

        @Get('redis')
        async getRedisMetrics() {
          try {
            return await handleGetRedisMetrics(this.deps)
          } catch (err) {
            mapQueueHttpError(err)
          }
        }
      }
      routeNames.push(...bindRoutes(BoundRedisMetricsController, BoundRedisMetricsController.prototype, options))
      controllers.push(BoundRedisMetricsController)
    }
    for (const name of Object.keys(options.decorators?.routes ?? {})) {
      if (!routeNames.includes(name)) {
        throw new Error(`QueueHttpModule.forRoot(): decorators.routes.${name} is not a mounted route`)
      }
    }

    for (const controller of controllers) {
      for (const decorate of options.decorators?.controller ?? []) decorate(controller)
    }

    return {
      module: QueueHttpModule,
      controllers,
      providers: [
        {
          provide: QUEUE_HTTP_DEPS,
          useFactory: messages
            ? async (...args: never[]): Promise<QueueHttpDeps> => {
                const deps = await depsFactory(...args)
                return { ...deps, messages: { ...deps.messages, ...messages } }
              }
            : depsFactory,
          inject,
        },
        { provide: QUEUE_HTTP_GET_ACTOR, useValue: getActor },
      ],
    }
  }
}
