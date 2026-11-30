/**
 * The generated service base, run: each test generates the monorepo fixture,
 * transpiles one `generated/<name>.service.base.ts` and calls it against a fake
 * Prisma client (the real `@nestjs/common` and `@telamonjs/data`), so the
 * behavior of the output is checked, not only its text.
 */
import 'reflect-metadata'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { generateModule } from '../command.js'
import { makeMonorepo } from '../__fixtures__/monorepo/make.js'

const requireReal = createRequire(import.meta.url)

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-service-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

/** Runs a generated TS file as CommonJS: domain files are loaded the same way, the app's own imports are stubbed. */
function load(path: string, stubs: Record<string, unknown> = {}): Record<string, unknown> {
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf-8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, experimentalDecorators: true },
  })
  const module = { exports: {} as Record<string, unknown> }
  const require = (id: string): unknown => {
    if (id in stubs) return stubs[id]
    const domain = id.match(/^@acme\/shared\/domain\/([\w-]+)$/)
    if (domain) return load(join(root, `packages/shared/src/domain/${domain[1]}.ts`))
    if (id.startsWith('.')) return {} // the DTOs and PrismaService: types and a constructor parameter only
    return requireReal(id)
  }
  new Function('require', 'module', 'exports', outputText)(require, module, module.exports)
  return module.exports
}

type Service = Record<string, (...args: unknown[]) => Promise<unknown>>

/** The generated base class of `name`, built over `client` (the fake `PrismaService.client`). */
function service(name: string, client: Record<string, unknown>, stubs: Record<string, unknown> = {}): Service {
  const exports = load(join(root, `apps/api/src/modules/${name}/generated/${name}.service.base.ts`), { '@prisma/client': { Prisma: {} }, ...stubs })
  const Base = Object.values(exports).find((v) => typeof v === 'function') as new (prisma: unknown) => Service
  return new Base({ client })
}

/** A `PrismaClientKnownRequestError` P2002 as `@prisma/adapter-pg` raises it: no `meta.target`, the constraint in the cause. */
function adapterP2002(index: string, table: string): Error {
  const cause = { originalCode: '23505', originalMessage: `duplicate key value violates unique constraint "${index}"`, kind: 'UniqueConstraintViolation', constraint: { index }, table }
  return Object.assign(new Error('Unique constraint failed'), {
    name: 'PrismaClientKnownRequestError',
    code: 'P2002',
    clientVersion: '7.10.1',
    meta: { modelName: 'Territory', driverAdapterError: Object.assign(new Error('UniqueConstraintViolation'), { name: 'DriverAdapterError', cause }) },
  })
}

const rejecting = (error: Error) => ({ territory: { create: async () => Promise.reject(error) } })

describe('generated service base — unique violations', () => {
  it('maps a P2002 from @prisma/adapter-pg (constraint index, no target) to the 409 of its unique', async () => {
    makeMonorepo(root)
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    const territories = service('territories', rejecting(adapterP2002('territories_code_key', 'territories')))
    await expect(territories.create({})).rejects.toMatchObject({ status: 409, message: 'Já existe um território com este código' })
  })

  it('maps the index of a unique whose columns a preset rewrote, and rethrows any other constraint', async () => {
    makeMonorepo(root)
    writeFileSync(
      join(root, 'telamonjs.config.ts'),
      `import { defineConfig, definePreset } from '@telamonjs/cli/module'
export default defineConfig({ presets: [definePreset({ name: 't', model: { unique: (columns) => ['tenantId', ...columns] } })] })
`
    )
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    const hit = service('territories', rejecting(adapterP2002('territories_tenantId_code_key', 'territories')))
    await expect(hit.create({})).rejects.toMatchObject({ status: 409, message: 'Já existe um território com este código' })
    const other = adapterP2002('territories_name_key', 'territories')
    await expect(service('territories', rejecting(other)).create({})).rejects.toBe(other)
  })

  it('still maps meta.target (no driver adapter)', async () => {
    makeMonorepo(root)
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    const error = Object.assign(new Error('Unique constraint failed'), { name: 'PrismaClientKnownRequestError', code: 'P2002', clientVersion: '7.10.1', meta: { target: ['code'] } })
    await expect(service('territories', rejecting(error)).create({})).rejects.toMatchObject({ status: 409 })
  })
})

describe('generated service base — parents', () => {
  /** A fake client: `territory.findFirst` finds the ids in `visible`, every call recorded. */
  function fake(visible: string[]) {
    const lookups: unknown[] = []
    const created: unknown[] = []
    const row = { id: 'c1', area: null, latitude: null, longitude: null, territory: { id: 't1', name: 'T' }, origin: null }
    const client = {
      territory: {
        findFirst: async (args: { where: { id: string } }) => (lookups.push(args), visible.includes(args.where.id) ? { id: args.where.id } : null),
      },
      community: {
        create: async (args: unknown) => (created.push(args), row),
        findUnique: async () => row,
        update: async () => row,
        findMany: async () => [],
        count: async () => 0,
      },
    }
    return { lookups, created, client }
  }

  it('create and update refuse a parent the caller cannot see (400), before writing', async () => {
    makeMonorepo(root)
    expect((await generateModule(['communities'], { cwd: root })).exitCode).toBe(0)
    const { client, created } = fake(['t1'])
    const communities = service('communities', client)
    await expect(communities.create({ territoryId: 't2', name: 'x', kind: 'other' })).rejects.toMatchObject({ status: 400, message: 'territoryId: unknown Territory' })
    await expect(communities.create({ territoryId: 't1', originId: 't9', name: 'x', kind: 'other' })).rejects.toMatchObject({ message: 'originId: unknown Territory' })
    expect(created).toEqual([])
    await expect(communities.update('c1', { originId: 't9' })).rejects.toMatchObject({ status: 400 })
    // a visible parent, and an optional ref set to null, pass
    await communities.create({ territoryId: 't1', originId: null, name: 'x', kind: 'other' })
    expect(created).toHaveLength(1)
    // the list filter answers 404 through the same lookup
    await expect(communities.list({ territoryId: 't2' })).rejects.toMatchObject({ status: 404 })
  })

  it('parentWhere confines every parent lookup: list filters, create and update', async () => {
    makeMonorepo(root)
    writeFileSync(
      join(root, 'telamonjs.config.ts'),
      `import { defineConfig, definePreset } from '@telamonjs/cli/module'
export default defineConfig({
  presets: [
    definePreset({
      name: 't',
      fragments: { 'service.imports': "import { requireTenant } from '../../../common/tenant'" },
      parentWhere: (field) => (field.ref.generated ? 'tenantId: requireTenant(),' : undefined),
    }),
  ],
})
`
    )
    expect((await generateModule(['communities'], { cwd: root })).exitCode).toBe(0)
    const { client, lookups } = fake(['t1'])
    const communities = service('communities', client, { '../../../common/tenant': { requireTenant: () => 'tenant-a' } })
    await communities.create({ territoryId: 't1', name: 'x', kind: 'other' })
    await communities.update('c1', { territoryId: 't1' })
    await communities.list({ territoryId: 't1' })
    const scoped = { where: { id: 't1', tenantId: 'tenant-a' }, select: { id: true } }
    expect(lookups).toEqual([scoped, scoped, scoped])
  })
})
