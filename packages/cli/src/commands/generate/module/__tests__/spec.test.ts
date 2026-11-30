/**
 * Definition and preset options of the generated integration spec and of an
 * insert-only module: `spec.body` / `spec.change`, `insertOnly`,
 * `specParentWhere`, sample values that vary per call, `own` of the spec, and
 * the inverse-side warning printed only when the line is really missing.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
    expect(config).toContain('      view: false,\n      edit: false,\n      delete: false,\n')
    expect(config).not.toMatch(/mutationFn: async \(\{ id/)
    expect(config).not.toMatch(/getForEdit|urlParam: 'edit'|confirmDeleteDescription|edit: 'communities\.write'/)
  })

  it('the spec asserts PATCH and DELETE are refused and the row survives; cleanup goes through Prisma', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const visits = spec('community-visits')
    expect(visits).toContain("it('creates and reads a row; update and delete are refused (insert-only)'")
    expect(visits).toContain("expect((await api.request('PATCH', `/${MODULE}/${row.id}`, { token: tokens.writer, body: change })).status).toBe(404)")
    expect(visits).toContain("expect((await api.request('DELETE', `/${MODULE}/${row.id}`, { token: tokens.writer })).status).toBe(404)")
    expect(visits).toMatch(/const after = await api\.request\('GET', `\/\$\{MODULE\}\/\$\{row\.id\}`, \{ token: tokens\.reader \}\)\n {4}expect\(after\.status\)\.toBe\(200\)\n {4}expect\(after\.body\)\.toMatchObject\(body\)/)
    expect(visits).not.toContain("'update: communityId set to null'")
    expect(visits).not.toMatch(/tokens\.reader[^\n]*\n[^\n]*'PATCH'/)
    // the rows of insert-only modules are removed through Prisma after the suite
    expect(visits).toContain("    'community-visits': (id) => api.prisma.communityVisit.deleteMany({ where: { id } }),\n")
    expect(visits).toContain("    'territories': (id) => api.prisma.territory.deleteMany({ where: { id } }),\n")
    // an insert-only parent cannot be deleted at all: no "refuses to delete" case
    expect(spec('territories')).not.toContain('refuses to delete')
    expect(spec('communities')).toContain("it('refuses to delete a row that has community-visits (400)'")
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
