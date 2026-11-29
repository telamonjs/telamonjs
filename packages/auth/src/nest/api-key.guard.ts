import { createHash, timingSafeEqual } from 'node:crypto'
import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
  type InjectionToken,
} from '@nestjs/common'
import type { RequestLike } from './jwt-auth.guard'

/** What `staticApiKey` resolves to: the name the key was configured with. */
export interface ServicePrincipal {
  name: string
}

/**
 * Checks a key: the principal it belongs to, or `null`/`undefined` to reject
 * (any falsy result, `false` included, rejects too).
 * Sync or async, so an env comparison (`staticApiKey`) and a database lookup
 * (by `hashApiKey(key)`) both fit. A thrown error propagates as-is — a
 * database outage is not an invalid key; throw your own exception to send a
 * specific 401/403 body.
 */
export type ApiKeyVerifier<TPrincipal> = (
  key: string,
  request: RequestLike
) => TPrincipal | null | undefined | Promise<TPrincipal | null | undefined>

/** Where the key is read from and how it is checked. */
export interface ApiKeyOptions<TPrincipal = ServicePrincipal> {
  verify: ApiKeyVerifier<TPrincipal>
  /** Header holding the key (any case). Default `'x-api-key'`; `false` reads none. */
  header?: string | false
  /** Also read `Authorization: Bearer <key>` (after the header). Default `false`. */
  bearer?: boolean
}

export interface ApiKeyGuardOptions<TPrincipal = ServicePrincipal>
  extends ApiKeyOptions<TPrincipal> {
  /**
   * As in `ApiKeyOptions`; the `inject` tokens follow `request`, in order:
   *
   * ```ts
   * inject: [PrismaService],
   * verify: (key, _request, prisma: PrismaService) =>
   *   prisma.integration.findUnique({ where: { keyHash: hashApiKey(key) } }),
   * ```
   */
  verify: (
    key: string,
    request: RequestLike,
    ...deps: never[]
  ) => TPrincipal | null | undefined | Promise<TPrincipal | null | undefined>
  /** Tokens resolved by Nest DI and passed to `verify`. Default none. */
  inject?: InjectionToken[]
  /** Builds the 401, as in `createJwtAuthGuard` (host's class while linked). */
  createException?: (status: 401 | 403, message: string) => Error
  /**
   * Replaces the English text of the guard's 401 (also what
   * `createException` receives), as in `createJwtAuthGuard`:
   *
   * - `invalidKey`: 'Invalid or missing API key' (no key, a rejected key, or
   *   an unset expected key: `staticApiKey` fails closed with this 401)
   */
  messages?: Partial<Record<ApiKeyGuardMessage, string>>
}

/** The 401s `createApiKeyGuard` emits; keys of its `messages` option. */
export type ApiKeyGuardMessage = 'invalidKey'

const INVALID_KEY = 'Invalid or missing API key'

/**
 * Reads the key and runs the verifier: the principal, or `null` when there is
 * no key or the verifier rejects it. Shared with `createJwtAuthGuard({ apiKey })`.
 */
export async function verifyApiKey<TPrincipal>(
  request: RequestLike,
  options: ApiKeyOptions<TPrincipal> | ApiKeyGuardOptions<TPrincipal>,
  deps: unknown[] = []
): Promise<TPrincipal | null> {
  const header = options.header ?? 'x-api-key'
  let key = header ? request.headers[header.toLowerCase()] : undefined
  if (!key && options.bearer) {
    const auth = request.headers['authorization']
    if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
      key = auth.slice(7).trim()
    }
  }
  // A repeated header arrives as string[] — ambiguous, so not a key
  if (typeof key !== 'string' || !key) return null
  // Fail closed on every falsy result (false, 0, '', NaN), not only null:
  // a predicate verifier (`key => key === expected`) must not let a wrong key in
  return (await options.verify(key, request, ...(deps as never[]))) || null
}

/**
 * Creates a guard that only accepts an API key: it attaches the verifier's
 * principal to `request.servicePrincipal` (`request.user` stays untouched)
 * and throws a generic 401 otherwise. It logs nothing.
 *
 * ```ts
 * export const InternalKeyGuard = createApiKeyGuard({
 *   header: 'x-internal-token',
 *   verify: staticApiKey(() => process.env.INTERNAL_API_TOKEN, 'jobs'),
 * })
 *
 * // with a global JwtAuthGuard: @Public() skips the session, the key guard
 * // protects the route
 * @Public()
 * @UseGuards(InternalKeyGuard)
 * @Post('emit')
 * ```
 *
 * It does not read `@Public()`. For a route that takes a key OR a session,
 * use `createJwtAuthGuard({ apiKey })` + `@AllowServiceToken()` instead.
 *
 * `inject` hands Nest providers to `verify` (a key table in the database);
 * the guard is then resolved by DI, so list it where those providers are
 * visible (`@UseGuards` in a module that has them, or `APP_GUARD`).
 */
export function createApiKeyGuard<TPrincipal = ServicePrincipal>(
  options: ApiKeyGuardOptions<TPrincipal>
): new (...deps: unknown[]) => CanActivate {
  @Injectable()
  class ApiKeyGuard implements CanActivate {
    private readonly deps: unknown[]

    constructor(...deps: unknown[]) {
      this.deps = deps
    }

    async canActivate(context: ExecutionContext): Promise<boolean> {
      const request = context.switchToHttp().getRequest<RequestLike>()
      const principal = await verifyApiKey(request, options, this.deps)
      if (principal == null) {
        const message = options.messages?.invalidKey ?? INVALID_KEY
        throw (
          options.createException?.(401, message) ??
          new UnauthorizedException(message)
        )
      }
      request.servicePrincipal = principal
      return true
    }
  }
  ;(options.inject ?? []).forEach((token, index) =>
    Inject(token)(ApiKeyGuard, undefined, index)
  )
  return ApiKeyGuard
}

const sha256 = (value: string): Buffer =>
  createHash('sha256').update(value).digest()

/**
 * Verifier for one shared secret (an env var): compares in constant time
 * (both sides hashed first, so lengths never leak) and resolves to
 * `{ name }`. An unset or empty expected key rejects everything — never open
 * when unconfigured. Pass a function to read the env late (the guard is built
 * at import, before env loading); it is called on every request.
 */
export function staticApiKey(
  expected: string | undefined | (() => string | undefined),
  name = 'service'
): ApiKeyVerifier<ServicePrincipal> {
  return key => {
    const value = typeof expected === 'function' ? expected() : expected
    if (!value || !key) return null
    return timingSafeEqual(sha256(key), sha256(value)) ? { name } : null
  }
}
