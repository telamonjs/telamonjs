/**
 * The generated service base, run: each test generates the monorepo fixture,
 * transpiles one `generated/<name>.service.base.ts` and calls it against a fake
 * Prisma client (the real `@nestjs/common` and `@telamonjs/data`), so the
 * behavior of the output is checked, not only its text.
 */
import 'reflect-metadata'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

  it('maps a constraint name Postgres cut at 63 bytes (long model + preset columns)', async () => {
    makeMonorepo(root)
    const tenant = 'organizationIdentifierColumnLongEnoughToPassTheLimit'
    writeFileSync(
      join(root, 'telamonjs.config.ts'),
      `import { defineConfig, definePreset } from '@telamonjs/cli/module'
export default defineConfig({ presets: [definePreset({ name: 't', model: { unique: (columns) => ['${tenant}', ...columns] } })] })
`
    )
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    // Prisma cuts the columns part and keeps the suffix
    const cut = 'territories_organizationIdentifierColumnLongEnoughToPassThe_key'
    const hit = service('territories', rejecting(adapterP2002(cut, 'territories')))
    await expect(hit.create({})).rejects.toMatchObject({ status: 409, message: 'Já existe um território com este código' })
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

describe('generated service base — list.reorder (milestones within a project)', () => {
  const OPTIONS = join(__dirname, '../__fixtures__/options')
  type Where = { AND: Array<{ projectId?: string }> }
  const rows = [
    { id: 'm1', projectId: 'p1', position: 0 },
    { id: 'm2', projectId: 'p1', position: 1 },
    { id: 'm3', projectId: 'p1', position: 2 },
    { id: 'm4', projectId: 'p2', position: 0 },
  ]

  /** A fake client over `rows`: the group of a where is its project; projects p1-p3 are visible. */
  function fake() {
    const calls = { transactions: 0, updates: [] as unknown[], created: [] as Array<{ data: Record<string, unknown> }> }
    const group = (where: Where) => rows.filter((r) => r.projectId === where.AND[1]?.projectId)
    const client: Record<string, unknown> = {
      milestone: {
        // the ids sent, or a whole group in its saved order
        findMany: async (args: { where: { id?: { in: string[] } } & Partial<Where> }) =>
          args.where.id
            ? rows.filter((r) => args.where.id?.in.includes(r.id))
            : group(args.where as Where).sort((a, b) => a.position - b.position),
        count: async (args: { where: Where }) => group(args.where).length,
        update: async (args: unknown) => (calls.updates.push(args), {}),
        aggregate: async (args: { where: Where }) => {
          const positions = group(args.where).map((r) => r.position)
          return { _max: { position: positions.length ? Math.max(...positions) : null } }
        },
        create: async (args: { data: Record<string, unknown> }) => (calls.created.push(args), { id: 'm9', ...args.data, project: { id: 'p1', name: 'P' } }),
      },
      project: { findFirst: async (args: { where: { id: string } }) => (['p1', 'p2', 'p3'].includes(args.where.id) ? { id: args.where.id } : null) },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => (calls.transactions++, fn(client)),
    }
    return { calls, milestones: service('milestones', client) }
  }

  beforeEach(async () => {
    makeMonorepo(root)
    cpSync(OPTIONS, join(root, 'telamonjs/modules'), { recursive: true })
    expect((await generateModule(['milestones'], { cwd: root })).exitCode).toBe(0)
  })

  it('reorder writes 0..n-1 in the order of the ids, in one transaction', async () => {
    const { calls, milestones } = fake()
    await milestones.reorder({ ids: ['m3', 'm1', 'm2'] })
    expect(calls.transactions).toBe(1)
    expect(calls.updates).toEqual([
      { where: { id: 'm3' }, data: { position: 0 } },
      { where: { id: 'm1' }, data: { position: 1 } },
      { where: { id: 'm2' }, data: { position: 2 } },
    ])
  })

  it('a subset takes the places it held, in its new order; the rows it leaves out keep theirs', async () => {
    const { calls, milestones } = fake()
    // m2 is hidden (a filter): m3 and m1 swap the places 0 and 2
    await milestones.reorder({ ids: ['m3', 'm1'] })
    expect(calls.updates).toEqual([
      { where: { id: 'm3' }, data: { position: 0 } },
      { where: { id: 'm1' }, data: { position: 2 } },
    ])
  })

  it('refuses an id outside the scope, rows of two projects and a repeated id (400), writing nothing', async () => {
    const { calls, milestones } = fake()
    await expect(milestones.reorder({ ids: ['m1', 'm2', 'm3', 'x9'] })).rejects.toMatchObject({ status: 400, message: 'ids: unknown milestones' })
    await expect(milestones.reorder({ ids: ['m1', 'm2', 'm3', 'm4'] })).rejects.toMatchObject({ status: 400, message: 'ids: the rows of one project only' })
    await expect(milestones.reorder({ ids: ['m1', 'm1', 'm2'] })).rejects.toMatchObject({ status: 400 })
    await expect(milestones.reorder({ ids: [] })).rejects.toMatchObject({ status: 400 })
    expect(calls.updates).toEqual([])
  })

  it('create puts the new row last in its project (max + 1), first in an empty one', async () => {
    const { calls, milestones } = fake()
    await milestones.create({ projectId: 'p1', title: 'x' })
    await milestones.create({ projectId: 'p3', title: 'y' })
    expect(calls.created.map((c) => c.data.position)).toEqual([3, 0])
  })
})

describe('generated service base — list hook, server columns, self refs', () => {
  const OPTIONS = join(__dirname, '../__fixtures__/options')

  /** A fake delegate recording the args of every call. */
  function recorder(row: Record<string, unknown>) {
    const calls: Record<string, unknown[]> = {}
    const record = (name: string, result: unknown) => async (args: unknown) => ((calls[name] ??= []).push(args), result)
    return {
      calls,
      delegate: {
        findMany: record('findMany', [row]),
        count: record('count', 1),
        findUnique: record('findUnique', row),
        findFirst: record('findFirst', { id: 'c0' }),
        create: record('create', row),
        update: record('update', row),
      },
    }
  }

  it('listWhere: the owned service adds conditions from its own query parameter, ANDed with scope', async () => {
    makeMonorepo(root)
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    const { calls, delegate } = recorder({ id: 't1' })
    const Base = service('territories', { territory: delegate }).constructor as new (prisma: unknown) => Service
    class Territories extends Base {
      protected async listWhere(query: { mine?: string }) {
        return query.mine === '1' ? { active: true } : {}
      }
    }
    await new Territories({ client: { territory: delegate } }).list({ mine: '1' })
    expect((calls.findMany[0] as { where: unknown }).where).toEqual({ AND: [{}, { active: true }] })
    // the default adds nothing
    await service('territories', { territory: delegate }).list({ mine: '1' })
    expect((calls.findMany[1] as { where: unknown }).where).toEqual({ AND: [{}, {}] })
  })

  it('a boolean list.status: ?active=true|false filters, another value is a 400, the counts are keyed true/false', async () => {
    makeMonorepo(root)
    const def = join(root, 'telamonjs/modules/territories.ts')
    writeFileSync(
      def,
      readFileSync(def, 'utf-8').replace(
        "  menu:",
        "  list: { filters: ['active'], status: { field: 'active', labels: { true: 'Ativo', false: 'Inativo' }, default: 'true' } },\n  menu:"
      )
    )
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    const { calls, delegate } = recorder({ id: 't1' })
    const groupBy = async () => [{ active: true, _count: { _all: 3 } }, { active: false, _count: { _all: 1 } }]
    const territories = service('territories', { territory: { ...delegate, groupBy } })
    await territories.list({ active: 'false' })
    expect((calls.findMany[0] as { where: { AND: unknown[] } }).where).toEqual({ AND: [{}, {}], active: false })
    await expect(territories.list({ active: 'yes' })).rejects.toMatchObject({ status: 400 })
    // the counts leave out their own filter
    expect(await territories.activeCounts({ active: 'true' })).toEqual({ true: 3, false: 1 })
  })

  it('a boolean filter next to the status: it cuts the list and the counts; the counts leave out the status only', async () => {
    makeMonorepo(root)
    writeFileSync(
      join(root, 'telamonjs/modules/orders.ts'),
      `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'orders',
  model: 'Order',
  label: { one: 'Order', other: 'Orders' },
  fields: {
    number: { type: 'text', label: 'Number' },
    paid: { type: 'boolean', label: 'Paid' },
    urgent: { type: 'boolean', label: 'Urgent' },
    gift: { type: 'boolean', label: 'Gift', optional: true },
  },
  list: { filters: ['urgent', 'paid', 'gift'], status: { field: 'paid', labels: { false: 'To pay', true: 'Paid' } } },
})
`
    )
    expect((await generateModule(['orders'], { cwd: root })).exitCode).toBe(0)
    const { calls, delegate } = recorder({ id: 'o1' })
    const wheres: unknown[] = []
    const groupBy = async (args: { where: unknown }) => (wheres.push(args.where), [{ paid: true, _count: { _all: 2 } }])
    const orders = service('orders', { order: { ...delegate, groupBy } })
    await orders.list({ urgent: 'true', paid: 'false', gift: 'false' })
    expect((calls.findMany[0] as { where: unknown }).where).toMatchObject({ urgent: true, paid: false, gift: false })
    await expect(orders.list({ urgent: 'yes' })).rejects.toMatchObject({ status: 400, message: 'urgent must be one of: true, false' })
    expect(await orders.paidCounts({ urgent: 'true', paid: 'false' })).toEqual({ true: 2 })
    expect(wheres).toEqual([{ AND: [{}, {}], urgent: true }])
  })

  it('server columns: every read and write omits them, so toOutput never sees them', async () => {
    makeMonorepo(root)
    cpSync(OPTIONS, join(root, 'telamonjs/modules'), { recursive: true })
    expect((await generateModule(['tasks'], { cwd: root })).exitCode).toBe(0)
    const { calls, delegate } = recorder({ id: 'k1', title: 'x', category: null })
    const tasks = service('tasks', { task: delegate, category: delegate })
    await tasks.list({})
    await tasks.getById('k1')
    await tasks.create({ title: 'x', code: 'c' })
    await tasks.update('k1', { title: 'y' })
    for (const name of ['findMany', 'findUnique', 'create', 'update']) {
      expect((calls[name][0] as { omit: unknown }).omit, name).toEqual({ codeHash: true })
    }
  })

  it('a self ref: update refuses the row as its own parent (400)', async () => {
    makeMonorepo(root)
    cpSync(OPTIONS, join(root, 'telamonjs/modules'), { recursive: true })
    expect((await generateModule(['categories'], { cwd: root })).exitCode).toBe(0)
    const { calls, delegate } = recorder({ id: 'c1', name: 'x', parent: null })
    const categories = service('categories', { category: delegate })
    await expect(categories.update('c1', { parentId: 'c1' })).rejects.toMatchObject({ status: 400, message: 'parentId: a row cannot be its own parent' })
    expect(calls.update).toBeUndefined()
    await categories.update('c1', { parentId: 'c0' })
    expect(calls.update).toHaveLength(1)
  })
})

describe('generated service base — list.extraFilters', () => {
  const DEFINITION = `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'quotes',
  model: 'Quote',
  label: { one: 'Cotação', other: 'Cotações' },
  fields: {
    title: { type: 'text', label: 'Título' },
    status: { type: 'enum', label: 'Status', values: { open: 'Aberta', closed: 'Fechada' } },
  },
  list: {
    filters: ['status'],
    status: { field: 'status' },
    extraFilters: {
      expiring: { label: 'A vencer', type: 'boolean' },
      answeredDays: { label: 'Respondida há', options: { '7': '7 dias', '30': '30 dias' } },
    },
  },
})
`
  type Args = { where: { AND: unknown[] } & Record<string, unknown> }

  /** The service over a client that records its queries; `rule` overrides \`listWhere\`, as the app's service does. */
  async function quotes(rule?: (query: Record<string, string>) => object) {
    makeMonorepo(root)
    writeFileSync(join(root, 'telamonjs/modules/quotes.ts'), DEFINITION)
    const run = await generateModule(['quotes'], { cwd: root })
    expect([run.exitCode, run.warnings]).toEqual([0, []])
    const calls: Args[] = []
    const call = (result: unknown) => async (args: Args) => (calls.push(args), result)
    const svc = service('quotes', { quote: { findMany: call([]), count: async () => 0, groupBy: call([]) } })
    if (rule) svc.listWhere = async (query) => rule(query as Record<string, string>)
    return { svc, calls }
  }

  it('hands the value to listWhere and never to Prisma as a column, in the list and in the counts', async () => {
    const { svc, calls } = await quotes((query) => (query.expiring === 'true' ? { dueOn: { lt: 'soon' } } : {}))
    await svc.list({ expiring: 'true' })
    await svc.statusCounts({ expiring: 'true' })
    expect(calls).toHaveLength(2)
    for (const { where } of calls) {
      expect(where.AND).toContainEqual({ dueOn: { lt: 'soon' } })
      expect(Object.keys(where)).toEqual(['AND'])
    }
  })

  it('refuses a value outside the options, or not true/false (400), before the rule runs', async () => {
    const { svc, calls } = await quotes(() => {
      throw new Error('the rule ran')
    })
    await expect(svc.list({ answeredDays: '8' })).rejects.toMatchObject({ status: 400, message: 'answeredDays must be one of: 7, 30' })
    await expect(svc.statusCounts({ expiring: '1' })).rejects.toMatchObject({ status: 400, message: 'expiring must be one of: true, false' })
    await expect(svc.list({ expiring: ['true', 'false'] })).rejects.toMatchObject({ status: 400 })
    expect(calls).toEqual([])
  })

  it('answers 501 for a filter whose rule was not written, also when listWhere is overridden for something else', async () => {
    const { svc, calls } = await quotes()
    await expect(svc.list({ expiring: 'true' })).rejects.toMatchObject({ status: 501, message: expect.stringContaining('listWhere of quotes.service.ts') })
    svc.listWhere = async (query) => ((query as Record<string, string>).expiring ? { dueOn: null } : {})
    await expect(svc.list({ expiring: 'true', answeredDays: '7' })).rejects.toMatchObject({ status: 501, message: expect.stringContaining('answeredDays') })
    expect(calls).toEqual([])
    // absent or empty: no filter, nothing to answer for
    await svc.list({ expiring: '' })
    expect(calls).toHaveLength(1)
  })

  it('types the query, and the generated spec asks for every value', async () => {
    await quotes()
    const read = (rel: string) => readFileSync(join(root, 'apps/api/src/modules/quotes', rel), 'utf-8')
    expect(read('generated/quotes.dto.ts')).toMatch(/expiring\?: string\n[\s\S]*answeredDays\?: string\n/)
    expect(read('quotes.service.ts')).toContain('query.expiring, query.answeredDays')
    const spec = read('generated/quotes.int.spec.ts')
    expect(spec).toContain('answers every value of answeredDays (its rule is in listWhere of quotes.service.ts)')
    expect(spec).toContain('answeredDays outside the list answers 400')
  })
})
