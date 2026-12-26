/**
 * Definition and preset options of the generated integration spec and of an
 * insert-only module: `spec.body` / `spec.change`, `insertOnly`,
 * `specParentWhere`, sample values that vary per call, `own` of the spec, and
 * the inverse-side warning printed only when the line is really missing.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { generateModule } from '../command.js'
import { makeMonorepo } from '../__fixtures__/monorepo/make.js'

let root: string
const at = (rel: string) => join(root, rel)
const read = (rel: string) => readFileSync(at(rel), 'utf-8')
const spec = (name: string) => read(`apps/api/src/modules/${name}/generated/${name}.int.spec.ts`)
/** Adds `keys` (definition source) to the top of a fixture definition. */
const define = (name: string, keys: string) => {
  const path = at(`telamonjs/modules/${name}.ts`)
  writeFileSync(path, readFileSync(path, 'utf-8').replace('defineModule({\n', `defineModule({\n${keys}\n`))
}
const config = (body: string) =>
  writeFileSync(at('telamonjs.config.ts'), `import { defineConfig, definePreset } from '@telamonjs/cli/module'\nexport default defineConfig(${body})\n`)

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-spec-'))
  makeMonorepo(root)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('generate module — integration spec options', () => {
  it('spec.body is merged over the generated body wherever the module is built; spec.change replaces the PATCH body', async () => {
    define('community-visits', "  spec: { body: '{ people: 3, followUpOn: b.visitedOn }', change: '{ people: 5 }' },")
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    for (const name of ['community-visits', 'communities']) {
      // its own spec and the spec of its parent, which creates it as a child
      expect(spec(name)).toMatch(/\n {6}const b: Body = \{\n {8}communityId,\n[\s\S]*?\n {6}\}\n {6}return \{ \.\.\.b, \.\.\.\(\{ people: 3, followUpOn: b\.visitedOn \}\) \}\n/)
    }
    expect(spec('community-visits')).toContain('    const change: Body = { people: 5 }\n')
    // a module without spec keeps the plain body
    expect(spec('territories')).toContain("    'territories': async () => ({\n")
  })

  it('specParentWhere confines the hand-written parent a body picks; presets compose', async () => {
    config(`{
  presets: [
    definePreset({ name: 'a', specParentWhere: (field) => (field.ref.generated ? undefined : 'tenantId: api.tenantId,') }),
    definePreset({ name: 'b', specParentWhere: () => 'active: true' }),
  ],
}`)
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    expect(spec('community-visits')).toContain(
      'const visitedById = (await api.prisma.user.findFirst({ where: { tenantId: api.tenantId, active: true }, select: { id: true } }))?.id'
    )
    config("{ presets: [definePreset({ name: 'a', specParentWhere: 'tenantId' })] }")
    await expect(generateModule([], { cwd: root })).rejects.toThrow(/presets\[0\]\.specParentWhere: must be a function/)
  })

  it('dates, decimals and coordinates vary per call (a unique with them holds for siblings)', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const visits = spec('community-visits')
    expect(visits).not.toContain("'2026-01-15'")
    expect(visits).toContain('        visitedOn: day(),\n')
    const source = visits.match(/\n {2}const day = (.*)\n/)?.[1]
    const day = new Function(`return ${source}`)() as () => string
    const days = Array.from({ length: 50 }, day)
    for (const d of days) expect(new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10)).toBe(d)
    expect(new Set(days).size).toBeGreaterThan(40)

    const communities = spec('communities')
    const value = (column: string) => new Function(`return ${communities.match(new RegExp(`\\n {8}${column}: (.*),\\n`))?.[1]}`) as () => number
    // Decimal(10, 3), lat ±90, lng ±180
    for (const [column, max, scale] of [['area', 10_000_000, 3], ['latitude', 90, 6], ['longitude', 180, 6]] as const) {
      const values = Array.from({ length: 50 }, value(column))
      expect(new Set(values).size, column).toBeGreaterThan(40)
      for (const v of values) {
        expect(Math.abs(v), column).toBeLessThanOrEqual(max)
        expect((String(v).split('.')[1] ?? '').length, column).toBeLessThanOrEqual(scale)
      }
    }
  })

  it('a value the pattern cannot give is checked after spec.body, so spec.body can provide it', async () => {
    const path = at('telamonjs/modules/territories.ts')
    writeFileSync(path, readFileSync(path, 'utf-8').replace("pattern: '^[A-Z]{2,4}$'", () => "pattern: '^(\\\\d{2}|\\\\d{4})$'"))
    define('territories', "  spec: { body: '{ code: \\'12\\' }' },")
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const territories = spec('territories')
    expect(territories).not.toContain('code: fail(')
    expect(territories).toMatch(/const out: Body = \{ \.\.\.b, \.\.\.\(\{ code: '12' \}\) \}\n {6}if \(out\.code === undefined\) fail\('territories\.code: no value derived/)
    expect(territories).toContain('      return out\n')
  })

  it('spec.together: the 409 case copies the whole group from the first row', async () => {
    define('communities', "  spec: { together: [['territory', 'origin']] },")
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    expect(spec('communities')).toContain('body: { ...(await bodies[MODULE]()), territoryId: first.territoryId, name: first.name, originId: first.originId },')
  })

  it('spec.remove is how a row of the module goes, in every spec that creates one; its DELETE cases are left to the owned spec', async () => {
    define('communities', "  spec: { remove: 'api.prisma.$transaction([api.prisma.note.deleteMany({ where: { communityId: id } }), api.prisma.community.deleteMany({ where: { id } })])' },")
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const remover = "    'communities': async (id) => (api.prisma.$transaction([api.prisma.note.deleteMany({ where: { communityId: id } }), api.prisma.community.deleteMany({ where: { id } })])),\n"
    // its own spec, its parent's and its child's
    for (const name of ['communities', 'territories', 'community-visits']) {
      expect(spec(name), name).toContain(remover)
      expect(spec(name), name).toContain("    'territories': (id) => api.prisma.territory.deleteMany({ where: { id } }),\n")
    }
    const communities = spec('communities')
    expect(communities).toContain("it('creates, reads and updates a row'")
    expect(communities).not.toMatch(/'DELETE'[^\n]*tokens\.writer/)
    expect(communities).toContain("it.todo('deletes a row, or refuses to (spec.remove: DELETE has a rule of its own, test it in ../communities.spec.ts)')")
    // the guard answers before any rule of the service
    expect(communities).toMatch(/'DELETE'[^\n]*tokens\.reader[^\n]*403/)
    // the other modules keep their DELETE cases
    expect(spec('territories')).toContain("it('creates, reads, updates and deletes a row'")
    expect(spec('territories')).toContain("it('refuses to delete a row that has communities (400)'")
    for (const name of ['communities', 'territories', 'community-visits']) {
      expect(ts.transpileModule(spec(name), { reportDiagnostics: true }).diagnostics, name).toEqual([])
    }
  })

  it('the delete-with-children case creates the child from its own body and deletes the parent it points at', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const territories = spec('territories')
    expect(territories).toContain("const child = await create('communities', await bodies['communities']())")
    expect(territories).toContain("expect((await api.request('DELETE', `/${MODULE}/${child.territoryId}`, { token: tokens.writer })).status).toBe(400)")
  })

  it('an optional field spec.body sets is not filtered by its first row (it may be empty): a todo', async () => {
    const path = at('telamonjs/modules/communities.ts')
    writeFileSync(path, readFileSync(path, 'utf-8').replace("filters: ['territory', 'kind']", "filters: ['territory', 'kind', 'origin']"))
    define('communities', "  spec: { body: '{ originId: null }' },")
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const communities = spec('communities')
    expect(communities).toContain("it.todo('filters by originId (spec.body sets it, so a row may leave it empty: test it in ../communities.spec.ts)')")
    expect(communities).toContain("it('a originId the caller cannot see answers 404'")
    expect(communities).toContain("it('filters by territoryId'")
  })

  it("own takes the generated spec over: created once, never rewritten, --check ignores it", async () => {
    define('territories', "  own: ['territories.int.spec.ts'],")
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const path = 'apps/api/src/modules/territories/generated/territories.int.spec.ts'
    expect(read(path)).not.toMatch(/^\/\/ @generated/)
    writeFileSync(at(path), `${read(path)}// the app's cases\n`)
    const run = await generateModule([], { cwd: root })
    expect([run.exitCode, run.refused, run.kept.includes(path)]).toEqual([0, [], true])
    expect(read(path)).toContain("// the app's cases")
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(0)
  })
})

describe('generate module — insertOnly', () => {
  beforeEach(() => {
    define('community-visits', '  insertOnly: true,')
    define('territories', '  insertOnly: true,')
  })

  it('no update nor delete in the controller, service base and web client', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const dir = 'apps/api/src/modules/community-visits/generated'
    const controller = read(`${dir}/community-visits.controller.ts`)
    expect(controller).not.toMatch(/@Patch|@Delete|\bPatch\b|\bDelete\b/)
    expect(controller).toContain('@Post()')
    const base = read(`${dir}/community-visits.service.base.ts`)
    expect(base).not.toMatch(/async update\(|async remove\(|beforeUpdate|beforeDelete/)
    expect(base).toContain('async create(dto: CreateCommunityVisitDto)')
    const client = read('apps/web/src/lib/api/community-visits-client.ts')
    expect(client).not.toMatch(/update:|delete:|apiPatch|apiDelete/)
    expect(read('packages/shared/src/rbac.ts')).toContain("{ code: 'territories.write', category: 'Territórios', description: 'Create territories' },")
  })

  it('the web config has no edit or delete: no actions, mutations nor edit dialog', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const config = read('apps/web/src/app/admin/community-visits/config.tsx')
    expect(config).toContain("      view: { icon: getIcon('Eye'), tooltip: msg('telamonjs.common.view') },\n      edit: false,\n      delete: false,\n")
    expect(config).not.toMatch(/mutationFn: async \(\{ id/)
    expect(config).not.toMatch(/getForEdit|urlParam: 'edit'|confirmDeleteDescription|edit: 'communities\.write'/)
    // a row click opens the record read-only; create keeps its dialog
    expect(config).toContain('getForView: communityVisitsApi.getById,')
    expect(config).toMatch(/urlParam: 'view'[\s\S]*urlParam: 'create'/)
  })

  it('the spec asserts PATCH and DELETE are refused and the row survives; no DELETE case', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const visits = spec('community-visits')
    expect(visits).toContain("it('creates and reads a row; update and delete are refused (insert-only)'")
    expect(visits).toContain("expect((await api.request('PATCH', `/${MODULE}/${row.id}`, { token: tokens.writer, body: change })).status).toBe(404)")
    expect(visits).toContain("expect((await api.request('DELETE', `/${MODULE}/${row.id}`, { token: tokens.writer })).status).toBe(404)")
    expect(visits).toMatch(/const after = await api\.request\('GET', `\/\$\{MODULE\}\/\$\{row\.id\}`, \{ token: tokens\.reader \}\)\n {4}expect\(after\.status\)\.toBe\(200\)\n {4}expect\(after\.body\)\.toMatchObject\(body\)/)
    expect(visits).not.toContain("'update: communityId set to null'")
    expect(visits).not.toMatch(/tokens\.reader[^\n]*\n[^\n]*'PATCH'/)
    // an insert-only parent cannot be deleted at all: no "refuses to delete" case
    expect(spec('territories')).not.toContain('refuses to delete')
    expect(spec('communities')).toContain("it('refuses to delete a row that has community-visits (400)'")
  })
})

describe('generate module — the spec removes what it created', () => {
  type Hook = () => unknown
  /**
   * Runs a generated spec for real against a fake API whose DELETE route
   * always refuses (409), and returns what its cleanup did. `remove` runs
   * before each delete in the database: throw to keep the row.
   */
  async function run(name: string, remove?: (delegate: string, id: string) => void, closeError?: Error) {
    const source = spec(name)
    const removed: string[] = []
    const posted: string[] = []
    let closed = 0
    const delegate = (model: string) => ({
      findFirst: async () => ({ id: 'user-1' }),
      deleteMany: async ({ where }: { where: { id: string } }) => {
        remove?.(model, where.id)
        removed.push(where.id)
        return { count: 1 }
      },
    })
    const api = {
      prisma: new Proxy({}, { get: (_, model: string) => delegate(model) }),
      token: async () => 'token',
      request: async (method: string, path: string, { body = {} }: { body?: object } = {}) => {
        // an unknown parent (400) and a caller without the write code (403) create nothing
        const refused = !Object.keys(body).length || JSON.stringify(body).includes('00000000-0000')
        if (method !== 'POST' || refused) return { status: 409, body: {} }
        const id = `${path.slice(1)}-${posted.length + 1}`
        posted.push(id)
        return { status: 201, body: { ...body, id } }
      },
      close: async () => {
        closed++
        if (closeError) throw closeError
      },
    }
    const hooks = { before: [] as Hook[], after: [] as Hook[], tests: [] as Hook[] }
    const top = (_: string, body: Hook) => body()
    const test = Object.assign((_: string, body: Hook) => hooks.tests.push(body), { each: () => () => undefined, todo: () => undefined })
    const modules: Record<string, unknown> = { '../../../../test/int-harness': { describeIntegration: top, startApi: async () => api } }
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
    new Function('require', 'exports', 'describe', 'it', 'beforeAll', 'afterAll', 'expect', js)(
      // a domain file: only its enum lists are read
      (id: string) => modules[id] ?? new Proxy({}, { get: () => ['settlement', 'quilombo'] }),
      {},
      top,
      test,
      (hook: Hook) => hooks.before.push(hook),
      (hook: Hook) => hooks.after.push(hook),
      expect
    )
    for (const hook of hooks.before) await hook()
    // most assertions fail against the fake API: only the rows they create matter here
    for (const body of hooks.tests) await Promise.resolve(body()).catch(() => undefined)
    let error: Error | undefined
    for (const hook of hooks.after) await Promise.resolve(hook()).catch((e: Error) => (error = e))
    return { posted, removed, closed, error }
  }

  it.each([['a module with DELETE', ''], ['an insert-only module', '  insertOnly: true,']])('%s: every row, newest first, whatever the service refuses', async (_, keys) => {
    define('community-visits', keys)
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const { posted, removed, closed, error } = await run('community-visits')
    expect(posted.length).toBeGreaterThan(3)
    expect(removed).toEqual([...posted].reverse())
    expect(error).toBeUndefined()
    expect(closed).toBe(1)
  })

  it('a row that stays does not stop the others, and fails the suite with its module, id and reason', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const { posted, removed, closed, error } = await run('community-visits', (model, id) => {
      if (model === 'territory' && id === 'territories-1')
        throw new Error('\nInvalid `deleteMany()` invocation:\n\n\nForeign key constraint violated on the constraint: `badges_territoryId_fkey`')
    })
    expect(removed).toEqual([...posted].reverse().filter(id => id !== 'territories-1'))
    expect(error?.message).toContain('still in the database')
    expect(error?.message).toContain('territories territories-1: Foreign key constraint violated on the constraint: `badges_territoryId_fkey`')
    expect(error?.message).not.toContain('invocation')
    expect(closed).toBe(1)
  })

  it('an error of close() fails the suite too, beside the rows that stayed', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const closing = new Error('2 test users are still in the database')
    expect((await run('community-visits', undefined, closing)).error?.message).toContain('api.close(): Error: 2 test users are still in the database')
    const { error } = await run('community-visits', (_, id) => {
      if (id === 'territories-1') throw new Error('kept by a foreign key')
    }, closing)
    expect(error?.message).toContain('territories territories-1: Error: kept by a foreign key')
    expect(error?.message).toContain('api.close(): Error: 2 test users are still in the database')
  })

  it('close() of the harness says why its users stayed, after closing the app and the client', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const calls: string[] = []
    const kept = '\nInvalid `deleteMany()` invocation:\n\n\nForeign key constraint violated on the constraint: `notes_authorId_fkey`'
    const client = (fails: boolean) => ({
      user: {
        create: async () => ({ id: 'u1', email: 'u1@example.test' }),
        deleteMany: async () => {
          if (fails) throw new Error(kept)
        },
      },
      $disconnect: async () => void calls.push('disconnect'),
    })
    const start = async (fails: boolean) => {
      const app = {
        useGlobalFilters: () => undefined,
        useGlobalPipes: () => undefined,
        setGlobalPrefix: () => undefined,
        listen: async () => undefined,
        getUrl: async () => 'http://[::1]:3000',
        get: () => ({ client: client(fails) }),
        close: async () => void calls.push('close'),
      }
      const modules: Record<string, unknown> = {
        '@nestjs/core': { NestFactory: { create: async () => app } },
        '@telamonjs/auth': { encodeSessionToken: async () => 'token' },
        dotenv: { config: () => undefined },
        'node:path': { resolve: () => '' },
        'node:crypto': { randomUUID: () => 'x' },
      }
      const js = ts.transpileModule(read('apps/api/test/int-harness.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
      const exports: { startApi?: () => Promise<{ token: (codes: string[]) => Promise<string>; close: () => Promise<void> }> } = {}
      const jest = { setTimeout: () => undefined, spyOn: () => ({ mockResolvedValue: () => undefined }) }
      const nest = { ThrottlerGuard: class {}, PrismaExceptionFilter: class {}, ValidationPipe: class {}, AppModule: class {}, PrismaService: class {} }
      const describeSkip = Object.assign(() => undefined, { skip: () => undefined })
      new Function('require', 'exports', 'describe', 'jest', '__dirname', js)((id: string) => modules[id] ?? nest, exports, describeSkip, jest, '')
      const api = await exports.startApi!()
      await api.token([])
      return api
    }
    await expect((await start(true)).close()).rejects.toThrow(/^1 test user\(s\) still in the database: Foreign key constraint violated on the constraint: `notes_authorId_fkey`$/)
    expect(calls).toEqual(['close', 'disconnect'])
    await expect((await start(false)).close()).resolves.toBeUndefined()
  })
})

describe('generate module — readOnly', () => {
  beforeEach(() => define('community-visits', '  readOnly: true,'))
  const dir = 'apps/api/src/modules/community-visits/generated'

  it('the API has only GET list and GET /:id: no DTOs, no write hooks', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const controller = read(`${dir}/community-visits.controller.ts`)
    expect(controller).toContain('@Get()')
    expect(controller).toContain("@Get(':id')")
    expect(controller).not.toMatch(/@Post|@Patch|@Delete|@Body|@HttpCode|Create|Update/)
    const dto = read(`${dir}/community-visits.dto.ts`)
    expect(dto).toContain('export interface CommunityVisitsListQuery')
    expect(dto).not.toMatch(/class |class-validator/)
    const base = read(`${dir}/community-visits.service.base.ts`)
    expect(base).toContain('async list(query')
    expect(base).toContain('async getById(')
    expect(base).not.toMatch(/async create\(|async update\(|async remove\(|beforeCreate|beforeUpdate|beforeDelete|toData|rethrow|assertParents|UNIQUES|Dto\b/)
    // the list filter still checks the parent is visible
    expect(base).toContain('assertParentVisible')
    expect(read('apps/api/src/modules/community-visits/community-visits.service.ts')).not.toContain('beforeCreate')
  })

  it('the catalog has no write code of its own', async () => {
    // an own permission pair, so the write code would be visible in the catalog
    const path = at('telamonjs/modules/community-visits.ts')
    writeFileSync(path, readFileSync(path, 'utf-8').replace("permissions: { read: 'communities.read', write: 'communities.write' }", "permissions: { read: 'visits.read', write: 'visits.write' }"))
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const rbac = read('packages/shared/src/rbac.ts')
    expect(rbac).toContain("code: 'visits.read'")
    expect(rbac).not.toContain('visits.write')
  })

  it('the web client only reads; the config has no create, edit, delete nor form, only the view dialog', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const client = read('apps/web/src/lib/api/community-visits-client.ts')
    expect(client).toContain("import { apiGet } from './client'")
    expect(client).not.toMatch(/\bcreate:|\bupdate:|\bdelete:|apiPost\(|apiPatch|apiDelete|FormData/)
    const config = read('apps/web/src/app/admin/community-visits/config.tsx')
    expect(config).not.toMatch(/zod|validationSchema|formSections|FormData|create:|mutationFn|getForEdit|urlParam: '(edit|create)'/)
    expect(config).toMatch(/view: \{ icon: getIcon\('Eye'\), tooltip: msg\('telamonjs\.common\.view'\) \},\n\s+edit: false,\n\s+delete: false,/)
    expect(config).toContain('mutations: { getForView: communityVisitsApi.getById },')
    expect(config).toContain("urlParam: 'view',")
    expect(config).toContain("view: 'communities.read',")
    // still a child tab of its parent: its rows only
    expect(config).toMatch(/export const communityVisitsConfigFor = \(\s*communityId: string\s*\)/)
    expect(config).not.toContain('hideParent')
    expect(read('apps/web/src/app/admin/community-visits/config.custom.tsx')).toContain('CrudConfig<CommunityVisit>')
    expect(read('apps/web/src/app/admin/community-visits/_components/CommunityVisitsTab.tsx')).toContain('<ListPage config={config} embedded')
  })

  it('the spec seeds rows through Prisma, reads them, and asserts POST, PATCH and DELETE answer 404', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const visits = spec('community-visits')
    expect(visits).toContain("it('lists and reads a seeded row; create, update and delete are refused (read-only)'")
    expect(visits).toContain('api.prisma.communityVisit.create({ data: { ...body, visitedOn: typeof body.visitedOn')
    expect(visits).toContain("expect((await api.request('POST', `/${MODULE}`, { token: tokens.writer, body })).status).toBe(404)")
    expect(visits).toContain("expect((await api.request('PATCH', `/${MODULE}/${row.id}`, { token: tokens.writer, body: {} })).status).toBe(404)")
    expect(visits).toContain("expect((await api.request('DELETE', `/${MODULE}/${row.id}`, { token: tokens.writer })).status).toBe(404)")
    // no create bodies are POSTed: no validation cases, no update case, no uniques
    expect(visits).not.toMatch(/describe\('validation|it\.each|'update: |PERMISSIONS\.write|write:/)
    expect(visits).toContain("'community-visits': (id) => api.prisma.communityVisit.deleteMany({ where: { id } }),")
    // the parent is still created through the API
    expect(visits).toContain("const communityId = await parent('communities')")
  })

  it('the read of a seeded row leaves the server columns out (the API does not answer them)', async () => {
    define('community-visits', "  server: { fields: [{ name: 'saleItemId', type: 'String' }] },")
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    expect(spec('community-visits')).toContain("expect(read.body).toMatchObject(Object.fromEntries(Object.entries(body).filter(([k]) => !['saleItemId'].includes(k))))")
  })

  it('the parent spec seeds a readOnly child through Prisma', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const communities = spec('communities')
    expect(communities).toContain("const seeds: Record<string, (body: Body) => Promise<Row>> = {\n    'community-visits': (body) =>")
    expect(communities).toContain("it('refuses to delete a row that has community-visits (400)'")
    expect(communities).toContain('if (module in seeds)')
  })
})

describe('generate module — list.status', () => {
  const status = "status: { field: 'kind', groups: { rural: { label: 'Rurais', values: ['settlement', 'quilombo'] } }, default: 'rural', more: ['other'], tones: { rural: 'info' } }"
  beforeEach(() => {
    const path = at('telamonjs/modules/communities.ts')
    writeFileSync(path, readFileSync(path, 'utf-8').replace("filters: ['territory', 'kind'] }", `filters: ['territory', 'kind'], ${status} }`))
  })

  it('the domain file carries the groups; the API expands a group id and counts per value', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    expect(read('packages/shared/src/domain/communities.ts')).toContain("export const COMMUNITY_KIND_GROUPS = {\n  rural: ['settlement', 'quilombo'],\n} as const")
    const base = read('apps/api/src/modules/communities/generated/communities.service.base.ts')
    expect(base).toContain('import { COMMUNITY_KIND, COMMUNITY_KIND_GROUPS }')
    expect(base).toContain('where.kind = { in: values }')
    expect(base).toContain('async kindCounts(query: CommunitiesListQuery)')
    expect(base).toContain("groupBy({ by: ['kind'], where, _count: { _all: true } })")
    // the counts keep the list's other conditions but not the status filter itself
    const counts = base.slice(base.indexOf('async kindCounts'), base.indexOf('/** Hook: conditions of the list only') === -1 ? undefined : base.indexOf('/**\n   * Hook: conditions of the list only'))
    expect(counts).toContain('where.territoryId = query.territoryId')
    expect(counts).toContain('query.search')
    expect(counts).not.toContain('where.kind =')
    const controller = read('apps/api/src/modules/communities/generated/communities.controller.ts')
    // the counts route comes before :id, or ParseUUIDPipe would answer 400
    expect(controller.indexOf("@Get('kind-counts')")).toBeGreaterThan(0)
    expect(controller.indexOf("@Get('kind-counts')")).toBeLessThan(controller.indexOf("@Get(':id')"))
  })

  it('a module without list.status keeps the plain enum filter and no counts route', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const base = read('apps/api/src/modules/territories/generated/territories.service.base.ts')
    expect(base).not.toContain('Counts(')
    expect(read('apps/api/src/modules/territories/generated/territories.controller.ts')).not.toContain('counts')
  })

  it('the web client has the counts call and the page the buttons, panel, header and URL state', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    expect(read('apps/web/src/lib/api/communities-client.ts')).toContain("kindCounts: (filters: Record<string, unknown> = {}): Promise<Record<string, number>>")
    const page = read('apps/web/src/app/admin/communities/page.tsx')
    expect(page).toContain('urlSync')
    expect(page).toContain('showAll: true')
    expect(page).toContain("defaultValue: 'rural'")
    expect(page).toContain('more: true')
    expect(page).toContain('useUrlFilters(FILTERS)')
    expect(page).toContain('<AdminHeader')
    expect(page).not.toContain("displayMode: 'select'")
    expect(read('apps/web/messages/pt-BR.json')).toContain('"statusGroups"')
  })
})

describe('generate module — list.reorder', () => {
  /** Adds a required int `position` to `name` and orders its list by it (`within`, optional). */
  const ordered = (name: string, within?: string, filters?: string) => {
    const path = at(`telamonjs/modules/${name}.ts`)
    const reorder = `reorder: { field: 'position'${within ? `, within: '${within}'` : ''} }`
    let text = readFileSync(path, 'utf-8').replace('  fields: {\n', "  fields: {\n    position: { type: 'int', label: 'Ordem' },\n")
    text = text.includes('  list: {') ? text.replace('  list: {', `  list: { ${reorder},`) : text.replace('  fields: {', `  list: { ${reorder}${filters ? `, filters: ${filters}` : ''} },\n  fields: {`)
    writeFileSync(path, text)
  }

  it('the bodies, the validation cases and the PATCH body leave the position out (the API refuses it)', async () => {
    ordered('territories')
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    for (const name of ['territories', 'communities']) expect(spec(name)).not.toMatch(/\bposition: /)
    expect(spec('territories')).not.toContain("'position: ")
  })

  it('generating only the reordered module also refreshes the bodies other specs build of it', async () => {
    // an int position first without reorder (the bodies send it), then reorder added and only
    // that module regenerated: the specs that build its rows must stop sending the position
    const path = at('telamonjs/modules/territories.ts')
    const plain = readFileSync(path, 'utf-8')
    writeFileSync(path, plain.replace('  fields: {\n', "  fields: {\n    position: { type: 'int', label: 'Ordem' },\n"))
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    expect(spec('communities')).toMatch(/\bposition: /)
    writeFileSync(path, plain)
    ordered('territories')
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    expect(spec('communities')).not.toMatch(/\bposition: /)
  })

  it('within a generated parent: each case builds a whole group under a new parent', async () => {
    ordered('communities', 'territory')
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const s = spec('communities')
    expect(s).toContain(`  describe('reorder', () => {
    const reorder = (ids: unknown, token = tokens.writer) => api.request('PATCH', \`/\${MODULE}/reorder\`, { token, body: { ids } })`)
    expect(s).toContain("const into = { territoryId: await parent('territories') }")
    expect(s).toContain('const query = `territoryId=${into.territoryId}&`')
    expect(s).toContain('`/${MODULE}?${query}sortBy=position&sortOrder=asc&pageSize=100&page=${page}`')
    for (const name of [
      'saves a new order: the list comes back in it',
      'a new row lands last',
      'refuses an id the caller cannot see (400)',
      'a subset takes the places it held; the rows it leaves out keep theirs',
      'refuses the rows of two territories (400)',
      'validates the body: a non-empty list of distinct uuids (400)',
      'with only communities.read: 403',
    ]) {
      expect(s).toContain(`    it('${name}', async () => {`)
    }
    // the group may hold more rows than the three the case made (no within: every row of the suite)
    expect(s).toContain('expect(await order(query)).toEqual([ids[2], ids[1], ids[0], ...ids.slice(3)])')
  })

  it('without within the group is every row; within a hand-written parent, two parents are a todo', async () => {
    ordered('territories')
    ordered('community-visits', 'visitedBy')
    const path = at('telamonjs/modules/community-visits.ts')
    writeFileSync(path, readFileSync(path, 'utf-8').replace("filters: ['community']", "filters: ['community', 'visitedBy']"))
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const territories = spec('territories')
    expect(territories).toContain('const into = {}')
    expect(territories).toContain("const query = ''")
    expect(territories).not.toContain('refuses the rows of two')
    const visits = spec('community-visits')
    expect(visits).toContain('const into = { visitedById: (await create(MODULE, await bodies[MODULE]())).visitedById }')
    expect(visits).toContain("it.todo('refuses the rows of two users (400): needs two User rows, test it in ../community-visits.spec.ts')")
    // its own read and write codes: a reader gets 403
    expect(visits).toContain("it('with only communities.read: 403'")
  })
})

describe('generate module — the inverse-side warning', () => {
  const schema = 'packages/shared/prisma/schema.prisma'
  /** Moves the hand-written User model out of schema.prisma into `rel`. */
  const moveUser = (rel: string, keepLine = true) => {
    const text = read(schema)
    const user = text.match(/^model User \{[\s\S]*?^\}\n/m)?.[0] ?? ''
    writeFileSync(at(schema), text.replace(user, ''))
    mkdirSync(join(at(rel), '..'), { recursive: true })
    writeFileSync(at(rel), keepLine ? user : user.replace('  communityVisits CommunityVisit[]\n', ''))
  }

  it('is not printed when a sharedLines entry inserts the line, or the line is already in a schema file', async () => {
    moveUser('packages/shared/prisma/auth/user.prisma', false)
    config(`{
  presets: [
    definePreset({
      name: 'auth',
      sharedLines: (mod, lines) =>
        mod.name === 'community-visits'
          ? [...lines, { id: 'user-inverse', path: 'packages/shared/prisma/auth/user.prisma', start: /^model User \\{/, end: /^\\}/, item: /^\\s*(\\w+)\\s+\\w/, line: 'communityVisits CommunityVisit[]' }]
          : lines,
    }),
  ],
}`)
    const run = await generateModule([], { cwd: root })
    expect([run.exitCode, run.warnings]).toEqual([0, []])
    expect(read('packages/shared/prisma/auth/user.prisma')).toMatch(/\n {2}communityVisits CommunityVisit\[\]\n/)
    // later runs, and a line written by hand (aligned by prisma format) in a nested schema file
    expect((await generateModule([], { cwd: root })).warnings).toEqual([])
    rmSync(at('telamonjs.config.ts'))
    writeFileSync(at('packages/shared/prisma/auth/user.prisma'), read('packages/shared/prisma/auth/user.prisma').replace('communityVisits CommunityVisit[]', 'communityVisits   CommunityVisit[]'))
    expect((await generateModule([], { cwd: root })).warnings).toEqual([])
  })

  it('is printed when the line is really missing', async () => {
    moveUser('packages/shared/prisma/auth/user.prisma', false)
    expect((await generateModule([], { cwd: root, dryRun: true })).warnings).toEqual([
      'model User was not found: add communityVisits CommunityVisit[] to it (the other side of CommunityVisit.visitedBy)',
    ])
  })
})
