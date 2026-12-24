import { AsyncLocalStorage } from 'node:async_hooks'
import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common'
import { Observable } from 'rxjs'
import type { AuthUser } from '../types'
import type { RequestLike } from './jwt-auth.guard'

interface RequestUserContext {
  user: unknown
}

// On globalThis, not in the module: the ESM and the CJS build (or two installed
// copies) are two modules, and the one that reads must see what the other opened
const KEY = Symbol.for('@telamonjs/auth/request-user')
const shared = globalThis as { [KEY]?: AsyncLocalStorage<RequestUserContext> }
const storage = (shared[KEY] ??= new AsyncLocalStorage<RequestUserContext>())

/**
 * Makes `request.user` readable anywhere below the controller with
 * `currentUser()`, without passing it through every signature. Register it
 * globally, before any other interceptor that calls your services:
 *
 * ```ts
 * providers: [
 *   { provide: APP_GUARD, useClass: JwtAuthGuard },
 *   { provide: APP_INTERCEPTOR, useClass: RequestUserInterceptor },
 * ]
 * ```
 *
 * An interceptor and not the guard: it runs after every guard, and what an
 * async guard stores after an `await` does not reach its caller. Guards
 * therefore read `request.user`, not `currentUser()`. Contexts other than HTTP
 * pass through without one.
 */
@Injectable()
export class RequestUserInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle()
    const { user } = context.switchToHttp().getRequest<RequestLike>()
    // Nest binds the handler to the context `handle()` is called in, and an
    // Observable the handler returns runs in the one it is subscribed in: both inside
    return new Observable(subscriber => storage.run({ user }, () => next.handle().subscribe(subscriber)))
  }
}

function read(reader: string): unknown {
  const context = storage.getStore()
  if (!context) {
    throw new Error(
      `${reader}() was called without a request context: register RequestUserInterceptor as APP_INTERCEPTOR, ` +
        'or wrap the call in runAsUser(user, fn) outside a request (a job, a script, a test)'
    )
  }
  return context.user
}

/**
 * Who made the request, from anywhere below the controller (a service, a hook
 * of a generated module). `TUser` is what your guard puts in `request.user`.
 *
 * Throws when the request has no user (a `@Public()` route, an API key) and
 * when there is no context at all: a silent `undefined` in a `where` would
 * list everything.
 */
export function currentUser<TUser = AuthUser>(): TUser {
  const user = read('currentUser')
  if (user == null) {
    throw new Error(
      'currentUser(): the request has no user (a @Public() route or a service token); ' +
        'use optionalCurrentUser() where that is expected'
    )
  }
  return user as TUser
}

/**
 * `currentUser()` for code that also serves requests without a user (a
 * `@Public()` route, an API key): `null` there. It still throws without a
 * context, so a missing interceptor never looks like an anonymous request.
 */
export function optionalCurrentUser<TUser = AuthUser>(): TUser | null {
  return (read('optionalCurrentUser') ?? null) as TUser | null
}

/**
 * Runs `fn` with `user` as the requester, for code outside a request: a job, a
 * script, a test. `null` stands for a request without a user.
 *
 * ```ts
 * await runAsUser(owner, () => this.invoices.list({}))
 * ```
 */
export async function runAsUser<TUser extends object, TResult>(
  user: TUser | null,
  fn: () => TResult | PromiseLike<TResult>
): Promise<TResult> {
  // awaited inside: a Prisma query is lazy and only runs when something awaits it
  return storage.run({ user }, async () => await fn())
}
