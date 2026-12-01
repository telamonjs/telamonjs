/**
 * Scoped role assignments, resolved on the server.
 *
 * A user holds a role through an assignment (optionally scoped to one target,
 * e.g. a branch, and to a validity window); every permission of a role carries
 * a scope level from the app's ordered list (`own < team < branch < …`). The
 * assignments come from an app-provided loader, cached per user for a short
 * TTL, so a revoked assignment stops granting within that TTL instead of when
 * the token expires. The JWT `permissions[]` path (`createPermissionChecker`)
 * is untouched.
 *
 * Zero dependencies, no ORM: `where()` returns a scope descriptor the app turns
 * into its own filter (`prismaScopeWhere` for the Prisma shape).
 */

/** One permission of a role. A missing `level` is the widest level. */
export interface ScopedRolePermission {
  code: string
  level?: string | null
}

/** A role as `canGrant` and the assignments read it: its scoped permissions. */
export interface ScopedRole {
  permissions: readonly ScopedRolePermission[]
}

/**
 * A role held by a user, as the loader returns it. Without `scopeLevel` and
 * `scopeId` the assignment is unscoped (it reaches the widest level); with
 * both, it reaches that one target. Only one of the two, an unknown level or
 * a date outside `[validFrom, validUntil)` and the assignment grants nothing.
 */
export interface ScopedAssignment {
  role: ScopedRole
  scopeLevel?: string | null
  scopeId?: string | null
  validFrom?: Date | null
  validUntil?: Date | null
}

/** Who is checked: only the id is read (it keys the loader and the cache). */
export interface AccessSubject {
  id: string
}

/** The ids one level reaches: a record matches when its anchor at `level` is in `ids`. */
export interface ScopeEntry {
  level: string
  ids: string[]
}

/**
 * Where a user holds a permission. `scoped` entries are OR'ed, one per level,
 * narrow to wide; `all` is no restriction, `none` matches nothing.
 */
export type ScopeFilter =
  | { kind: 'all' }
  | { kind: 'none' }
  | { kind: 'scoped'; scopes: ScopeEntry[] }

/**
 * A record located by its anchor at each level, e.g.
 * `{ own: order.createdById, team: order.teamId, branch: order.branchId }`.
 */
export type ScopeTarget = Readonly<Record<string, string | null | undefined>>

/**
 * Where an assignment is being granted: one target (`level` + `id`) and the
 * ids of its ancestors in `within`, e.g.
 * `{ level: 'team', id: 'T1', within: { branch: 'B1' } }`, so a granter
 * that reaches the branch reaches the team.
 */
export interface AssignmentTarget {
  level: string
  id: string
  within?: ScopeTarget
}

export interface AccessControlConfig {
  /** The app's scope levels, narrowest first: `['own', 'team', 'branch', 'organization']`. */
  levels: readonly string[]
  /**
   * The user's assignments, with each role's scoped permissions. Called at
   * most once per user per `ttlMs` (concurrent calls share it); a rejection
   * propagates and is not cached.
   */
  load: (userId: string) => Promise<readonly ScopedAssignment[]>
  /**
   * How long a user's assignments are cached, in ms: the longest a revoked
   * assignment keeps granting. `0` loads on every call. Default: 60_000.
   */
  ttlMs?: number
  /** The error `assert` throws. Default: `AccessDeniedError` (`status` 403). */
  createError?: (permission: string, target: ScopeTarget | undefined) => Error
  /** The clock (tests). Default: `() => new Date()`. */
  now?: () => Date
}

export interface AccessControl {
  /** Without a target: holds the permission at any scope. With one: the target is within reach. */
  can(user: AccessSubject | null | undefined, permission: string, target?: ScopeTarget): Promise<boolean>
  /** `can`, or throws `createError` (default `AccessDeniedError`, 403). */
  assert(user: AccessSubject | null | undefined, permission: string, target?: ScopeTarget): Promise<void>
  /** The scope descriptor of a permission, for the app's query filter. */
  where(user: AccessSubject | null | undefined, permission: string): Promise<ScopeFilter>
  /**
   * The privilege ceiling of an assignment: true when `granter` reaches every
   * permission of `role` at the scope the assignment would give, i.e. never
   * grants wider than they hold. Not the permission to manage assignments,
   * which the app checks on top.
   */
  canGrant(
    granter: AccessSubject | null | undefined,
    role: ScopedRole,
    target?: AssignmentTarget | null
  ): Promise<boolean>
  /** Drops the cached assignments of one user (after changing them), or of everyone. */
  invalidate(userId?: string): void
}

/** What `assert` throws by default. `status` maps it to an HTTP 403. */
export class AccessDeniedError extends Error {
  readonly status = 403
  constructor(readonly permission: string) {
    super('Insufficient permissions')
    this.name = 'AccessDeniedError'
  }
}

/** Most users the cache keeps; past it, the oldest goes first. */
const CACHE_MAX = 1000

const NONE: ScopeFilter = { kind: 'none' }
const ALL = Symbol('all')

/**
 * Creates the app's access control (once, server side).
 *
 * ```ts
 * export const access = createAccessControl({
 *   levels: ['own', 'team', 'branch', 'organization'],
 *   load: (userId) => loadAssignments(prisma, userId),
 * })
 * const filter = await access.where(user, 'orders.read')
 * ```
 */
export function createAccessControl(config: AccessControlConfig): AccessControl {
  const { levels, load } = config
  const ttl = config.ttlMs ?? 60_000
  const now = config.now ?? (() => new Date())
  if (levels.length === 0 || new Set(levels).size !== levels.length) {
    throw new Error('createAccessControl: levels must be a non-empty list of distinct names')
  }
  if (!(ttl >= 0)) throw new Error('createAccessControl: ttlMs must be >= 0')
  const widest = levels.length - 1
  const rank = (level: string | null | undefined): number =>
    level == null ? widest : levels.indexOf(level)

  // ponytail: in-memory per process, FIFO-bounded; the TTL is the cross-replica bound
  const cache = new Map<string, { expiresAt: number; assignments: Promise<readonly ScopedAssignment[]> }>()

  function assignmentsOf(userId: string): Promise<readonly ScopedAssignment[]> {
    const at = now().getTime()
    const hit = cache.get(userId)
    if (hit && hit.expiresAt > at) return hit.assignments
    const assignments = load(userId)
    if (ttl > 0) {
      cache.delete(userId)
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
      const entry = { expiresAt: at + ttl, assignments }
      cache.set(userId, entry)
      // a failure is never cached: the next call loads again
      assignments.catch(() => {
        if (cache.get(userId) === entry) cache.delete(userId)
      })
    }
    return assignments
  }

  /** The active, well-formed assignments with their target rank (`widest` when unscoped). */
  function active(assignments: readonly ScopedAssignment[]) {
    const at = now().getTime()
    return assignments.flatMap((assignment) => {
      const { scopeLevel, scopeId, validFrom, validUntil } = assignment
      if (validFrom && validFrom.getTime() > at) return []
      if (validUntil && validUntil.getTime() <= at) return []
      if ((scopeLevel == null) !== (scopeId == null)) return []
      const targetRank = rank(scopeLevel)
      return targetRank < 0 ? [] : [{ assignment, targetRank }]
    })
  }

  function filterOf(userId: string, assignments: readonly ScopedAssignment[], permission: string): ScopeFilter {
    const valid = active(assignments)
    const ids = new Map<number, Set<string>>()
    const add = (level: number, values: readonly string[]) => {
      const set = ids.get(level) ?? new Set<string>()
      for (const value of values) set.add(value)
      ids.set(level, set)
    }
    for (const { assignment, targetRank } of valid) {
      for (const granted of assignment.role.permissions) {
        if (granted.code !== permission) continue
        const level = rank(granted.level)
        if (level < 0) continue
        if (level >= targetRank) {
          // clamped to the assignment's target; unscoped at the widest level reaches all
          if (assignment.scopeId == null) return { kind: 'all' }
          add(targetRank, [assignment.scopeId])
        } else if (level === 0) {
          add(0, [userId])
        } else {
          // ponytail: a middle level below the target reaches the user's own
          // targets at that level (their other assignments); no hierarchy is known
          add(level, valid.flatMap((other) => (other.targetRank === level ? [other.assignment.scopeId as string] : [])))
        }
      }
    }
    const scopes = [...ids.entries()]
      .filter(([, set]) => set.size > 0)
      .sort(([a], [b]) => a - b)
      .map(([level, set]) => ({ level: levels[level] as string, ids: [...set] }))
    return scopes.length ? { kind: 'scoped', scopes } : NONE
  }

  async function where(user: AccessSubject | null | undefined, permission: string): Promise<ScopeFilter> {
    if (!user) return NONE
    return filterOf(user.id, await assignmentsOf(user.id), permission)
  }

  function matches(filter: ScopeFilter, target?: ScopeTarget): boolean {
    if (filter.kind !== 'scoped') return filter.kind === 'all'
    if (!target) return true
    return filter.scopes.some(({ level, ids }) => {
      const id = target[level]
      return id != null && ids.includes(id)
    })
  }

  async function can(user: AccessSubject | null | undefined, permission: string, target?: ScopeTarget) {
    return matches(await where(user, permission), target)
  }

  async function canGrant(
    granter: AccessSubject | null | undefined,
    role: ScopedRole,
    target?: AssignmentTarget | null
  ): Promise<boolean> {
    if (!granter) return false
    const targetRank = target ? rank(target.level) : widest
    if (targetRank < 0) return false
    const assignments = await assignmentsOf(granter.id)
    const located: ScopeTarget | undefined = target ? { ...target.within, [target.level]: target.id } : undefined
    return role.permissions.every(({ code, level }) => {
      const asked = rank(level)
      if (asked < 0) return false
      // the reach the grantee would get: clamped to the target, unscoped widest = all
      const granted = !target && asked === widest ? ALL : Math.min(asked, targetRank)
      const held = filterOf(granter.id, assignments, code)
      if (held.kind === 'all') return true
      if (held.kind === 'none' || granted === ALL) return false
      const reach = Math.max(...held.scopes.map((scope) => rank(scope.level)))
      return reach >= granted && (!located || matches(held, located))
    })
  }

  return {
    can,
    where,
    canGrant,
    async assert(user, permission, target) {
      if (!(await can(user, permission, target))) {
        throw config.createError?.(permission, target) ?? new AccessDeniedError(permission)
      }
    },
    invalidate(userId) {
      if (userId === undefined) cache.clear()
      else cache.delete(userId)
    }
  }
}

/**
 * A `ScopeFilter` as a Prisma `where`: `{}` for all, an empty `in` on a mapped
 * column for none (false at any depth: Prisma drops an empty `OR` nested in an
 * `AND`, which would match every row), else one `{ [column]: { in: ids } }`
 * per level, OR'ed.
 * `columns` maps each level to the model's column; a level the filter uses
 * without a column throws (a missing mapping must not widen the query).
 * AND it with the rest of the query: `{ AND: [prismaScopeWhere(...), filters] }`.
 */
export function prismaScopeWhere(
  filter: ScopeFilter,
  columns: Readonly<Record<string, string>>
): Record<string, unknown> {
  if (filter.kind === 'all') return {}
  if (filter.kind === 'none') {
    const column = Object.values(columns)[0]
    if (!column) throw new Error('prismaScopeWhere: no column mapped')
    return { [column]: { in: [] } }
  }
  return {
    OR: filter.scopes.map(({ level, ids }) => {
      const column = columns[level]
      if (!column) throw new Error(`prismaScopeWhere: no column for the scope level "${level}"`)
      return { [column]: { in: ids } }
    })
  }
}
