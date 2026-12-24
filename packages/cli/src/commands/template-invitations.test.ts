/**
 * The Route Handlers of `add admin invitations` in a single app, run against
 * the template files with an in-memory Prisma: a transaction that throws leaves
 * the rows as they were. The monorepo has the same rules in
 * `invitations.service.spec.ts`, which ships with the module.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

type Row = Record<string, unknown>
type Args = { where: Row; data: Row }

const state = vi.hoisted(() => {
  const db: { invitations: Record<string, unknown>[]; users: Record<string, unknown>[] } = { invitations: [], users: [] }
  const matches = (row: Record<string, unknown>, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => {
      if (typeof value !== 'object' || value === null) return row[key] === value
      const op = value as { equals?: string; gt?: Date; lte?: Date }
      if (op.equals !== undefined) return String(row[key]).toLowerCase() === op.equals.toLowerCase()
      return op.gt ? (row[key] as Date) > op.gt : (row[key] as Date) <= (op.lte as Date)
    })
  const apply = (row: Record<string, unknown>, data: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(data)) {
      const step = (value as { increment?: number } | null)?.increment
      row[key] = step === undefined ? value : (row[key] as number) + step
    }
  }
  const prisma = {
    role: {
      count: async ({ where }: { where: { id: { in: string[] } } }) => where.id.in.length,
      findMany: vi.fn(),
    },
    permission: { findMany: async () => [] },
    user: {
      findMany: async () => [],
      findFirst: async ({ where }: Args) => db.users.find((row) => matches(row, where)) ?? null,
      create: vi.fn(async ({ data }: Args) => {
        const user = { ...data, id: `u${db.users.length + 1}` }
        db.users.push(user)
        return user
      }),
    },
    invitation: {
      findUnique: async ({ where }: Args) => {
        const row = db.invitations.find((candidate) => matches(candidate, where))
        return row ? { ...row } : null
      },
      findFirst: async ({ where }: Args) => db.invitations.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: Args) => {
        const row = { id: `i${db.invitations.length + 1}`, status: 'PENDING', resendCount: 0, ...data }
        db.invitations.push(row)
        return { ...row }
      },
      update: async ({ where, data }: Args) => {
        const row = db.invitations.find((candidate) => matches(candidate, where))
        if (!row) throw Object.assign(new Error('not found'), { code: 'P2025' })
        apply(row, data)
        return { ...row }
      },
      updateMany: async ({ where, data }: Args) => {
        const rows = db.invitations.filter((candidate) => matches(candidate, where))
        rows.forEach((row) => apply(row, data))
        return { count: rows.length }
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const before = { invitations: db.invitations.map((row) => ({ ...row })), users: db.users.map((row) => ({ ...row })) }
      try {
        return await fn(prisma)
      } catch (error) {
        Object.assign(db, before)
        throw error
      }
    },
  }
  return { db, prisma, sendMail: vi.fn<(message: { to: string; subject: string; text: string; html: string }) => Promise<void>>() }
})

const operator = { id: 'u-op', roles: [{ code: 'operator' }], permissions: ['users.read', 'invitations.write'] }
let actor = operator

vi.mock('@/lib/prisma', () => ({ prisma: state.prisma }))
vi.mock('@/lib/auth', () => ({ requirePermission: async () => actor }))
vi.mock('@/lib/mail', () => ({ sendMail: state.sendMail }))
vi.mock('@/rbac', async () => await import('../../templates/app/src/rbac'))
vi.mock('@/lib/invitations', async () => await import('../../templates/admin/invitations/app/src/lib/invitations'))
vi.mock('bcryptjs', () => ({ default: { hash: async (plain: string) => `hash:${plain}` } }))
vi.mock('@telamonjs/data', () => ({}))
vi.mock('@telamonjs/auth', async () => await import('../../../auth/src/index'))

const invitations = await import('../../templates/admin/invitations/app/src/app/api/invitations/route')
const resendRoute = await import('../../templates/admin/invitations/app/src/app/api/invitations/[id]/resend/route')
const acceptRoute = await import('../../templates/admin/invitations/app/src/app/api/invitations/accept/route')

const { db, prisma, sendMail } = state
const post = (body: unknown = {}) => new NextRequest('http://app.test/api/x', { method: 'POST', body: JSON.stringify(body) })
const invite = (email = 'new@example.com', roleIds = ['r-viewer']) => invitations.POST(post({ email, roleIds }))
const resend = (id = 'i1') => resendRoute.POST(post(), { params: Promise.resolve({ id }) })
const accept = (token: string) => acceptRoute.POST(post({ token, name: 'New', password: 'long-enough' }))
/** The token in the link of the last email. */
const mailedToken = () => /\/convite\/([\w-]+)/.exec(sendMail.mock.calls.at(-1)?.[0].text ?? '')?.[1] ?? ''

beforeEach(() => {
  actor = operator
  Object.assign(db, { invitations: [], users: [] })
  sendMail.mockReset().mockResolvedValue(undefined)
  prisma.role.findMany.mockReset().mockResolvedValue([{ id: 'r-viewer', name: 'Viewer', code: 'viewer', permissions: [{ permission: { code: 'users.read' } }] }])
  vi.stubEnv('NEXTAUTH_URL', 'https://app.example.com/')
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('invitations of the single app', () => {
  it('the admin role, invited by someone who only holds invitations.write: 403, no invitation is stored', async () => {
    prisma.role.findMany.mockResolvedValueOnce([{ id: 'r-admin', code: 'admin', permissions: [] }])
    expect((await invite('new@example.com', ['r-admin'])).status).toBe(403)
    expect(db.invitations).toEqual([])
  })

  it('an email that cannot be sent: 502 and no invitation is stored', async () => {
    sendMail.mockRejectedValueOnce(new Error('smtp down'))
    const res = await invite()
    expect(res.status).toBe(502)
    expect(db.invitations).toEqual([])
  })

  it('a resend whose email fails: 502, and the previous link still works', async () => {
    expect((await invite()).status).toBe(201)
    const token = mailedToken()
    sendMail.mockRejectedValueOnce(new Error('smtp down'))

    const res = await resend()

    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ message: 'Could not send the invitation email' })
    expect((await accept(token)).status).toBe(201)
  })

  it('a resend replaces the link: the previous one answers 410', async () => {
    await invite()
    const old = mailedToken()
    expect((await resend()).status).toBe(200)
    expect((await accept(old)).status).toBe(410)
    expect((await accept(mailedToken())).status).toBe(201)
  })

  it('a resend checks the ceiling of who resends: 403, nothing sent', async () => {
    await invite()
    actor = { ...operator, permissions: ['invitations.write'] }
    expect((await resend()).status).toBe(403)
    expect(sendMail).toHaveBeenCalledTimes(1)
  })

  it('a resend to an email that became a user: 409, nothing sent', async () => {
    await invite()
    db.users.push({ id: 'u1', email: 'New@example.com' })
    expect((await resend()).status).toBe(409)
    expect(sendMail).toHaveBeenCalledTimes(1)
  })

  it('at most 5 resends, then 409', async () => {
    await invite()
    for (let n = 0; n < 5; n++) expect((await resend()).status).toBe(200)
    expect((await resend()).status).toBe(409)
    expect(sendMail).toHaveBeenCalledTimes(6)
  })
})
