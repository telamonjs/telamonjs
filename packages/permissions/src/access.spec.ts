import { describe, it, expect, vi } from 'vitest'
import {
  AccessDeniedError,
  createAccessControl,
  prismaScopeWhere,
  type AccessControlConfig,
  type ScopedAssignment
} from './access'

const levels = ['own', 'team', 'branch', 'organization'] as const

const role = (...permissions: Array<[string, string?]>) => ({
  permissions: permissions.map(([code, level]) => ({ code, level }))
})

function setup(
  data: Record<string, ScopedAssignment[]>,
  config: Partial<AccessControlConfig> = {}
) {
  const load = vi.fn(async (userId: string) => data[userId] ?? [])
  const access = createAccessControl({ levels, load, ...config })
  return { access, load }
}

describe('createAccessControl', () => {
  describe('config', () => {
    it('rejects an empty or duplicated level list', () => {
      const load = async () => []
      expect(() => createAccessControl({ levels: [], load })).toThrow(/levels/)
      expect(() => createAccessControl({ levels: ['a', 'a'], load })).toThrow(/levels/)
    })

    it('rejects a negative ttl', () => {
      expect(() => createAccessControl({ levels, load: async () => [], ttlMs: -1 })).toThrow(/ttlMs/)
    })
  })

  describe('where', () => {
    it('is none without assignments, and for no user (without loading)', async () => {
      const { access, load } = setup({})
      expect(await access.where({ id: 'u1' }, 'orders.read')).toEqual({ kind: 'none' })
      expect(await access.where(null, 'orders.read')).toEqual({ kind: 'none' })
      expect(await access.where(undefined, 'orders.read')).toEqual({ kind: 'none' })
      expect(load).toHaveBeenCalledTimes(1)
    })

    it('is all for an unscoped assignment at the widest level (a missing level is the widest)', async () => {
      const { access } = setup({
        u1: [{ role: role(['orders.read'], ['orders.write', 'organization']) }]
      })
      expect(await access.where({ id: 'u1' }, 'orders.read')).toEqual({ kind: 'all' })
      expect(await access.where({ id: 'u1' }, 'orders.write')).toEqual({ kind: 'all' })
      expect(await access.where({ id: 'u1' }, 'orders.delete')).toEqual({ kind: 'none' })
    })

    it("clamps a permission to the assignment's target", async () => {
      const { access } = setup({
        u1: [
          { role: role(['orders.read', 'organization'], ['orders.write', 'branch']), scopeLevel: 'branch', scopeId: 'B1' }
        ]
      })
      const expected = { kind: 'scoped', scopes: [{ level: 'branch', ids: ['B1'] }] }
      expect(await access.where({ id: 'u1' }, 'orders.read')).toEqual(expected)
      expect(await access.where({ id: 'u1' }, 'orders.write')).toEqual(expected)
    })

    it("anchors the narrowest level at the user, scoped or not", async () => {
      const { access } = setup({
        u1: [{ role: role(['orders.read', 'own']), scopeLevel: 'branch', scopeId: 'B1' }],
        u2: [{ role: role(['orders.read', 'own']) }]
      })
      expect(await access.where({ id: 'u1' }, 'orders.read')).toEqual({
        kind: 'scoped',
        scopes: [{ level: 'own', ids: ['u1'] }]
      })
      expect(await access.where({ id: 'u2' }, 'orders.read')).toEqual({
        kind: 'scoped',
        scopes: [{ level: 'own', ids: ['u2'] }]
      })
    })

    it('anchors a middle level below the target at the targets the user is assigned to at that level', async () => {
      const { access } = setup({
        u1: [
          { role: role(['orders.read', 'team']), scopeLevel: 'branch', scopeId: 'B1' },
          { role: role(['other.read']), scopeLevel: 'team', scopeId: 'T1' },
          { role: role(['other.read']), scopeLevel: 'team', scopeId: 'T2' }
        ],
        u2: [{ role: role(['orders.read', 'team']), scopeLevel: 'branch', scopeId: 'B1' }]
      })
      expect(await access.where({ id: 'u1' }, 'orders.read')).toEqual({
        kind: 'scoped',
        scopes: [{ level: 'team', ids: ['T1', 'T2'] }]
      })
      // no team of their own: the grant reaches nothing
      expect(await access.where({ id: 'u2' }, 'orders.read')).toEqual({ kind: 'none' })
    })

    it('merges assignments by level, deduplicated, narrow to wide', async () => {
      const { access } = setup({
        u1: [
          { role: role(['orders.read', 'branch']), scopeLevel: 'branch', scopeId: 'B2' },
          { role: role(['orders.read', 'team']), scopeLevel: 'team', scopeId: 'T1' },
          { role: role(['orders.read', 'organization']), scopeLevel: 'branch', scopeId: 'B1' },
          { role: role(['orders.read', 'branch']), scopeLevel: 'branch', scopeId: 'B1' }
        ]
      })
      expect(await access.where({ id: 'u1' }, 'orders.read')).toEqual({
        kind: 'scoped',
        scopes: [
          { level: 'team', ids: ['T1'] },
          { level: 'branch', ids: ['B2', 'B1'] }
        ]
      })
    })

    it('is all when any assignment reaches everything', async () => {
      const { access } = setup({
        u1: [
          { role: role(['orders.read', 'branch']), scopeLevel: 'branch', scopeId: 'B1' },
          { role: role(['orders.read']) }
        ]
      })
      expect(await access.where({ id: 'u1' }, 'orders.read')).toEqual({ kind: 'all' })
    })

    it('skips assignments outside their validity window (validUntil is exclusive)', async () => {
      const now = new Date('2026-06-01T12:00:00Z')
      const { access } = setup(
        {
          u1: [
            { role: role(['a.read']), validFrom: new Date('2026-06-02T00:00:00Z') },
            { role: role(['b.read']), validUntil: now },
            { role: role(['c.read']), validFrom: now, validUntil: new Date('2026-06-01T12:00:01Z') }
          ]
        },
        { now: () => now }
      )
      expect(await access.where({ id: 'u1' }, 'a.read')).toEqual({ kind: 'none' })
      expect(await access.where({ id: 'u1' }, 'b.read')).toEqual({ kind: 'none' })
      expect(await access.where({ id: 'u1' }, 'c.read')).toEqual({ kind: 'all' })
    })

    it('skips malformed rows: a half target, an unknown level (fails closed)', async () => {
      const { access } = setup({
        u1: [
          { role: role(['a.read']), scopeLevel: 'branch' },
          { role: role(['b.read']), scopeId: 'B1' },
          { role: role(['c.read']), scopeLevel: 'region', scopeId: 'R1' },
          { role: role(['d.read', 'region']) }
        ]
      })
      for (const code of ['a.read', 'b.read', 'c.read', 'd.read']) {
        expect(await access.where({ id: 'u1' }, code)).toEqual({ kind: 'none' })
      }
    })
  })

  describe('can', () => {
    const data = {
      u1: [
        { role: role(['orders.read', 'branch']), scopeLevel: 'branch', scopeId: 'B1' },
        { role: role(['orders.write', 'own']), scopeLevel: 'branch', scopeId: 'B1' }
      ],
      admin: [{ role: role(['orders.read']) }]
    }

    it('without a target: whether the user holds the permission at any scope', async () => {
      const { access } = setup(data)
      expect(await access.can({ id: 'u1' }, 'orders.read')).toBe(true)
      expect(await access.can({ id: 'u1' }, 'orders.delete')).toBe(false)
      expect(await access.can(null, 'orders.read')).toBe(false)
    })

    it("with a target: matches the record's anchor at each granted level", async () => {
      const { access } = setup(data)
      const order = { own: 'u9', branch: 'B1' }
      expect(await access.can({ id: 'u1' }, 'orders.read', order)).toBe(true)
      expect(await access.can({ id: 'u1' }, 'orders.read', { branch: 'B2' })).toBe(false)
      expect(await access.can({ id: 'u1' }, 'orders.write', order)).toBe(false)
      expect(await access.can({ id: 'u1' }, 'orders.write', { own: 'u1', branch: 'B1' })).toBe(true)
      expect(await access.can({ id: 'u1' }, 'orders.read', { branch: null })).toBe(false)
      expect(await access.can({ id: 'admin' }, 'orders.read', { branch: 'B7' })).toBe(true)
    })
  })

  describe('assert', () => {
    it('resolves when allowed, rejects with a 403 AccessDeniedError otherwise', async () => {
      const { access } = setup({ u1: [{ role: role(['orders.read', 'branch']), scopeLevel: 'branch', scopeId: 'B1' }] })
      await expect(access.assert({ id: 'u1' }, 'orders.read', { branch: 'B1' })).resolves.toBeUndefined()
      const error = await access.assert({ id: 'u1' }, 'orders.read', { branch: 'B2' }).catch((e: unknown) => e)
      expect(error).toBeInstanceOf(AccessDeniedError)
      expect(error).toMatchObject({ status: 403, permission: 'orders.read' })
      await expect(access.assert(null, 'orders.read')).rejects.toBeInstanceOf(AccessDeniedError)
    })

    it('throws what createError builds', async () => {
      class Forbidden extends Error {}
      const { access } = setup({}, { createError: (permission) => new Forbidden(permission) })
      await expect(access.assert({ id: 'u1' }, 'orders.read')).rejects.toThrow(Forbidden)
    })
  })

  describe('cache and revocation', () => {
    it('loads once per ttl, then again (the revocation window)', async () => {
      let now = 0
      const { access, load } = setup({ u1: [{ role: role(['a.read']) }] }, { now: () => new Date(now) })
      await access.can({ id: 'u1' }, 'a.read')
      await access.where({ id: 'u1' }, 'a.read')
      expect(load).toHaveBeenCalledTimes(1)
      now = 59_999
      await access.can({ id: 'u1' }, 'a.read')
      expect(load).toHaveBeenCalledTimes(1)
      now = 60_000
      await access.can({ id: 'u1' }, 'a.read')
      expect(load).toHaveBeenCalledTimes(2)
    })

    it('a revoked assignment stops granting once the ttl passes', async () => {
      let now = 0
      const data: Record<string, ScopedAssignment[]> = { u1: [{ role: role(['a.read']) }] }
      const { access } = setup(data, { ttlMs: 1000, now: () => new Date(now) })
      expect(await access.can({ id: 'u1' }, 'a.read')).toBe(true)
      data.u1 = []
      expect(await access.can({ id: 'u1' }, 'a.read')).toBe(true)
      now = 1000
      expect(await access.can({ id: 'u1' }, 'a.read')).toBe(false)
    })

    it('invalidate(userId) drops one user, invalidate() drops all', async () => {
      const { access, load } = setup({})
      await access.can({ id: 'u1' }, 'a.read')
      await access.can({ id: 'u2' }, 'a.read')
      access.invalidate('u1')
      await access.can({ id: 'u1' }, 'a.read')
      await access.can({ id: 'u2' }, 'a.read')
      expect(load).toHaveBeenCalledTimes(3)
      access.invalidate()
      await access.can({ id: 'u1' }, 'a.read')
      await access.can({ id: 'u2' }, 'a.read')
      expect(load).toHaveBeenCalledTimes(5)
    })

    it('ttlMs: 0 loads on every call', async () => {
      const { access, load } = setup({}, { ttlMs: 0 })
      await access.can({ id: 'u1' }, 'a.read')
      await access.can({ id: 'u1' }, 'a.read')
      expect(load).toHaveBeenCalledTimes(2)
    })

    it('shares one load between concurrent calls and never caches a failure', async () => {
      const load = vi.fn<(userId: string) => Promise<ScopedAssignment[]>>()
      load.mockRejectedValueOnce(new Error('db down')).mockResolvedValue([{ role: role(['a.read']) }])
      const access = createAccessControl({ levels, load })
      await expect(access.can({ id: 'u1' }, 'a.read')).rejects.toThrow('db down')
      const results = await Promise.all([access.can({ id: 'u1' }, 'a.read'), access.can({ id: 'u1' }, 'a.read')])
      expect(results).toEqual([true, true])
      expect(load).toHaveBeenCalledTimes(2)
    })
  })

  describe('canGrant', () => {
    const data: Record<string, ScopedAssignment[]> = {
      admin: [{ role: role(['orders.read']) }],
      manager: [{ role: role(['orders.read', 'branch']), scopeLevel: 'branch', scopeId: 'B1' }],
      lead: [{ role: role(['orders.read', 'team']), scopeLevel: 'team', scopeId: 'T1' }],
      seller: [{ role: role(['orders.read', 'own']) }]
    }
    const branchRole = role(['orders.read', 'branch'])
    const orgRole = role(['orders.read', 'organization'])
    const ownRole = role(['orders.read', 'own'])

    it('a granter that reaches everything grants anything, anywhere', async () => {
      const { access } = setup(data)
      expect(await access.canGrant({ id: 'admin' }, orgRole)).toBe(true)
      expect(await access.canGrant({ id: 'admin' }, branchRole, { level: 'branch', id: 'B9' })).toBe(true)
    })

    it('grants only inside the targets the granter reaches', async () => {
      const { access } = setup(data)
      expect(await access.canGrant({ id: 'manager' }, branchRole, { level: 'branch', id: 'B1' })).toBe(true)
      // a wider role is clamped to the target, so it is the same grant
      expect(await access.canGrant({ id: 'manager' }, orgRole, { level: 'branch', id: 'B1' })).toBe(true)
      expect(await access.canGrant({ id: 'manager' }, branchRole, { level: 'branch', id: 'B2' })).toBe(false)
      // unscoped, the role reaches the whole organization: wider than a branch
      expect(await access.canGrant({ id: 'manager' }, orgRole)).toBe(false)
    })

    it("reaches a narrower target through the ancestors the caller passes in `within`", async () => {
      const { access } = setup(data)
      const team = { level: 'team', id: 'T1' }
      expect(await access.canGrant({ id: 'manager' }, branchRole, { ...team, within: { branch: 'B1' } })).toBe(true)
      expect(await access.canGrant({ id: 'manager' }, branchRole, { ...team, within: { branch: 'B2' } })).toBe(false)
      expect(await access.canGrant({ id: 'manager' }, branchRole, team)).toBe(false)
    })

    it('never grants a level wider than the granter holds', async () => {
      const { access } = setup(data)
      // a team lead cannot hand out a branch, even an own-level role there
      expect(await access.canGrant({ id: 'lead' }, ownRole, { level: 'branch', id: 'B1' })).toBe(false)
      expect(await access.canGrant({ id: 'lead' }, ownRole, { level: 'team', id: 'T1' })).toBe(true)
      expect(await access.canGrant({ id: 'seller' }, ownRole)).toBe(true)
      expect(await access.canGrant({ id: 'seller' }, role(['orders.read', 'team']))).toBe(false)
    })

    it('fails closed: no granter, a permission not held, an unknown level', async () => {
      const { access } = setup(data)
      expect(await access.canGrant(null, ownRole)).toBe(false)
      expect(await access.canGrant({ id: 'admin' }, role(['orders.write']))).toBe(false)
      expect(await access.canGrant({ id: 'admin' }, role(['orders.read', 'region']))).toBe(false)
      expect(await access.canGrant({ id: 'admin' }, ownRole, { level: 'region', id: 'R1' })).toBe(false)
      expect(await access.canGrant({ id: 'admin' }, role())).toBe(true)
    })
  })
})

describe('prismaScopeWhere', () => {
  const columns = { own: 'ownerId', team: 'teamId', branch: 'branchId' }

  it('maps all to no filter and none to a filter that matches nothing', () => {
    expect(prismaScopeWhere({ kind: 'all' }, columns)).toEqual({})
    // an empty `in` on a mapped column: false at any depth (Prisma drops an empty OR nested in an AND)
    expect(prismaScopeWhere({ kind: 'none' }, columns)).toEqual({ ownerId: { in: [] } })
    expect(() => prismaScopeWhere({ kind: 'none' }, {})).toThrow(/column/)
  })

  it('ORs one `in` per level', () => {
    expect(
      prismaScopeWhere(
        { kind: 'scoped', scopes: [{ level: 'own', ids: ['u1'] }, { level: 'branch', ids: ['B1', 'B2'] }] },
        columns
      )
    ).toEqual({ OR: [{ ownerId: { in: ['u1'] } }, { branchId: { in: ['B1', 'B2'] } }] })
  })

  it('throws on a level without a column', () => {
    expect(() =>
      prismaScopeWhere({ kind: 'scoped', scopes: [{ level: 'organization', ids: ['O1'] }] }, columns)
    ).toThrow(/organization/)
  })
})
