import { describe, it, expect, vi } from 'vitest'
import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext
} from '@nestjs/common'
import type { Reflector } from '@nestjs/core'
import {
  createPermissionsGuard,
  type PermissionDeniedContext,
  type PermissionsGuardOptions
} from './permissions.guard'
import { Reflector as RealReflector } from '@nestjs/core'
import {
  ALLOW_SERVICE_TOKEN_KEY,
  AUTHENTICATED_KEY,
  Authenticated,
  IS_PUBLIC_KEY,
  PERMISSIONS_KEY,
  Permissions,
  Public,
  RequireAllPermissions,
  RequirePermission
} from './permissions.decorator'
import { createAccessControl, type ScopedAssignment } from '../access'
import type {
  PermissionClause,
  PermissionSubject,
  UserWithPermissions
} from '../types'

function ctx(
  user?: PermissionSubject,
  request: Record<string, unknown> = { user }
): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request })
  } as unknown as ExecutionContext
}

function guardWith(
  clauses: PermissionClause[] | undefined,
  options?: PermissionsGuardOptions,
  isPublic?: boolean,
  extra: Record<string, unknown> = {}
) {
  const Guard = createPermissionsGuard(options)
  const metadata: Record<string, unknown> = {
    [PERMISSIONS_KEY]: clauses,
    [IS_PUBLIC_KEY]: isPublic,
    ...extra
  }
  const reflector = {
    getAllAndOverride: (key: string) => metadata[key]
  } as unknown as Reflector
  return new Guard(reflector)
}

const superadmin: UserWithPermissions = {
  id: 'u1',
  roles: [{ id: 'r1', code: 'superadmin' }],
  permissions: []
}
const gestor: UserWithPermissions = {
  id: 'u2',
  roles: [{ id: 'r2', code: 'gestor' }],
  permissions: ['processos.read']
}
const semPermissao: UserWithPermissions = {
  id: 'u3',
  roles: [{ id: 'r3', code: 'agente' }],
  permissions: []
}

describe('createPermissionsGuard', () => {
  // ported from a consumer app's guard
  it('allows when the handler requires no permission', () => {
    expect(guardWith(undefined).canActivate(ctx())).toBe(true)
  })

  describe('empty permission metadata', () => {
    it('denies (403) an empty clause list, even without failClosed', () => {
      expect(() => guardWith([]).canActivate(ctx(gestor))).toThrowError(
        new ForbiddenException('Insufficient permissions')
      )
    })

    it('denies (403) an empty list for a bypass role too', () => {
      expect(() => guardWith([]).canActivate(ctx(superadmin))).toThrow(
        ForbiddenException
      )
      expect(() => guardWith([[]]).canActivate(ctx(superadmin))).toThrow(
        ForbiddenException
      )
    })

    it('denies (403) an empty list on a @Public() route', () => {
      expect(() =>
        guardWith([], { failClosed: true }, true).canActivate(ctx())
      ).toThrow(ForbiddenException)
    })
  })

  describe('@Permissions() decorator', () => {
    it('throws at decoration time when given no clause', () => {
      expect(() => Permissions()).toThrow(/at least one permission/)
      expect(() => RequirePermission()).toThrow(/at least one permission/)
    })

    it('throws at decoration time when an AND clause is empty', () => {
      expect(() => Permissions([])).toThrow(/empty/)
      expect(() => Permissions('a.read', [])).toThrow(/empty/)
    })

    it('still declares non-empty clauses', () => {
      class Controller {
        @Permissions('a.read', ['b.read', 'b.write'])
        handler() {}
      }
      expect(
        new RealReflector().get(PERMISSIONS_KEY, Controller.prototype.handler)
      ).toEqual(['a.read', ['b.read', 'b.write']])
    })
  })

  it('allows a bypass role even without the permission in the list', () => {
    expect(guardWith(['usuarios.write']).canActivate(ctx(superadmin))).toBe(true)
  })

  it('bypass via singular role (fallback)', () => {
    const singular: UserWithPermissions = {
      id: 'u4',
      role: { id: 'r', code: 'superadmin' },
      permissions: []
    }
    expect(guardWith(['usuarios.write']).canActivate(ctx(singular))).toBe(true)
  })

  it('allows when the user has the required permission', () => {
    expect(guardWith(['processos.read']).canActivate(ctx(gestor))).toBe(true)
  })

  it('denies (403) with a generic message that does not leak the required codes', () => {
    expect(() =>
      guardWith(['usuarios.write']).canActivate(ctx(semPermissao))
    ).toThrowError(new ForbiddenException('Insufficient permissions'))
  })

  it('denies (401) when there is no user on the request', () => {
    expect(() => guardWith(['usuarios.write']).canActivate(ctx(undefined))).toThrow(
      UnauthorizedException
    )
  })

  describe('failClosed', () => {
    it('denies (403) a route without @Permissions', () => {
      expect(() =>
        guardWith(undefined, { failClosed: true }).canActivate(ctx(gestor))
      ).toThrow(ForbiddenException)
      expect(() =>
        guardWith([], { failClosed: true }).canActivate(ctx(gestor))
      ).toThrow(ForbiddenException)
    })

    it('allows a route without @Permissions when it is marked public', () => {
      expect(
        guardWith(undefined, { failClosed: true }, true).canActivate(ctx())
      ).toBe(true)
    })

    it('still checks @Permissions normally', () => {
      const g = guardWith(['processos.read'], { failClosed: true })
      expect(g.canActivate(ctx(gestor))).toBe(true)
      expect(() => g.canActivate(ctx(semPermissao))).toThrow(ForbiddenException)
    })

    it('Public() uses the same metadata key as @telamonjs/auth Public()', () => {
      expect(IS_PUBLIC_KEY).toBe('isPublic')
      @Public()
      class Controller {}
      expect(new RealReflector().get(IS_PUBLIC_KEY, Controller)).toBe(true)
    })
  })

  // OR semantics between string clauses (dominant pattern in consumers)
  it('string clauses are OR: one is enough', () => {
    const g = guardWith(['usuarios.write', 'processos.read'])
    expect(g.canActivate(ctx(gestor))).toBe(true)
  })

  // ported from a consumer app: array = AND
  it('array clause requires ALL permissions (AND)', () => {
    const both: UserWithPermissions = {
      id: 'u5',
      permissions: ['users.read', 'users.write']
    }
    const onlyRead: UserWithPermissions = { id: 'u6', permissions: ['users.read'] }
    const g = guardWith([['users.read', 'users.write']])
    expect(g.canActivate(ctx(both))).toBe(true)
    expect(() => g.canActivate(ctx(onlyRead))).toThrow(ForbiddenException)
  })

  it('OR of ANDs: [[a,b], c] allows with c alone or with a+b', () => {
    const g = guardWith([['users.read', 'users.write'], 'admin.access'])
    expect(g.canActivate(ctx({ id: 'u7', permissions: ['admin.access'] }))).toBe(true)
    expect(
      g.canActivate(ctx({ id: 'u8', permissions: ['users.read', 'users.write'] }))
    ).toBe(true)
    expect(() =>
      g.canActivate(ctx({ id: 'u9', permissions: ['users.read'] }))
    ).toThrow(ForbiddenException)
  })

  it('custom bypassRoles', () => {
    const admin: UserWithPermissions = {
      id: 'u10',
      roles: [{ id: 'r', code: 'admin' }],
      permissions: []
    }
    expect(
      guardWith(['x.write'], { bypassRoles: ['superadmin', 'admin'] }).canActivate(
        ctx(admin)
      )
    ).toBe(true)
    expect(() => guardWith(['x.write']).canActivate(ctx(admin))).toThrow(
      ForbiddenException
    )
  })

  it('rolePermissions and wildcard reach the checker', () => {
    const teacher: UserWithPermissions = { id: 'u11', roles: [{ id: 'r', code: 'teacher' }] }
    expect(
      guardWith(['grades.write'], { rolePermissions: { teacher: ['grades.write'] } }).canActivate(
        ctx(teacher)
      )
    ).toBe(true)
    expect(() => guardWith(['grades.write']).canActivate(ctx(teacher))).toThrow(
      ForbiddenException
    )
    expect(
      guardWith(['x.delete'], { wildcard: '*' }).canActivate(ctx({ id: 'u12', permissions: ['*'] }))
    ).toBe(true)
  })

  it('class metadata is considered (getAllAndOverride receives handler and class)', () => {
    const Guard = createPermissionsGuard()
    const calls: unknown[][] = []
    const reflector = {
      getAllAndOverride: (_key: string, targets: unknown[]) => {
        calls.push(targets)
        return undefined
      }
    } as unknown as Reflector
    new Guard(reflector).canActivate(ctx())
    expect(calls.length).toBeGreaterThan(0)
    for (const targets of calls) expect(targets).toHaveLength(2)
  })

  describe('createException (linked package)', () => {
    // Stands in for the host's own HttpException subclasses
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

    it('403 (insufficient permissions) uses the host exception', () => {
      expect(() =>
        guardWith(['usuarios.write'], { createException }).canActivate(
          ctx(semPermissao)
        )
      ).toThrowError(new HostException(403, 'Insufficient permissions'))
    })

    it('403 (failClosed, no decorator) uses the host exception', () => {
      expect(() =>
        guardWith(undefined, { failClosed: true, createException }).canActivate(
          ctx(gestor)
        )
      ).toThrow(HostException)
    })

    it('401 (no user) uses the host exception', () => {
      let thrown: unknown
      try {
        guardWith(['usuarios.write'], { createException }).canActivate(ctx())
      } catch (e) {
        thrown = e
      }
      expect(thrown).toBeInstanceOf(HostException)
      expect(thrown).toMatchObject({
        status: 401,
        message: 'User not authenticated'
      })
    })
  })

  describe('createException context', () => {
    function recorder() {
      const calls: Array<[401 | 403, string, PermissionDeniedContext]> = []
      const createException = (
        status: 401 | 403,
        message: string,
        context: PermissionDeniedContext
      ) => {
        calls.push([status, message, context])
        return new Error(message)
      }
      return { calls, createException }
    }

    it('gets the required clauses, the user and the request on a 403', () => {
      const { calls, createException } = recorder()
      const request = { user: semPermissao, url: '/x' }
      const clauses: PermissionClause[] = ['usuarios.write', ['a', 'b']]
      expect(() =>
        guardWith(clauses, { createException }).canActivate(ctx(semPermissao, request))
      ).toThrow('Insufficient permissions')
      expect(calls).toEqual([
        [403, 'Insufficient permissions', { user: semPermissao, required: clauses, request }]
      ])
    })

    it('gets no user and the route clauses on a 401', () => {
      const { calls, createException } = recorder()
      const request = { url: '/x' }
      expect(() =>
        guardWith(['usuarios.write'], { createException }).canActivate(ctx(undefined, request))
      ).toThrow('User not authenticated')
      expect(calls).toEqual([
        [401, 'User not authenticated', { user: undefined, required: ['usuarios.write'], request }]
      ])
    })

    it('gets required = [] on an @Authenticated() 401', () => {
      const { calls, createException } = recorder()
      expect(() =>
        guardWith(undefined, { createException }, false, {
          [AUTHENTICATED_KEY]: true
        }).canActivate(ctx())
      ).toThrow('User not authenticated')
      expect(calls[0]?.[2].required).toEqual([])
    })
  })

  describe('messages', () => {
    it('replaces the 401 and 403 texts', () => {
      const messages = { unauthenticated: 'Login required', forbidden: 'No access' }
      expect(() =>
        guardWith(['x'], { messages }).canActivate(ctx())
      ).toThrowError(new UnauthorizedException('Login required'))
      expect(() =>
        guardWith(['x'], { messages }).canActivate(ctx(semPermissao))
      ).toThrowError(new ForbiddenException('No access'))
      expect(() =>
        guardWith(undefined, { messages, failClosed: true }).canActivate(ctx(gestor))
      ).toThrowError(new ForbiddenException('No access'))
    })

    it('forbidden may be a function of the required clauses', () => {
      const forbidden = (required: PermissionClause[]) =>
        `Missing: ${required.map((c) => (Array.isArray(c) ? c.join('+') : c)).join(' or ')}`
      expect(() =>
        guardWith(['x.read', ['a', 'b']], { messages: { forbidden } }).canActivate(
          ctx(semPermissao)
        )
      ).toThrowError(new ForbiddenException('Missing: x.read or a+b'))
    })

    it('keeps the default for a key left out', () => {
      expect(() =>
        guardWith(['x'], { messages: { unauthenticated: 'Login required' } }).canActivate(
          ctx(semPermissao)
        )
      ).toThrowError(new ForbiddenException('Insufficient permissions'))
    })
  })

  describe('unauthenticatedStatus', () => {
    it('403 answers a request without a user with a 403', () => {
      expect(() =>
        guardWith(['x'], { unauthenticatedStatus: 403 }).canActivate(ctx())
      ).toThrowError(new ForbiddenException('User not authenticated'))
      expect(() =>
        guardWith(undefined, { unauthenticatedStatus: 403 }, false, {
          [AUTHENTICATED_KEY]: true
        }).canActivate(ctx())
      ).toThrowError(new ForbiddenException('User not authenticated'))
    })

    it('passes the status to createException and does not call onDenied', () => {
      const statuses: number[] = []
      let denied = 0
      expect(() =>
        guardWith(['x'], {
          unauthenticatedStatus: 403,
          createException: (status, message) => {
            statuses.push(status)
            return new Error(message)
          },
          onDenied: () => {
            denied++
          }
        }).canActivate(ctx())
      ).toThrow('User not authenticated')
      expect(statuses).toEqual([403])
      expect(denied).toBe(0)
    })

    it('defaults to 401', () => {
      expect(() => guardWith(['x']).canActivate(ctx())).toThrow(UnauthorizedException)
    })
  })

  describe('onDenied', () => {
    function recorder() {
      const calls: PermissionDeniedContext[] = []
      return { calls, onDenied: (c: PermissionDeniedContext) => calls.push(c) }
    }

    it('is called before the 403 with user, required clauses and request', () => {
      const { calls, onDenied } = recorder()
      const request = { user: semPermissao, url: '/admin' }
      const clauses: PermissionClause[] = ['usuarios.write', ['a', 'b']]
      expect(() =>
        guardWith(clauses, { onDenied }).canActivate(ctx(semPermissao, request))
      ).toThrowError(new ForbiddenException('Insufficient permissions'))
      expect(calls).toEqual([
        { user: semPermissao, required: clauses, request }
      ])
    })

    it('is called on a failClosed denial with required = []', () => {
      const { calls, onDenied } = recorder()
      expect(() =>
        guardWith(undefined, { failClosed: true, onDenied }).canActivate(
          ctx(gestor)
        )
      ).toThrow(ForbiddenException)
      expect(calls).toHaveLength(1)
      expect(calls[0]?.required).toEqual([])
      expect(calls[0]?.user).toBe(gestor)
    })

    it('is not called when access is allowed, nor on a 401', () => {
      const { calls, onDenied } = recorder()
      expect(
        guardWith(['processos.read'], { onDenied }).canActivate(ctx(gestor))
      ).toBe(true)
      expect(
        guardWith(['x'], { onDenied }).canActivate(ctx(superadmin))
      ).toBe(true)
      expect(() =>
        guardWith(['x'], { onDenied }).canActivate(ctx())
      ).toThrow(UnauthorizedException)
      expect(calls).toHaveLength(0)
    })
  })

  describe('role as a plain string on request.user', () => {
    it('bypassRoles match `role: "ADMIN"`', () => {
      const g = guardWith(['x.write'], { bypassRoles: ['ADMIN'] })
      expect(g.canActivate(ctx({ role: 'ADMIN' }))).toBe(true)
      expect(() => g.canActivate(ctx({ role: 'USER' }))).toThrow(ForbiddenException)
    })

    it('rolePermissions match string roles[]', () => {
      const g = guardWith(['grades.write'], {
        rolePermissions: { TEACHER: ['grades.write'] }
      })
      expect(g.canActivate(ctx({ roles: ['TEACHER'] }))).toBe(true)
    })

    it('a user without `id` is checked by role/permissions', () => {
      expect(
        guardWith(['processos.read']).canActivate(ctx({ permissions: ['processos.read'] }))
      ).toBe(true)
    })
  })

  describe('roleCode (custom role shape)', () => {
    const roleCode = (role: unknown) => (role as { codigo: string }).codigo
    const user = {
      id: 'u9',
      role: { id: 'r9', codigo: 'GESTOR', nome: 'Gestor' },
      permissions: []
    }

    it('bypassRoles and rolePermissions read the code through it', () => {
      expect(
        guardWith(['x.write'], { bypassRoles: ['GESTOR'], roleCode }).canActivate(ctx(user))
      ).toBe(true)
      expect(
        guardWith(['x.write'], {
          rolePermissions: { GESTOR: ['x.write'] },
          roleCode
        }).canActivate(ctx(user))
      ).toBe(true)
      expect(() =>
        guardWith(['x.write'], { bypassRoles: ['GESTOR'] }).canActivate(ctx(user))
      ).toThrow(ForbiddenException)
    })
  })

  describe('@Authenticated()', () => {
    const authenticated = { [AUTHENTICATED_KEY]: true }

    it('sets its metadata key', () => {
      class Controller {
        @Authenticated()
        handler() {}
      }
      expect(
        new RealReflector().get(AUTHENTICATED_KEY, Controller.prototype.handler)
      ).toBe(true)
    })

    it('failClosed: lets any logged-in user through, with no permission', () => {
      const g = guardWith(undefined, { failClosed: true }, undefined, authenticated)
      expect(g.canActivate(ctx(semPermissao))).toBe(true)
      expect(g.canActivate(ctx({ role: 'USER' }))).toBe(true)
    })

    it('failClosed: 401 without a user', () => {
      const g = guardWith(undefined, { failClosed: true }, undefined, authenticated)
      expect(() => g.canActivate(ctx())).toThrow(UnauthorizedException)
    })

    it('without failClosed: still requires a user (401), passes any user', () => {
      const g = guardWith(undefined, undefined, undefined, authenticated)
      expect(g.canActivate(ctx(semPermissao))).toBe(true)
      expect(() => g.canActivate(ctx())).toThrow(UnauthorizedException)
    })

    it('does not grant permissions: @Permissions on the same route still applies', () => {
      const g = guardWith(['usuarios.write'], { failClosed: true }, undefined, authenticated)
      expect(() => g.canActivate(ctx(semPermissao))).toThrow(ForbiddenException)
      expect(g.canActivate(ctx(superadmin))).toBe(true)
    })

    it("neither it nor @Public() opens a handler under the controller's @Permissions; the handler's own does", () => {
      @Permissions('reports.read')
      class Reports {
        @Authenticated()
        summary() {}
        @Public()
        open() {}
        @Permissions('reports.export')
        export() {}
      }
      const on = (handler: () => void, user?: PermissionSubject): ExecutionContext =>
        ({
          getHandler: () => handler,
          getClass: () => Reports,
          switchToHttp: () => ({ getRequest: () => ({ user }) })
        }) as unknown as ExecutionContext
      const g = new (createPermissionsGuard())(new RealReflector())
      const reader: UserWithPermissions = { id: 'u4', roles: [], permissions: ['reports.read'] }

      expect(() => g.canActivate(on(Reports.prototype.summary, semPermissao))).toThrow(ForbiddenException)
      expect(() => g.canActivate(on(Reports.prototype.open))).toThrow(UnauthorizedException)
      expect(g.canActivate(on(Reports.prototype.summary, reader))).toBe(true)
      expect(() => g.canActivate(on(Reports.prototype.export, reader))).toThrow(ForbiddenException)
    })
  })

  // A caller authenticated by an API key (`@telamonjs/auth`'s createApiKeyGuard
  // or createJwtAuthGuard({ apiKey })) carries request.servicePrincipal, no user
  describe('service principals (@AllowServiceToken)', () => {
    const service = (principal: unknown): ExecutionContext =>
      ctx(undefined, { servicePrincipal: principal })
    const marked = { [ALLOW_SERVICE_TOKEN_KEY]: true }

    it('uses the same metadata key as @telamonjs/auth AllowServiceToken()', () => {
      expect(ALLOW_SERVICE_TOKEN_KEY).toBe('allowServiceToken')
    })

    it('lets a principal without permissions through a route marked @AllowServiceToken', () => {
      const g = guardWith(['processos.read'], undefined, undefined, marked)
      expect(g.canActivate(service({ name: 'jobs' }))).toBe(true)
    })

    it('checks a principal that carries a permissions array like a user', () => {
      const g = guardWith(['processos.read'], undefined, undefined, marked)
      expect(
        g.canActivate(service({ name: 'erp', permissions: ['processos.read'] }))
      ).toBe(true)
      expect(() =>
        g.canActivate(service({ name: 'erp', permissions: ['outros.read'] }))
      ).toThrow(ForbiddenException)
    })

    it('still answers 401 to a principal on a route without @AllowServiceToken', () => {
      const g = guardWith(['processos.read'])
      expect(() => g.canActivate(service({ name: 'jobs' }))).toThrow(
        UnauthorizedException
      )
    })

    it('still answers 401 on a marked route when there is no principal', () => {
      const g = guardWith(['processos.read'], undefined, undefined, marked)
      expect(() => g.canActivate(ctx())).toThrow(UnauthorizedException)
    })

    it('lets a principal through @Authenticated() on a marked route', () => {
      const g = guardWith(undefined, undefined, undefined, {
        ...marked,
        [AUTHENTICATED_KEY]: true
      })
      expect(g.canActivate(service({ name: 'jobs' }))).toBe(true)
    })

    it('checks the user, not the principal, when both are present', () => {
      const g = guardWith(['processos.read'], undefined, undefined, marked)
      expect(() =>
        g.canActivate(
          ctx(semPermissao, { user: semPermissao, servicePrincipal: { name: 'jobs' } })
        )
      ).toThrow(ForbiddenException)
    })
  })

  describe('RequirePermission vs RequireAllPermissions', () => {
    const declared = (decorator: MethodDecorator): unknown => {
      class Controller {
        handler() {}
      }
      const descriptor = Object.getOwnPropertyDescriptor(Controller.prototype, 'handler')!
      decorator(Controller.prototype, 'handler', descriptor)
      return new RealReflector().get(PERMISSIONS_KEY, Controller.prototype.handler)
    }
    const onlyA: UserWithPermissions = { id: 'u20', permissions: ['a'] }
    const both: UserWithPermissions = { id: 'u21', permissions: ['a', 'b'] }

    it('RequirePermission(a, b) is OR: one of them is enough', () => {
      const clauses = declared(RequirePermission('a', 'b')) as PermissionClause[]
      expect(clauses).toEqual(['a', 'b'])
      expect(guardWith(clauses).canActivate(ctx(onlyA))).toBe(true)
    })

    it('RequireAllPermissions(a, b) is AND: needs both', () => {
      const clauses = declared(RequireAllPermissions('a', 'b')) as PermissionClause[]
      expect(clauses).toEqual([['a', 'b']])
      expect(() => guardWith(clauses).canActivate(ctx(onlyA))).toThrow(ForbiddenException)
      expect(guardWith(clauses).canActivate(ctx(both))).toBe(true)
    })

    it('RequireAllPermissions() throws at decoration time without codes', () => {
      expect(() => RequireAllPermissions()).toThrow(/at least one permission/)
    })
  })
  describe('access: scoped assignments instead of the token array', () => {
    const assignments: Record<string, ScopedAssignment[]> = {
      u2: [
        {
          role: { permissions: [{ code: 'orders.read', level: 'branch' }, { code: 'orders.write', level: 'own' }] },
          scopeLevel: 'branch',
          scopeId: 'B1'
        }
      ]
    }
    const access = createAccessControl({
      levels: ['own', 'branch', 'organization'],
      load: async (userId) => assignments[userId] ?? []
    })
    // the token says nothing: the assignments decide
    const user: UserWithPermissions = { id: 'u2', permissions: [] }

    it('passes when the user holds the permission at any scope', async () => {
      await expect(guardWith(['orders.read'], { access }).canActivate(ctx(user))).resolves.toBe(true)
      await expect(guardWith([['orders.read', 'orders.write']], { access }).canActivate(ctx(user))).resolves.toBe(true)
    })

    it('403 when no assignment grants it, whatever the token carries', async () => {
      const stale: UserWithPermissions = { id: 'u2', permissions: ['orders.delete'] }
      await expect(guardWith(['orders.delete'], { access }).canActivate(ctx(stale))).rejects.toThrow(ForbiddenException)
      await expect(
        guardWith([['orders.read', 'orders.delete']], { access }).canActivate(ctx(user))
      ).rejects.toThrow(ForbiddenException)
    })

    it('403 for a user without an id (nothing to load)', async () => {
      await expect(
        guardWith(['orders.read'], { access }).canActivate(ctx({ permissions: ['orders.read'] }))
      ).rejects.toThrow(ForbiddenException)
    })

    it('keeps bypass roles and API-key principals on the token path', () => {
      expect(guardWith(['orders.delete'], { access }).canActivate(ctx(superadmin))).toBe(true)
      const request = { servicePrincipal: { permissions: ['orders.delete'] } }
      expect(
        guardWith(['orders.delete'], { access }, false, { [ALLOW_SERVICE_TOKEN_KEY]: true }).canActivate(
          ctx(undefined, request)
        )
      ).toBe(true)
    })

    it('calls onDenied before the 403', async () => {
      const onDenied = vi.fn()
      await expect(guardWith(['orders.delete'], { access, onDenied }).canActivate(ctx(user))).rejects.toThrow(
        ForbiddenException
      )
      expect(onDenied).toHaveBeenCalledWith(expect.objectContaining({ user, required: ['orders.delete'] }))
    })
  })
})
