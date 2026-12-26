import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { patternSample } from '../api/spec.js'
import { generateModule } from '../command.js'
import { makeMonorepo } from '../__fixtures__/monorepo/make.js'

// Outside the repository: no Prettier up the tree, so the output is the raw render (deterministic goldens).
let root: string
const at = (rel: string) => join(root, rel)
const read = (rel: string) => readFileSync(at(rel), 'utf-8')
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((e) => (statSync(join(dir, e)).isDirectory() ? walk(join(dir, e)) : [join(dir, e)]))

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-api-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('generate module — monorepo API', () => {
  it('writes the golden files for the fixture (schema folder)', async () => {
    makeMonorepo(root, { schemaFolder: true })
    const result = await generateModule([], { cwd: root })
    expect(result.exitCode).toBe(0)
    expect(result.refused).toEqual([])
    expect(result.created).toMatchSnapshot('created')
    expect(result.modified).toEqual([
      'apps/api/src/app.module.ts',
      'apps/web/messages/en.json',
      'apps/web/messages/es.json',
      'apps/web/messages/pt-BR.json',
      'apps/web/src/config/menu.ts',
      'packages/shared/src/rbac.ts',
    ])
    expect(result.warnings).toEqual([])

    const files = [...walk(at('apps/api/src/modules')), ...walk(at('packages/shared/prisma/schema')), ...walk(at('packages/shared/src/domain'))]
      .map((p) => relative(root, p))
      .filter((p) => !p.endsWith('/schema.prisma'))
    files.push('apps/api/src/app.module.ts', 'apps/api/test/int-harness.ts', 'packages/shared/src/rbac.ts')
    for (const file of files.sort()) {
      await expect(read(file)).toMatchFileSnapshot(`../__fixtures__/monorepo/golden/${file}`)
    }
    // the domain files reach the browser: not one import (the template's src/domain.test.ts guards it in the app)
    const domain = files.filter((f) => f.startsWith('packages/shared/src/domain/'))
    expect(domain).toHaveLength(3)
    for (const file of domain) expect(read(file)).not.toMatch(/^\s*import\b|^\s*export\s[^\n]*\sfrom\s|\brequire\(|\bimport\(/m)
  })

  it("inserts the shared package's ./domain/* export when missing, and warns without an exports map", async () => {
    makeMonorepo(root)
    const pkg = 'packages/shared/package.json'
    const template = read(pkg)
    writeFileSync(at(pkg), template.replace(/,\n\s*"\.\/domain\/\*": "[^"]+"/, ''))
    expect(read(pkg)).not.toContain('./domain/*')
    const run = await generateModule([], { cwd: root })
    expect([run.exitCode, run.warnings]).toEqual([0, []])
    expect(run.modified).toContain(pkg)
    expect(read(pkg)).toBe(template)

    writeFileSync(at(pkg), '{ "name": "@acme/shared" }\n')
    expect((await generateModule([], { cwd: root, dryRun: true })).warnings).toEqual([
      'packages/shared/package.json: add "./domain/*": "./dist/domain/*.js" to "exports" so the apps can import the domain files',
    ])
    writeFileSync(at(pkg), '{}\n')
    await expect(generateModule([], { cwd: root })).rejects.toThrow(/packages\/shared\/package.json needs a "name"/)
  })

  it('writes the model as a marked block in a single schema.prisma', async () => {
    makeMonorepo(root)
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    const schema = read('packages/shared/prisma/schema.prisma')
    await expect(schema.slice(schema.indexOf('// telamonjs:module:territories'))).toMatchFileSnapshot('../__fixtures__/monorepo/golden/schema-block.prisma')
  })

  it('is idempotent, and --check is green after generating', async () => {
    makeMonorepo(root)
    await generateModule([], { cwd: root })
    const again = await generateModule([], { cwd: root })
    expect([again.created, again.modified]).toEqual([[], []])
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(0)
  })

  it('permissions set after a first run reach the catalog, the parent tabs and the menu', async () => {
    makeMonorepo(root)
    const child = 'telamonjs/modules/community-visits.ts'
    const overridden = read(child)
    // first run with the default codes
    writeFileSync(at(child), overridden.replace(/^ {2}permissions: .*\n/m, ''))
    await generateModule([], { cwd: root })
    expect(read('packages/shared/src/rbac.ts')).toContain("code: 'community-visits.read'")

    // the child reuses the parent's codes; territories overrides only read
    writeFileSync(at(child), overridden)
    const territories = 'telamonjs/modules/territories.ts'
    writeFileSync(at(territories), read(territories).replace("  menu: {", "  permissions: { read: 'geo.read' },\n  menu: {"))
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(1)
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)

    const codes = [...read('packages/shared/src/rbac.ts').matchAll(/\{ code: '([^']+)'/g)].map((m) => m[1])
    expect(codes).not.toContain('community-visits.read')
    expect(codes).not.toContain('community-visits.write')
    expect(codes).not.toContain('territories.read')
    expect(codes.filter((c) => c === 'communities.read')).toHaveLength(1)
    expect(codes).toContain('geo.read')
    expect(codes).toContain('territories.write')
    expect(read('apps/web/src/app/admin/communities/[id]/tabs.ts')).toMatch(/id: 'community-visits',.*permission: 'communities\.read'/)
    expect(read('apps/web/src/config/menu.ts')).toMatch(/href: '\/admin\/territories'.*permission: 'geo\.read'/)
    expect(read('apps/api/src/modules/territories/generated/territories.controller.ts')).toContain("@Permissions('geo.read')")
    expect(read('apps/api/src/modules/territories/generated/territories.controller.ts')).toContain("@Permissions('territories.write')")
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(0)
  })

  it('a read-only module with its own read code keeps no code of its name in the catalog', async () => {
    makeMonorepo(root)
    await generateModule([], { cwd: root })
    const territories = 'telamonjs/modules/territories.ts'
    writeFileSync(at(territories), read(territories).replace("  menu: {", "  readOnly: true,\n  permissions: { read: 'geo.read' },\n  menu: {"))
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const codes = [...read('packages/shared/src/rbac.ts').matchAll(/\{ code: '([^']+)'/g)].map((m) => m[1])
    expect(codes.filter((c) => c.startsWith('territories.'))).toEqual([])
    expect(codes).toContain('geo.read')
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(0)
  })

  it('permissions.extra keeps hand-used codes in the catalog, even one named like a default (read-only module)', async () => {
    makeMonorepo(root)
    const territories = 'telamonjs/modules/territories.ts'
    writeFileSync(
      at(territories),
      read(territories).replace(
        "  menu: {",
        "  readOnly: true,\n  permissions: { read: 'geo.read', extra: [{ code: 'territories.write', description: 'Open and close territories' }] },\n  menu: {"
      )
    )
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const rbac = () => read('packages/shared/src/rbac.ts')
    expect(rbac()).toContain("code: 'geo.read'")
    expect(rbac()).toMatch(/code: 'territories\.write', category: '[^']+', description: 'Open and close territories'/)
    // a second run must not drop it as a stale default
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    expect(rbac()).toContain("code: 'territories.write'")
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(0)
  })

  it('--check is red after a generated file is edited, and a run refuses it without --force', async () => {
    makeMonorepo(root)
    await generateModule([], { cwd: root })
    const dto = 'apps/api/src/modules/territories/generated/territories.dto.ts'
    writeFileSync(at(dto), read(dto).replace('@IsBoolean()', '@IsBoolean() // tweak'))

    const check = await generateModule([], { cwd: root, check: true })
    expect(check.exitCode).toBe(1)
    expect(check.refused).toEqual([{ path: dto, reason: 'edited' }])

    const run = await generateModule([], { cwd: root })
    expect(run.exitCode).toBe(1)
    expect(read(dto)).toContain('// tweak')
    expect((await generateModule([], { cwd: root, force: true })).exitCode).toBe(0)
    expect(read(dto)).not.toContain('// tweak')
  })

  it('a hand-edited schema block is refused too', async () => {
    makeMonorepo(root)
    await generateModule([], { cwd: root })
    const path = 'packages/shared/prisma/schema.prisma'
    writeFileSync(at(path), read(path).replace('  @@unique([territoryId, name])', '  @@unique([territoryId, name, kind])'))
    expect((await generateModule([], { cwd: root, check: true })).refused).toEqual([{ path, reason: 'edited' }])
  })

  it('keeps hand lines inside the inverse region, and they are not an edit', async () => {
    makeMonorepo(root, { schemaFolder: true })
    await generateModule([], { cwd: root })
    const path = 'packages/shared/prisma/schema/territories.prisma'
    const hand = '  surveys Survey[]\n'
    writeFileSync(at(path), read(path).replace(/(\/\/ telamonjs:inverse(?!:end)[^\n]*\n)/, `$1${hand}`))

    const check = await generateModule([], { cwd: root, check: true })
    expect([check.exitCode, check.refused]).toEqual([0, []])
    // a definition change regenerates the model and carries the hand line over
    const def = 'telamonjs/modules/territories.ts'
    writeFileSync(at(def), read(def).replace("label: 'Ativo'", "label: 'Ativo', optional: true"))
    const run = await generateModule([], { cwd: root })
    expect(run.modified).toContain(path)
    expect(read(path)).toMatch(/active +Boolean\? +@default\(true\)/)
    expect(read(path)).toContain(hand)
  })

  it('writes the inverse marker in ASCII, and keeps the older dash form or a hand-edited one as it is', async () => {
    makeMonorepo(root, { schemaFolder: true })
    await generateModule([], { cwd: root })
    const path = 'packages/shared/prisma/schema/territories.prisma'
    const current = read(path)
    const marker = '// telamonjs:inverse: one line per relation of a hand-written child model, kept on regeneration'
    expect(current).toContain(marker)
    // the form earlier versions wrote (same sha), and one an app rewrote by hand
    const legacy = current.replace(marker, '// telamonjs:inverse — one line per relation of a hand-written child model, kept on regeneration')
    const hand = current.replace(marker, '// telamonjs:inverse - relations of hand-written child models')
    for (const text of [legacy, hand]) {
      writeFileSync(at(path), text)
      const check = await generateModule([], { cwd: root, check: true })
      expect([check.exitCode, check.refused]).toEqual([0, []])
      const run = await generateModule([], { cwd: root })
      expect([run.exitCode, run.modified]).toEqual([0, []])
      expect(read(path)).toBe(text)
    }
  })

  it('writes no en or em dash into the app', async () => {
    makeMonorepo(root, { schemaFolder: true })
    // refs, parents, a read-only child and list.status
    cpSync(join(dirname(fileURLToPath(import.meta.url)), '../web/__fixtures__/app/telamonjs/modules'), at('telamonjs/modules'), { recursive: true })
    const before = new Map(walk(root).map((p) => [p, readFileSync(p, 'utf-8')]))
    const run = await generateModule([], { cwd: root })
    expect(run.exitCode).toBe(0)
    const dashed = [...run.created, ...run.modified].flatMap((rel) => {
      const old = new Set((before.get(at(rel)) ?? '').split('\n'))
      return read(rel)
        .split('\n')
        .filter((l) => !old.has(l) && /[–—]/.test(l))
        .map((l) => `${rel}: ${l.trim()}`)
    })
    expect(dashed).toEqual([])
  })

  it('never rewrites the owned files', async () => {
    makeMonorepo(root)
    await generateModule([], { cwd: root })
    const owned = 'apps/api/src/modules/communities/communities.service.ts'
    const harness = 'apps/api/test/int-harness.ts'
    writeFileSync(at(owned), `${read(owned)}// business rules\n`)
    writeFileSync(at(harness), `${read(harness)}// the app's harness\n`)
    const run = await generateModule([], { cwd: root })
    expect(run.kept).toContain(owned)
    expect(read(owned)).toContain('// business rules')
    // the harness is the app's after the first run, and listed once
    expect(run.kept.filter((p) => p === harness)).toHaveLength(1)
    expect(read(harness)).toContain("// the app's harness")
  })

  it('the harness loads .env into Jest, builds the Prisma client after it, and disconnects it on close', async () => {
    makeMonorepo(root)
    await generateModule(['territories'], { cwd: root })
    const harness = read('apps/api/test/int-harness.ts')
    // process.loadEnvFile writes the real environment, not the process.env Jest gives each test file
    expect(harness).not.toContain('loadEnvFile(')
    expect(harness).toContain("import { config } from 'dotenv'\n")
    expect(harness).toMatch(/\nconfig\(\{ path: resolve\(__dirname, '\.\.\/\.\.\/\.\.\/\.env'\), quiet: true \}\)\n/)
    // .env.example leaves the secret empty: an unset one and an empty one both take the test's
    expect(harness).toContain("process.env.NEXTAUTH_SECRET ||= 'integration-test-secret'\n")
    // a value import at the top would build the client before the env is loaded (imports run first)
    expect(harness).toContain("import type { PrismaService } from '../src/common/prisma/prisma.service'\n")
    expect(harness).toContain("const { PrismaService } = await import('../src/common/prisma/prisma.service')\n")
    expect(harness).toMatch(/await app\.close\(\)\n(\s+\/\/.*\n)?\s+await prisma\.\$disconnect\(\)\n/)
  })

  it('refuses a hand-written model of the same name', async () => {
    makeMonorepo(root)
    const schema = 'packages/shared/prisma/schema.prisma'
    writeFileSync(at(schema), read(schema) + '\nmodel Territory {\n  id String @id\n}\n')
    const run = await generateModule([], { cwd: root, dryRun: true })
    expect(run.refused).toEqual([{ path: schema, reason: 'foreign' }])
  })

  it('inserts the inverse side of a ref into its hand-written parent, once; warns when the model is missing', async () => {
    makeMonorepo(root)
    const schema = 'packages/shared/prisma/schema.prisma'
    const before = read(schema)
    writeFileSync(at(schema), before.replace('  communityVisits CommunityVisit[]\n', ''))
    const run = await generateModule([], { cwd: root })
    expect([run.exitCode, run.warnings]).toEqual([0, []])
    const user = read(schema).match(/^model User \{[\s\S]*?^\}/m)?.[0] ?? ''
    expect(user).toContain('\n  communityVisits CommunityVisit[]\n')
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(0)

    writeFileSync(at(schema), read(schema).replace(/^model User \{[\s\S]*?^\}\n/m, ''))
    const missing = await generateModule([], { cwd: root, dryRun: true })
    expect(missing.warnings).toEqual(['model User was not found: add communityVisits CommunityVisit[] to it (the other side of CommunityVisit.visitedBy)'])
  })

  it('names unknown modules, and refuses the single-app layout', async () => {
    makeMonorepo(root)
    await expect(generateModule(['nope'], { cwd: root })).rejects.toThrow(/Unknown module nope/)
    rmSync(at('apps'), { recursive: true })
    await expect(generateModule([], { cwd: root })).rejects.toThrow(/monorepo layout/)
  })
})

describe('generate module — definition options (server columns, indexes, partial uniques, self refs, several parents, a ref display)', () => {
  const OPTIONS = join(dirname(fileURLToPath(import.meta.url)), '../__fixtures__/options')
  const model = (name: string) => read(`packages/shared/prisma/schema/${name}.prisma`)
  const base = (name: string) => read(`apps/api/src/modules/${name}/generated/${name}.service.base.ts`)
  const spec = (name: string) => read(`apps/api/src/modules/${name}/generated/${name}.int.spec.ts`)

  beforeEach(() => {
    makeMonorepo(root, { schemaFolder: true })
    cpSync(OPTIONS, at('telamonjs/modules'), { recursive: true })
  })

  it('server columns: in the model, omitted from every query, out of the DTOs and the domain type', async () => {
    const run = await generateModule([], { cwd: root })
    expect(run.exitCode).toBe(0)
    expect(model('tasks')).toMatch(/\n {2}codeHash +String\?\n/)
    const service = base('tasks')
    expect(service).toContain('export const taskOmit = {\n  codeHash: true,\n} satisfies Prisma.TaskOmit\n')
    expect(service).toContain('export type TaskRow = Prisma.TaskGetPayload<{ include: typeof taskInclude; omit: typeof taskOmit }>')
    // findMany, findUnique, create and update all omit it
    expect(service.match(/omit: taskOmit/g)).toHaveLength(4)
    expect(read('apps/api/src/modules/tasks/generated/tasks.dto.ts')).not.toContain('codeHash')
    expect(read('packages/shared/src/domain/tasks.ts')).not.toContain('codeHash')
    // a module without server columns is unchanged
    expect(base('projects')).not.toContain('omit')
  })

  it('index and partial uniques: block attributes, the 409 mapping, and the preview feature they need', async () => {
    const run = await generateModule([], { cwd: root })
    expect(model('tasks')).toContain(
      [
        '  @@unique([codeHash], where: { status: "active" })',
        '  @@unique([categoryId, title], where: { status: "active" })',
        // a partial unique covers only some rows: the ref keeps its own index
        '  @@index([categoryId])',
        '  @@index([status, createdAt])',
        '  @@index([codeHash, status])',
      ].join('\n')
    )
    expect(base('tasks')).toContain("{ columns: ['codeHash'], index: 'tasks_codeHash_key', message: 'An active task already has this code' },")
    expect(run.warnings).toEqual([
      'packages/shared/prisma/schema/schema.prisma: add "partialIndexes" to previewFeatures of the generator block: unique.where of tasks needs it (prisma validate refuses where: without it)',
    ])
    const schema = 'packages/shared/prisma/schema/schema.prisma'
    writeFileSync(at(schema), read(schema).replace('generator client {\n', 'generator client {\n  previewFeatures = ["partialIndexes"]\n'))
    expect((await generateModule([], { cwd: root, check: true })).warnings).toEqual([])
    // the spec meets the where on both rows; a unique on a server column is the owned service's to test
    const tasks = spec('tasks')
    expect(tasks).toContain("it.todo('answers 409 with the message of unique [codeHash] (a server column: test it in ../tasks.spec.ts)')")
    expect(tasks).toContain("const first = await create(MODULE, { ...(await bodies[MODULE]()), status: 'active' })")
    expect(tasks).toContain("body: { ...(await bodies[MODULE]()), status: 'active', categoryId: first.categoryId, title: first.title },")
  })

  it('a self ref: a named, optional relation with its other side on the same model; the spec never recurses', async () => {
    expect((await generateModule(['categories'], { cwd: root })).exitCode).toBe(0)
    const categories = model('categories')
    expect(categories).toMatch(/\n {2}parent +Category\? +@relation\("CategoryParent", fields: \[parentId\], references: \[id\], onDelete: Restrict\)\n/)
    expect(categories).toMatch(/\n {2}categoriesParent Category\[\] @relation\("CategoryParent"\)\n/)
    const categoriesSpec = spec('categories')
    // the body leaves the self ref out (bodies would call themselves forever)
    expect(categoriesSpec).toContain("    'categories': async () => ({\n      name: `name-${uniq()}`,\n    }),")
    // the filter test points a new child at a row of the list
    expect(categoriesSpec).toContain('const child = await create(MODULE, { ...(await bodies[MODULE]()), parentId: rows[0].id })')
    // a row cannot be its own parent
    expect(base('categories')).toContain("if (dto.parentId === id) throw new BadRequestException('parentId: a row cannot be its own parent')")
  })

  it('list.reorder: PATCH /reorder before PATCH /:id, the position out of the DTOs and on the wire, sorted by it', async () => {
    expect((await generateModule(['milestones'], { cwd: root })).exitCode).toBe(0)
    const controller = read('apps/api/src/modules/milestones/generated/milestones.controller.ts')
    expect(controller).toContain(`  @Permissions('milestones.write')
  @Patch('reorder')
  @HttpCode(204)
  async reorder(@Body() dto: ReorderMilestonesDto): Promise<void> {
    await this.service.reorder(dto)
  }`)
    expect(controller.indexOf("@Patch('reorder')")).toBeLessThan(controller.indexOf("@Patch(':id')"))
    const dto = read('apps/api/src/modules/milestones/generated/milestones.dto.ts')
    expect(dto).not.toContain('position')
    expect(dto).toContain(`export class ReorderMilestonesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  ids!: string[]
}`)
    expect(read('packages/shared/src/domain/milestones.ts')).toContain('  position: number\n')
    expect(model('milestones')).toMatch(/\n {2}position +Int\n/)
    const service = base('milestones')
    expect(service).toContain("const sortBy = query.sortBy && SORTABLE.has(query.sortBy) ? query.sortBy : 'position'")
    expect(service).toContain('      position: await this.nextPosition(dto.projectId),\n')
    // the order of a project the caller cannot see is refused, as a parent a create points at
    expect(service).toContain("if (!(await this.findParent('project', projectId))) throw new BadRequestException('projectId: unknown Project')")
  })

  it('several parents: the join module is listed through each one; a ref display reads through the parent', async () => {
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const join = spec('project-tasks')
    expect(join).toContain('lists only the rows of one project (its tab in projects)')
    expect(join).toContain('lists only the rows of one task (its tab in tasks)')
    // the join module's own rows name the task; a ref to it selects the task's title through it
    expect(base('project-tasks')).toContain('  task: { select: { id: true, title: true } },')
    expect(base('task-reviews')).toContain('  projectTask: { select: { id: true, task: { select: { title: true } } } },')
    expect(read('packages/shared/src/domain/task-reviews.ts')).toContain('  projectTask: { task: { title: string } }')
  })
})

describe('patternSample — values for the integration spec', () => {
  const sample = (pattern: string) => {
    const expr = patternSample(pattern)
    if (!expr) return undefined
    const pick = (chars: string, n: number) => chars.slice(0, 1).repeat(n)
    return new Function('pick', `return ${expr}`)(pick) as string
  }

  it('builds a matching value from classes, escapes, literals and quantifiers', () => {
    for (const pattern of ['^[A-Z]{2,4}$', '^\\d{11}$', '^[a-z0-9_-]+$', '^AB-\\d{3}$', '^\\w{3,}\\.x?$', 'x[0-9]*']) {
      expect(new RegExp(pattern).test(sample(pattern) ?? ''), pattern).toBe(true)
    }
    expect(patternSample('^[A-Z]{2,4}$')).toBe("pick('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 4)")
  })

  it('gives up on groups, alternation, dot, negated classes and letter escapes', () => {
    for (const pattern of ['^(ab)+$', 'a|b', '^.+$', '^[^x]$', '^\\s$', '']) expect(patternSample(pattern), pattern).toBeUndefined()
  })
})
