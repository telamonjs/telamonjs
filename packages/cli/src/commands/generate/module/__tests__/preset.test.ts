/**
 * The preset engine (design §4.2–4.3): a tenant-style test preset
 * (`__fixtures__/preset/tenant.ts`) over the monorepo fixture — golden output,
 * idempotency, `--check`, `afterGenerate`, and that the result still passes
 * `prisma validate` and type-checks (API and web) — plus one test per rule:
 * unknown slot, `meta` validation, template replacement, field kinds and the
 * order of several presets.
 */
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { generateModule } from '../command.js'
import { makeMonorepo } from '../__fixtures__/monorepo/make.js'
import { typeCheckWeb } from '../__fixtures__/web-compile.js'

const here = dirname(fileURLToPath(import.meta.url))
const TENANT = join(here, '../__fixtures__/preset/tenant.ts')
const cliRoot = join(here, '../../../../..')

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((e) => (statSync(join(dir, e)).isDirectory() ? walk(join(dir, e)) : [join(dir, e)]))

/** The fixture monorepo with `telamonjs.config.ts` = `config` (a module body), every definition given `meta`. */
function makeApp(root: string, config: string, { meta = "{ scope: 'tenant' }", schemaFolder = false } = {}): void {
  makeMonorepo(root, { schemaFolder })
  const dir = join(root, 'telamonjs/modules')
  for (const file of readdirSync(dir)) {
    const text = readFileSync(join(dir, file), 'utf-8')
    writeFileSync(join(dir, file), meta ? text.replace('defineModule({\n', `defineModule({\n  meta: ${meta},\n`) : text)
  }
  mkdirSync(join(root, 'packages/shared/src/permissions'), { recursive: true })
  writeFileSync(join(root, 'packages/shared/src/permissions/index.ts'), '// one export per module, inserted by telamonjs generate module\n')
  writeFileSync(join(root, 'telamonjs.config.ts'), config)
  // the hand-written model the tenant preset relates every model to
  const schema = join(root, schemaFolder ? 'packages/shared/prisma/schema/schema.prisma' : 'packages/shared/prisma/schema.prisma')
  writeFileSync(schema, `${readFileSync(schema, 'utf-8')}\nmodel Tenant {\n  id String @id\n}\n`)
}

const tenantConfig = `import { defineConfig } from '@telamonjs/cli/module'
import { tenantPreset } from ${JSON.stringify(TENANT)}

export default defineConfig({ presets: [tenantPreset] })
`

describe('generate module — presets', () => {
  let root: string
  const read = (rel: string) => readFileSync(join(root, rel), 'utf-8')
  // Outside the repository: no Prettier up the tree, so the goldens are the raw render.
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-preset-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('the tenant test preset: golden output, afterGenerate once, idempotent, --check green', async () => {
    makeApp(root, tenantConfig, { schemaFolder: true })
    const result = await generateModule([], { cwd: root })
    expect([result.exitCode, result.refused, result.warnings]).toEqual([0, [], []])
    expect(result.created).toEqual(
      expect.arrayContaining([
        'packages/shared/src/permissions/communities.ts',
        'packages/shared/src/permissions/community-visits.ts',
        'packages/shared/src/permissions/territories.ts',
      ])
    )
    // the preset replaced the catalog lines: rbac.ts is left alone
    expect(result.modified).toContain('packages/shared/src/permissions/index.ts')
    expect(result.modified).not.toContain('packages/shared/src/rbac.ts')
    expect(read('after-generate.log')).toBe('ran\n')
    expect(read('packages/shared/prisma/schema/schema.prisma')).toMatch(
      /\nmodel Tenant \{\n {2}communities Community\[\]\n {2}communityVisits CommunityVisit\[\]\n {2}id String @id\n {2}territories Territory\[\]\n\}\n/
    )

    const files = [
      ...walk(join(root, 'packages/shared/prisma/schema')).filter((p) => !p.endsWith('/schema.prisma')),
      ...walk(join(root, 'packages/shared/src/permissions')),
      join(root, 'apps/api/src/modules/communities/generated/communities.service.base.ts'),
      join(root, 'apps/api/src/modules/communities/generated/communities.controller.ts'),
      join(root, 'apps/api/src/modules/communities/generated/communities.int.spec.ts'),
    ].map((p) => relative(root, p))
    for (const file of files.sort()) {
      await expect(read(file)).toMatchFileSnapshot(`../__fixtures__/preset/golden/${file}`)
    }

    const again = await generateModule([], { cwd: root })
    expect([again.created, again.modified]).toEqual([[], []])
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(0)
    // nothing written (rerun, --check): afterGenerate does not run again
    expect(read('after-generate.log')).toBe('ran\n')
  })

  it('afterGenerate does not run on --dry-run nor on a refused run', async () => {
    makeApp(root, tenantConfig)
    await generateModule([], { cwd: root, dryRun: true })
    expect(existsSync(join(root, 'after-generate.log'))).toBe(false)
    mkdirSync(join(root, 'apps/api/src/modules/territories/generated'), { recursive: true })
    writeFileSync(join(root, 'apps/api/src/modules/territories/generated/territories.dto.ts'), '// hand-written\n')
    expect((await generateModule([], { cwd: root })).exitCode).toBe(1)
    expect(existsSync(join(root, 'after-generate.log'))).toBe(false)
  })

  it('refuses a definition whose meta the preset rejects, naming the file and the preset', async () => {
    makeApp(root, tenantConfig, { meta: '' })
    await expect(generateModule([], { cwd: root })).rejects.toThrow(
      "telamonjs/modules/communities.ts: meta: scope is required: 'tenant' or 'global' (preset test-tenant)"
    )
  })

  it('refuses an unknown slot, template id or preset key', async () => {
    const config = (preset: string) => `import { defineConfig, definePreset } from '@telamonjs/cli/module'
export default defineConfig({ presets: [definePreset(${preset})] })
`
    makeApp(root, config("{ name: 'a', fragments: { 'service.nope': 'x' } }"))
    await expect(generateModule([], { cwd: root })).rejects.toThrow(/telamonjs\.config\.ts: presets\[0\]\.fragments: unknown slot "service\.nope" \(expected one of: service\.imports, /)
    writeFileSync(join(root, 'telamonjs.config.ts'), config("{ name: 'a', templates: { 'api.nope': () => '' } }"))
    await expect(generateModule([], { cwd: root })).rejects.toThrow(/presets\[0\]\.templates: unknown template "api\.nope" \(expected one of: prisma\.model, /)
    writeFileSync(join(root, 'telamonjs.config.ts'), config("{ name: 'a', fragment: {} }"))
    await expect(generateModule([], { cwd: root })).rejects.toThrow(/presets\[0\]: unknown key "fragment"/)
  })

  it('composes presets in order: lists concatenate, later replacements win, templates wrap', async () => {
    makeApp(
      root,
      `import { defineConfig, definePreset } from '@telamonjs/cli/module'
const first = definePreset({
  name: 'first',
  fragments: { 'service.hooks': '// first hook', 'client.fields': 'tenantId: string' },
  model: { attributes: () => ['@@index([createdAt])'], relation: () => '@relation(fields: [x], references: [id])' },
  templates: { 'api.controller': (mod, render) => render() + '// first\\n' },
})
const second = definePreset({
  name: 'second',
  fragments: { 'service.hooks': (mod) => '// second hook of ' + mod.name },
  model: { attributes: () => ['@@index([updatedAt])'], relation: (field) => field.ref.generated ? undefined : '@relation(fields: [y], references: [id])' },
  templates: { 'domain': (mod, render) => render() + '// second\\n', 'api.controller': (mod, render) => render() + '// second\\n', 'web.page': () => 'export default function Page() { return null }\\n' },
})
export default defineConfig({ presets: [first, second] })
`,
      { meta: '' }
    )
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const service = read('apps/api/src/modules/territories/generated/territories.service.base.ts')
    expect(service.indexOf('  // first hook\n')).toBeGreaterThan(0)
    expect(service.indexOf('  // second hook of territories\n')).toBeGreaterThan(service.indexOf('// first hook'))
    expect(read('apps/api/src/modules/territories/generated/territories.controller.ts')).toMatch(/\}\n\/\/ first\n\/\/ second\n$/)
    expect(read('packages/shared/src/domain/territories.ts')).toMatch(/\n\/\/ second\n$/)
    // a client field extends the domain file's wire type
    expect(read('apps/web/src/lib/api/territories-client.ts')).toContain(
      "import type { Territory as TerritoryRow } from '@acme/shared/domain/territories'\n\nexport interface Territory extends TerritoryRow {\n  tenantId: string\n}\n"
    )
    expect(read('apps/web/src/app/admin/territories/page.tsx')).toMatch(/\nexport default function Page\(\) \{ return null \}\n$/)
    const schema = read('packages/shared/prisma/schema.prisma')
    expect(schema).toMatch(/@@index\(\[createdAt\]\)\n {2}@@index\(\[updatedAt\]\)\n {2}@@map\("territories"\)/)
    // `second` returned undefined for a generated parent: `first` decides; for the hand-written User, `second` wins
    expect(schema).toMatch(/\n {2}territory +Territory +@relation\(fields: \[x\], references: \[id\]\)\n/)
    expect(schema).toMatch(/\n {2}visitedBy +User +@relation\(fields: \[y\], references: \[id\]\)\n/)
  })

  it('service.where scopes every query of the service: list, read, update and delete', async () => {
    makeApp(
      root,
      `import { defineConfig, definePreset } from '@telamonjs/cli/module'
export default defineConfig({ presets: [definePreset({ name: 'w', fragments: { 'service.where': 'tenantId: requireTenant(),' } })] })
`,
      { meta: '' }
    )
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    const service = read('apps/api/src/modules/territories/generated/territories.service.base.ts')
    expect(service).toContain('  protected scope(): Prisma.TerritoryWhereInput {\n    return {\n      tenantId: requireTenant(),\n    }\n  }\n')
    expect(service).toContain('const where: Prisma.TerritoryWhereInput = { AND: [this.scope(), await this.listWhere(query)] }\n')
    expect(service).toContain('findUnique({ where: { id, AND: this.scope() } })')
    expect(service).toContain('update({ where: { id, AND: this.scope() }, data })')
    expect(service).toContain('delete({ where: { id, AND: this.scope() } })')
  })

  it('model.unique rewrites the columns of every unique: the schema and the 409 mapping follow', async () => {
    makeApp(
      root,
      `import { defineConfig, definePreset } from '@telamonjs/cli/module'
const a = definePreset({ name: 'a', model: { unique: (columns) => ['tenantId', ...columns] } })
const b = definePreset({ name: 'b', model: { unique: (columns, mod) => (mod.name === 'territories' ? [...columns, 'active'] : columns) } })
export default defineConfig({ presets: [a, b] })
`,
      { meta: '' }
    )
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const schema = read('packages/shared/prisma/schema.prisma')
    // the presets chain in order
    expect(schema).toContain('  @@unique([tenantId, code, active])\n')
    expect(schema).toContain('  @@unique([tenantId, territoryId, name])\n')
    // territoryId no longer starts a unique: it gets its own index
    expect(schema).toContain('  @@index([territoryId])\n')
    expect(read('apps/api/src/modules/territories/generated/territories.service.base.ts')).toContain("{ columns: ['tenantId', 'code', 'active'],")
  })

  it('model.inverse inserts the other side of a preset relation into a hand-written model, once', async () => {
    makeApp(
      root,
      `import { defineConfig, definePreset } from '@telamonjs/cli/module'
export default defineConfig({
  presets: [
    definePreset({
      name: 'org',
      model: {
        fields: () => [
          { name: 'org', type: 'Org', attributes: '@relation(fields: [orgId], references: [id])' },
          { name: 'orgId', type: 'String' },
        ],
        inverse: (mod) => [{ model: 'Org' }, ...(mod.name === 'territories' ? [{ model: 'Org', name: 'archivedTerritories', relationName: 'archived' }] : [])],
      },
    }),
  ],
})
`,
      { meta: '', schemaFolder: true }
    )
    writeFileSync(join(root, 'packages/shared/prisma/schema/org.prisma'), 'model Org {\n  id   String @id\n  name String\n\n  @@map("orgs")\n}\n')
    const run = await generateModule([], { cwd: root })
    expect([run.exitCode, run.warnings]).toEqual([0, []])
    expect(read('packages/shared/prisma/schema/org.prisma')).toBe(
      'model Org {\n  archivedTerritories Territory[] @relation("archived")\n  communities Community[]\n  communityVisits CommunityVisit[]\n  id   String @id\n  name String\n  territories Territory[]\n\n  @@map("orgs")\n}\n'
    )
    const again = await generateModule([], { cwd: root })
    expect([again.created, again.modified]).toEqual([[], []])
  })

  it('a field kind expands to its base type and adds its validator to the DTO', async () => {
    makeApp(
      root,
      `import { defineConfig, definePreset } from '@telamonjs/cli/module'
export default defineConfig({
  presets: [
    definePreset({
      name: 'kinds',
      fieldKinds: {
        document: {
          base: 'text',
          pattern: '^\\\\d{11}$',
          validator: { import: "import { IsDocument } from '../../../common/validators'", decorator: '@IsDocument()' },
        },
      },
    }),
  ],
})
`,
      { meta: '' }
    )
    const def = join(root, 'telamonjs/modules/territories.ts')
    writeFileSync(def, readFileSync(def, 'utf-8').replace("    code: { type: 'text',", "    document: { type: 'document', label: 'Documento', optional: true },\n    code: { type: 'text',"))
    expect((await generateModule(['territories'], { cwd: root })).exitCode).toBe(0)
    const dto = read('apps/api/src/modules/territories/generated/territories.dto.ts')
    expect(dto).toContain("import { IsDocument } from '../../../common/validators'\n")
    expect(dto).toMatch(/@Matches\(new RegExp\('\^\\\\d\{11\}\$'\)\)\n {2}@IsDocument\(\)\n {2}document\?: string \| null/)
    expect(read('packages/shared/prisma/schema.prisma')).toMatch(/\n {2}document +String\?\n/)
  })
})

function run(command: string, cwd: string): string {
  try {
    return execSync(command, { cwd, stdio: 'pipe', env: { ...process.env, DATABASE_URL: 'postgresql://x@localhost/x', PRISMA_HIDE_UPDATE_MESSAGE: '1' } }).toString()
  } catch (error) {
    const e = error as { stdout?: Buffer; stderr?: Buffer }
    throw new Error(`${command} failed:\n${e.stdout?.toString() ?? ''}${e.stderr?.toString() ?? ''}`)
  }
}

describe('generate module — the tenant preset output compiles', () => {
  // Under packages/cli so prisma, Nest, class-validator and @telamonjs/ui resolve.
  const cwd = mkdtempSync(join(cliRoot, '.module-preset-'))
  const schemaPath = join(cwd, 'packages/shared/prisma/schema.prisma')

  beforeAll(async () => {
    makeApp(cwd, tenantConfig)
    // an insert-only module with example values: its API, web and the specs that build its body compile too
    const visits = join(cwd, 'telamonjs/modules/community-visits.ts')
    writeFileSync(
      visits,
      readFileSync(visits, 'utf-8').replace(
        'defineModule({\n',
        "defineModule({\n  insertOnly: true,\n  spec: { body: '{ people: 3, followUpOn: b.visitedOn, notes: `n-${uniq()}` }', change: '{ people: (body.people as number) + 1 }' },\n"
      )
    )
    const result = await generateModule([], { cwd })
    if (result.exitCode !== 0 || result.warnings.length) throw new Error(JSON.stringify(result, null, 2))
  }, 60_000)
  afterAll(() => rmSync(cwd, { recursive: true, force: true }))

  it('prisma validates and generates the composite keys', () => {
    writeFileSync(schemaPath, readFileSync(schemaPath, 'utf-8').replace('provider = "prisma-client-js"', 'provider = "prisma-client-js"\n  output   = "../../../prisma-client"'))
    run('npx prisma validate --schema packages/shared/prisma/schema.prisma', cwd)
    run('npx prisma generate --schema packages/shared/prisma/schema.prisma', cwd)
  }, 60_000)

  it('the API and its integration specs type-check with the preset fragments', () => {
    writeFileSync(
      join(cwd, 'apps/api/src/common/tenant.ts'),
      'export declare function requireTenant(): string\nexport declare function TenantScoped(): ClassDecorator\n'
    )
    writeFileSync(
      join(cwd, 'apps/api/test/tenant.ts'),
      "import type { Api } from './int-harness'\nexport declare function tenantToken(api: Api, tenant: string, permissions: string[]): Promise<string>\n"
    )
    writeFileSync(join(cwd, 'apps/api/src/app.module.ts'), 'export declare class AppModule {}\n')
    mkdirSync(join(cwd, 'stubs'), { recursive: true })
    writeFileSync(join(cwd, 'stubs/prisma.ts'), "import type { PrismaClient } from '@prisma/client'\nexport declare const prisma: PrismaClient\n")
    writeFileSync(
      join(cwd, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          module: 'commonjs',
          moduleResolution: 'node',
          target: 'ES2021',
          lib: ['ES2021'],
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          emitDecoratorMetadata: true,
          experimentalDecorators: true,
          esModuleInterop: true,
          types: ['jest', 'node'],
          paths: { '@prisma/client': ['./prisma-client'], '@acme/shared/prisma': ['./stubs/prisma'], '@acme/shared/*': ['./packages/shared/src/*'] },
        },
        include: ['apps/api/src/modules/**/*.ts', 'apps/api/src/common/**/*.ts', 'apps/api/test/*.ts', 'packages/shared/src/permissions/*.ts'],
      })
    )
    run('npx tsc --noEmit -p tsconfig.json', cwd)
  }, 60_000)

  it('the web type-checks', () => {
    typeCheckWeb(join(cwd, 'apps/web'))
  }, 60_000)
})
