/**
 * The Route Handlers of the system parameters (templates/admin/parameters/app, copied by
 * `telamonjs add admin parameters`) run as written, with Prisma and the permission gate mocked.
 */
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { parameter } = vi.hoisted(() => ({ parameter: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() } }))
vi.mock('@/lib/prisma', () => ({ prisma: { parameter } }))
vi.mock('@/lib/auth', () => ({ requirePermission: async () => ({ id: 'u1' }) }))
vi.mock('@/lib/parameters', async () => await import('../../templates/admin/parameters/app/src/lib/parameters'))
vi.mock('@telamonjs/data', () => ({}))

const { POST } = await import('../../templates/admin/parameters/app/src/app/api/parameters/route')
const { PATCH } = await import('../../templates/admin/parameters/app/src/app/api/parameters/[id]/route')

const request = (method: string, body: unknown) => new NextRequest('http://app.test/api/parameters', { method, body: JSON.stringify(body) })
const patch = (body: unknown) => PATCH(request('PATCH', body), { params: Promise.resolve({ id: 'p1' }) })

beforeEach(() => {
  vi.resetAllMocks()
  parameter.create.mockImplementation(async ({ data }) => data)
  parameter.update.mockImplementation(async ({ data }) => data)
})

describe('system parameters of the single app', () => {
  it('POST: a parameter without type and public is a private text', async () => {
    expect((await POST(request('POST', { key: 'a', value: 'x' }))).status).toBe(201)
    expect(parameter.create).toHaveBeenCalledWith({ data: { key: 'a', value: 'x', type: 'STRING', public: false } })
  })

  it('PATCH writes what the body names: the type and the visibility of the row are never put back to their defaults', async () => {
    parameter.findUnique.mockResolvedValue({ id: 'p1', key: 'a', value: '10', type: 'NUMBER', public: true })
    expect((await patch({ description: 'Limit' })).status).toBe(200)
    expect(parameter.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { description: 'Limit' } })
    // the value is read as the type the row has
    expect((await patch({ value: 'ten' })).status).toBe(400)
    expect((await patch({ type: 'BOOLEAN', value: 'true', public: false })).status).toBe(200)
    expect(parameter.update).toHaveBeenLastCalledWith({ where: { id: 'p1' }, data: { type: 'BOOLEAN', value: 'true', public: false } })
  })
})
