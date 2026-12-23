import {
  Inject,
  Injectable,
  Logger,
  SetMetadata,
  type CallHandler,
  type CustomDecorator,
  type ExecutionContext,
  type InjectionToken,
  type NestInterceptor,
  type Type,
} from '@nestjs/common'
import { catchError, concatMap, defer, tap, type Observable } from 'rxjs'
import { DEFAULT_REDACT_KEYS, computeDiff, redactPayload } from '../audit.js'

/**
 * One audit row, ready for the app to persist. `AuditEntry<true>` is what an
 * interceptor built with `anonymous: true` writes: `userId` may be missing
 * there. Plain `AuditEntry` keeps it required.
 */
export interface AuditEntry<Anonymous extends boolean = false> {
  /** What the `tenant` option resolved; absent without it, or when it resolved nothing. */
  tenantId?: string
  /** Absent only with `anonymous: true`, on a request nobody signed. */
  userId: Anonymous extends true ? string | undefined : string
  /** `request.user.originalUser.id` while impersonating. */
  impersonatedBy?: string
  /** `CREATE` (POST), `UPDATE` (PUT, PATCH), `DELETE`, or the HTTP method for anything else. */
  action: 'CREATE' | 'UPDATE' | 'DELETE' | (string & {})
  entityType: string
  entityId?: string
  /**
   * The request body, redacted; absent when the body is empty. With `diff`
   * and a `before` record, `{ field: { old, new } }` instead (`computeDiff`).
   */
  changes?: unknown
  /** What the `before` option resolved (the record as it was), redacted; absent when it resolved nothing. */
  before?: unknown
  /**
   * `request.ip` (set Express's `trust proxy` so it reads `X-Forwarded-For`),
   * or what the `ip` option resolves.
   */
  ipAddress?: string
  userAgent?: string
  method: string
  /** Request path, without the query string or an absolute-form `scheme://host`. */
  path: string
  statusCode: number
}

export interface AuditInterceptorOptions<Anonymous extends boolean = false> {
  /**
   * Persists one entry. The `inject` tokens follow `context`, in order:
   *
   * ```ts
   * inject: [PrismaService],
   * write: (entry, _context, prisma: PrismaService) => prisma.auditLog.create({ data: entry }),
   * ```
   */
  write: (entry: AuditEntry<Anonymous>, context: ExecutionContext, ...deps: never[]) => unknown
  /** Tokens passed to `write`, `before` and `tenant`. */
  inject?: InjectionToken[]
  /**
   * Runs before the handler, on audited requests only, and resolves the
   * record as it was (an UPDATE's or DELETE's old row); the result, redacted,
   * is the entry's `before`. The `inject` tokens follow `context`:
   *
   * ```ts
   * inject: [PrismaService],
   * before: (context, prisma: PrismaService) =>
   *   prisma.order.findUnique({ where: { id: context.switchToHttp().getRequest().params.id } }),
   * ```
   *
   * One that throws or rejects never blocks the request: the error goes to
   * `onError` with the entry, which is written without `before`.
   */
  before?: (context: ExecutionContext, ...deps: never[]) => unknown
  /**
   * The app's tenant resolver: its result is the entry's `tenantId`
   * (`null`/`undefined` leaves it out). Runs once the handler answered, in
   * the request's context; the `inject` tokens follow `context`:
   *
   * ```ts
   * tenant: () => requireTenant(),
   * ```
   *
   * One that throws or rejects never loses the entry: the error goes to
   * `onError` with the entry, which is written without `tenantId`.
   */
  tenant?: (context: ExecutionContext, ...deps: never[]) => string | null | undefined | Promise<string | null | undefined>
  /**
   * With `before`: `changes` becomes `computeDiff(before, body)`, only the
   * fields that changed as `{ field: { old, new } }`, a secret one as
   * `'[REDACTED]'`. `'deep'` reports nested objects per changed key, by dotted
   * path (`{ 'address.city': { old, new } }`). Used when both are objects and
   * the body is not empty; otherwise `changes` stays the body. Resolve the raw
   * record in `before`: values are compared first and masked after. Default `false`.
   */
  diff?: boolean | 'deep'
  /**
   * The caller's address, e.g. `(req) => req.headers['cf-connecting-ip']`
   * behind Cloudflare; `undefined` leaves `ipAddress` out. Default `request.ip`.
   */
  ip?: (request: unknown) => string | undefined
  /** Audited HTTP methods. Default `['POST', 'PUT', 'PATCH', 'DELETE']`. */
  methods?: string[]
  /**
   * Entity of a request; `null` skips it. Default: `type` is the first static
   * segment of the matched route that is not `api` or a version
   * (`/api/v1/orders/:id` → `orders`, also for `/API/V1/ORDERS/42`), `id` the
   * `:id` param as sent or the response body's `id`. A numeric pipe's `42` for
   * `042` is used only when the handler returns it as the record's `id`.
   */
  resolveEntity?: (context: ExecutionContext, responseBody: unknown) => { type: string; id?: string } | null
  /** `true` skips the request. `@SkipAudit()` does the same per handler or controller. */
  ignore?: (context: ExecutionContext) => boolean
  /** Key fragments masked in `changes`, on top of `DEFAULT_REDACT_KEYS`. */
  redact?: string[]
  /**
   * Also audit requests nobody signed (`@Public()` forgot-password, accept an
   * invite): the entry has no `userId`, so `write` gets `AuditEntry<true>`.
   * Default `false`: anonymous requests are skipped.
   */
  anonymous?: Anonymous
  /**
   * Also audit mutations whose handler threw: `statusCode` is the error's
   * (`HttpException.getStatus()`, else 500) and there is no response body, so
   * the entity id comes from the `:id` param only (`resolveEntity` gets
   * `undefined`). The status is read from the error before any exception
   * filter runs: an error a filter maps (a Prisma `P2025` → 404) is recorded
   * as 500 unless it is an `HttpException`. The error still reaches the
   * client unchanged. Default `false`: failed requests are not written.
   */
  auditErrors?: boolean
  /**
   * Who acts; no `id` skips the request, unless `anonymous` is set.
   * Default: `request.user.id` and `request.user.originalUser.id`, the
   * `@telamonjs/auth` user; without a user, an API-key caller's
   * `request.servicePrincipal` as `service:<id or name>` (`service:unknown`
   * when it has neither).
   */
  user?: (request: unknown) => { id?: string; impersonatedBy?: string } | null | undefined
  /** Wait for `write` before answering. Default `false`: the response never waits on the audit. */
  await?: boolean
  /**
   * A `write`, `before` or `tenant` that throws or rejects. Default: logged with Nest's
   * `Logger`. The request never fails.
   */
  onError?: (error: unknown, entry: AuditEntry<Anonymous>) => void
}

interface RequestLike {
  method: string
  originalUrl?: string
  url?: string
  params?: Record<string, string>
  /** Express: the matched route, e.g. `/v1/orders/:id`. */
  route?: { path?: unknown }
  body?: unknown
  ip?: string
  headers: Record<string, string | string[] | undefined>
  user?: { id?: unknown; originalUser?: { id?: unknown } }
  /** Set by `@telamonjs/auth`'s API-key guards; `request.user` stays unset. */
  servicePrincipal?: unknown
}

const SKIP_AUDIT = 'telamonjs:skip-audit'
const ACTIONS: Record<string, string> = { POST: 'CREATE', PUT: 'UPDATE', PATCH: 'UPDATE', DELETE: 'DELETE' }
// ponytail: leading `api`/`vN` segments are taken as the global prefix; another prefix needs resolveEntity.
const PREFIX = /^(api|v\d+)$/i

/** Skips the audit for one handler, or every handler of a controller. */
export const SkipAudit = (): CustomDecorator<string> => SetMetadata(SKIP_AUDIT, true)

const idOf = (value: unknown): string | undefined =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : undefined

// The request-target without query, fragment or absolute-form origin: `http://x/v1/orders/42?a` → `/v1/orders/42`.
const pathOf = (target: string): string => target.split(/[?#]/)[0].replace(/^[a-z][a-z\d+.-]*:\/\/[^/]*/i, '')

const typeIn = (path: string): string | undefined =>
  path.split('/').find((segment) => segment && !PREFIX.test(segment) && !/^[:*]/.test(segment))

function defaultEntity(req: RequestLike, path: string, body: unknown): { type: string; id?: string } | null {
  // The matched route names the resource, not the client's spelling: Express sends `/v1/ORDERS/42`
  // to `/v1/orders/:id`. ponytail: Express only (`{}` are Express 5 optionals); elsewhere, the path.
  const route = typeof req.route?.path === 'string' ? req.route.path.replace(/[{}]/g, '') : ''
  const type = typeIn(route) ?? typeIn(path)
  if (!type) return null
  const param = idOf(req.params?.id)
  const returned = (body as { id?: unknown } | null | undefined)?.id
  // Pipes transform only the handler argument, so `042` stays `042` here. Take the returned id only
  // when it is that same integer: a handler echoing a client field (99, '042') cannot re-key the entry,
  // and '042' stays distinct from '42' on string ids. No returned id (a 204) keeps the param as sent.
  const canonical = Number.isSafeInteger(returned) && String(returned) === param?.replace(/^0+(?=\d)/, '')
  return { type, id: canonical ? String(returned) : (param ?? idOf(returned)) }
}

function defaultUser(req: unknown): { id?: string; impersonatedBy?: string } {
  const { user, servicePrincipal } = req as RequestLike
  const id = idOf(user?.id)
  if (id) return { id, impersonatedBy: idOf(user?.originalUser?.id) }
  if (servicePrincipal == null) return {}
  // An API key is an authenticated caller, not an anonymous one: audit it as the service.
  const principal = servicePrincipal as { id?: unknown; name?: unknown }
  return { id: `service:${idOf(servicePrincipal) ?? idOf(principal.id) ?? idOf(principal.name) ?? 'unknown'}` }
}

/** An `HttpException`'s status (by shape, so a linked `@nestjs/common` copy works), else 500. */
function statusOfError(error: unknown): number {
  const getStatus = (error as { getStatus?: unknown } | null)?.getStatus
  const status: unknown = typeof getStatus === 'function' ? getStatus.call(error) : undefined
  return typeof status === 'number' ? status : 500
}

const isEmpty = (body: unknown): boolean =>
  body == null || (typeof body === 'object' && Object.keys(body).length === 0)

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null

/**
 * An interceptor class that hands every successful, authenticated mutation to
 * `write` as an `AuditEntry`. Nothing is written when the handler throws
 * (unless `auditErrors`) or the request is anonymous (unless `anonymous`); a
 * failing `write` is reported to `onError` and never fails the request. Register it globally or per controller:
 *
 * ```ts
 * const AuditInterceptor = createAuditInterceptor({
 *   inject: [PrismaService],
 *   write: (entry, _context, prisma: PrismaService) => prisma.auditLog.create({ data: entry }),
 * })
 * // providers: [{ provide: APP_INTERCEPTOR, useClass: AuditInterceptor }]
 * ```
 *
 * Outside HTTP (RPC, WebSocket) requests pass through untouched.
 */
export function createAuditInterceptor<Anonymous extends boolean = false>(
  options: AuditInterceptorOptions<Anonymous>
): Type<NestInterceptor> {
  const methods = options.methods ?? ['POST', 'PUT', 'PATCH', 'DELETE']
  const keys = [...DEFAULT_REDACT_KEYS, ...(options.redact ?? [])]
  const resolveUser = options.user ?? defaultUser

  @Injectable()
  class AuditInterceptor implements NestInterceptor {
    private readonly logger = new Logger('AuditInterceptor')
    private readonly deps: unknown[]

    constructor(...deps: unknown[]) {
      this.deps = deps
    }

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
      if (context.getType() !== 'http') return next.handle()
      const req = context.switchToHttp().getRequest<RequestLike>()
      const method = String(req.method).toUpperCase()
      if (
        !methods.includes(method) ||
        Reflect.getMetadata(SKIP_AUDIT, context.getHandler()) ||
        Reflect.getMetadata(SKIP_AUDIT, context.getClass()) ||
        options.ignore?.(context)
      ) {
        return next.handle()
      }
      const user = resolveUser(req)
      if (!user?.id && !options.anonymous) return next.handle()
      const userId = user?.id
      const impersonatedBy = userId ? user?.impersonatedBy : undefined
      let before: unknown
      let beforeFailure: { error: unknown } | undefined

      const report = (error: unknown, entry: AuditEntry<Anonymous>, step: string): void => {
        if (options.onError) options.onError(error, entry)
        else this.logger.error(`Audit ${step} failed for ${method} ${entry.path}`, (error as Error)?.stack)
      }

      const record = async (body: unknown, failedStatus?: number): Promise<void> => {
        const path = pathOf(String(req.originalUrl ?? req.url ?? ''))
        const entity = options.resolveEntity ? options.resolveEntity(context, body) : defaultEntity(req, path, body)
        if (!entity) return
        const userAgent = req.headers['user-agent']
        const ipAddress = options.ip ? options.ip(req) : req.ip
        let tenantId: string | null | undefined
        let tenantFailure: { error: unknown } | undefined
        try {
          tenantId = await options.tenant?.(context, ...(this.deps as never[]))
        } catch (error) {
          tenantFailure = { error }
        }
        const changes =
          options.diff && isObject(before) && isObject(req.body) ? computeDiff(before, req.body, { deep: options.diff === 'deep', redactKeys: keys }) : req.body
        // userId is missing only when `anonymous` let the request through
        const entry = {
          ...(tenantId != null && { tenantId }),
          ...(userId && { userId }),
          ...(impersonatedBy && { impersonatedBy }),
          action: ACTIONS[method] ?? method,
          entityType: entity.type,
          ...(entity.id !== undefined && { entityId: entity.id }),
          ...(!isEmpty(req.body) && { changes: redactPayload(changes, keys) }),
          ...(before != null && { before: redactPayload(before, keys) }),
          ...(ipAddress && { ipAddress }),
          ...(typeof userAgent === 'string' && { userAgent }),
          method,
          path,
          statusCode: failedStatus ?? context.switchToHttp().getResponse<{ statusCode: number }>().statusCode,
        } as AuditEntry<Anonymous>
        if (beforeFailure) report(beforeFailure.error, entry, 'before')
        if (tenantFailure) report(tenantFailure.error, entry, 'tenant')
        try {
          await options.write(entry, context, ...(this.deps as never[]))
        } catch (error) {
          report(error, entry, 'write')
        }
      }

      // A throwing resolveEntity or onError must not become an unhandled rejection either.
      const safeRecord = (body: unknown, failedStatus?: number): Promise<void> =>
        record(body, failedStatus).catch((error: unknown) => this.logger.error('Audit failed', (error as Error)?.stack))

      const handled = options.auditErrors
        ? next.handle().pipe(
            catchError(async (error: unknown) => {
              const audit = safeRecord(undefined, statusOfError(error))
              if (options.await) await audit
              throw error
            })
          )
        : next.handle()
      const audited = options.await
        ? handled.pipe(concatMap(async (body) => (await safeRecord(body), body)))
        : handled.pipe(tap((body) => void safeRecord(body)))
      const runBefore = options.before
      if (!runBefore) return audited
      return defer(async () => {
        try {
          before = await runBefore(context, ...(this.deps as never[]))
        } catch (error) {
          beforeFailure = { error }
        }
      }).pipe(concatMap(() => audited))
    }
  }

  ;(options.inject ?? []).forEach((token, index) => Inject(token)(AuditInterceptor, undefined, index))
  return AuditInterceptor
}
