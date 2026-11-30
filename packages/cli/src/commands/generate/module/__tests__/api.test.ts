import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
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
    writeFileSync(at(path), read(path).replace(/(\/\/ telamonjs:inverse [^\n]*\n)/, `$1${hand}`))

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
