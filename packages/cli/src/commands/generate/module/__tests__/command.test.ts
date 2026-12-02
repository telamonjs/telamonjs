/**
 * End to end for `telamonjs generate module` on a complete monorepo (apps/api,
 * apps/web, packages/shared) with a parent (territories), a child with refs
 * (communities) and a sub-resource (community-visits): generates the fixture
 * into a scratch monorepo, checks the run cycle (no-op rerun, --check, a hand
 * edit refused, --force), then
 *
 * - runs `prisma validate` + `prisma generate` on the resulting schema (the
 *   template's auth models plus the generated blocks), and checks that
 *   `prisma format` leaves the generated blocks as they are;
 * - type-checks the generated Nest files (and an owned subclass overriding
 *   the hooks) with `tsc --noEmit` against that Prisma client, class-validator,
 *   @nestjs/common and the real @telamonjs/permissions and @telamonjs/data,
 *   plus the integration specs and their harness with the Jest types (the
 *   specs need a database to run: not here);
 * - type-checks the generated web files against the real @telamonjs/ui and
 *   runs `telamonjs lint` on them.
 *
 * The scratch dir lives under packages/cli so node_modules (and the repo's
 * Prettier) resolve, which also covers the formatted output being stable.
 */
import { execSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { lintProject } from '../../../lint/lint.js'
import { generateModule } from '../command.js'
import type { RunResult } from '../engine.js'
import { makeMonorepo } from '../__fixtures__/monorepo/make.js'
import { typeCheckWeb } from '../__fixtures__/web-compile.js'

const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const blocks = (schema: string) => schema.match(/\/\/ telamonjs:module:([\w-]+)\n[\s\S]*?\/\/ telamonjs:module:\1:end/g) ?? []

function run(command: string, cwd: string): string {
  try {
    return execSync(command, { cwd, stdio: 'pipe', env: { ...process.env, DATABASE_URL: 'postgresql://x@localhost/x', PRISMA_HIDE_UPDATE_MESSAGE: '1' } }).toString()
  } catch (error) {
    const e = error as { stdout?: Buffer; stderr?: Buffer }
    throw new Error(`${command} failed:\n${e.stdout?.toString() ?? ''}${e.stderr?.toString() ?? ''}`)
  }
}

describe('generate module — command end to end', () => {
  const cwd = mkdtempSync(join(cliRoot, '.module-compile-'))
  const schemaPath = join(cwd, 'packages/shared/prisma/schema.prisma')
  let result: RunResult

  beforeAll(async () => {
    makeMonorepo(cwd)
    result = await generateModule([], { cwd })
    if (result.exitCode !== 0 || result.warnings.length) throw new Error(JSON.stringify(result, null, 2))
  }, 60_000)
  afterAll(() => rmSync(cwd, { recursive: true, force: true }))

  it('writes the API and the web slices of every module', () => {
    expect(result.refused).toEqual([])
    expect(result.created).toEqual(
      expect.arrayContaining([
        'apps/api/src/modules/communities/generated/communities.controller.ts',
        'apps/api/src/modules/community-visits/generated/community-visits.service.base.ts',
        'apps/web/src/app/admin/territories/page.tsx',
        'apps/web/src/app/admin/communities/config.tsx',
        'apps/web/src/app/admin/community-visits/config.tsx',
        'apps/web/src/lib/api/community-visits-client.ts',
      ])
    )
    // a sub-resource lives in its parent's tab: no page of its own
    expect(result.created).not.toContain('apps/web/src/app/admin/community-visits/page.tsx')
    expect(result.modified).toEqual([
      'apps/api/src/app.module.ts',
      'apps/web/messages/en.json',
      'apps/web/messages/es.json',
      'apps/web/messages/pt-BR.json',
      'apps/web/src/config/menu.ts',
      'packages/shared/prisma/schema.prisma',
      'packages/shared/src/rbac.ts',
    ])
  })

  it('gives the parent a detail hub and the sub-resource a tab registered with one line', () => {
    const admin = 'apps/web/src/app/admin'
    expect(result.created).toEqual(
      expect.arrayContaining([
        `${admin}/communities/[id]/page.tsx`,
        `${admin}/communities/[id]/tabs.ts`,
        `${admin}/communities/_components/DataTab.tsx`,
        `${admin}/communities/_components/HistoryTab.tsx`,
        `${admin}/community-visits/_components/CommunityVisitsTab.tsx`,
      ])
    )
    const tabs = readFileSync(join(cwd, admin, 'communities/[id]/tabs.ts'), 'utf-8')
    expect(tabs.split('\n').filter((l) => /^\s*\{ id: '/.test(l)).map((l) => l.trim())).toEqual([
      "{ id: 'community-visits', label: msg('community-visits.tab'), order: 30, icon: 'FileText', permission: 'communities.read', component: CommunityVisitsTab },",
      "{ id: 'data', label: msg('communities.tabs.data'), order: 10, icon: 'FileText', component: DataTab },",
      "{ id: 'history', label: msg('communities.tabs.history'), order: 20, component: HistoryTab },",
    ])
    // the owned tab stub and the registry carry no generated header: the app edits them
    expect(readFileSync(join(cwd, admin, 'communities/_components/HistoryTab.tsx'), 'utf-8')).not.toContain('@generated')
    expect(tabs).not.toContain('@generated')
    // the list opens the hub; the sub-resource's list is scoped to the parent through ?communityId=
    expect(readFileSync(join(cwd, admin, 'communities/config.tsx'), 'utf-8')).toMatch(/href: \(?row\)? => `\/admin\/communities\/\$\{row\.id\}`/)
    const child = readFileSync(join(cwd, admin, 'community-visits/config.tsx'), 'utf-8')
    expect(child).toContain('filters: { ...params.filters, communityId }')
    expect(child).toContain('communityVisitsApi.create({ ...data, communityId })')
    const pt = JSON.parse(readFileSync(join(cwd, 'apps/web/messages/pt-BR.json'), 'utf-8'))
    expect([pt.communities.tabs, pt['community-visits'].tab]).toEqual([{ data: 'Dados', history: 'Histórico' }, 'Visitas'])
  })

  it('tabs.ts is shared: a hand-written tab survives, and the child alone puts its line back', async () => {
    const path = join(cwd, 'apps/web/src/app/admin/communities/[id]/tabs.ts')
    const original = readFileSync(path, 'utf-8')
    const mine = "  { id: 'map', label: 'Mapa', order: 40, component: DataTab },"
    const childLine = original.split('\n').find((l) => l.includes("id: 'community-visits'")) as string
    const childImport = original.split('\n').find((l) => l.includes('import { CommunityVisitsTab }')) as string
    writeFileSync(path, original.replace(`${childLine}\n`, '').replace(`${childImport}\n`, '').replace(/\n\]\n$/, `\n${mine}\n]\n`))

    const run = await generateModule(['community-visits'], { cwd })
    expect([run.exitCode, run.modified, run.warnings]).toEqual([0, ['apps/web/src/app/admin/communities/[id]/tabs.ts'], []])
    const after = readFileSync(path, 'utf-8')
    expect(after).toContain(childLine)
    expect(after).toContain(childImport)
    expect(after).toContain(mine)
    writeFileSync(path, original)
  })

  it('formats with the app Prettier and stays idempotent', async () => {
    const again = await generateModule([], { cwd })
    expect([again.created, again.modified]).toEqual([[], []])
    expect((await generateModule([], { cwd, check: true })).exitCode).toBe(0)
  })

  it('--check is red after a generated web file is edited, a run refuses it, --force restores it', async () => {
    const rel = 'apps/web/src/app/admin/territories/config.tsx'
    const path = join(cwd, rel)
    const generated = readFileSync(path, 'utf-8')
    writeFileSync(path, `${generated}// tweak\n`)

    const check = await generateModule([], { cwd, check: true })
    expect([check.exitCode, check.refused]).toEqual([1, [{ path: rel, reason: 'edited' }]])
    const run = await generateModule([], { cwd })
    expect(run.exitCode).toBe(1)
    expect(readFileSync(path, 'utf-8')).toContain('// tweak')

    expect((await generateModule([], { cwd, force: true })).exitCode).toBe(0)
    expect(readFileSync(path, 'utf-8')).toBe(generated)
    expect((await generateModule([], { cwd, check: true })).exitCode).toBe(0)
  })

  it('the schema validates and generates, and prisma format keeps the generated blocks', () => {
    const schema = readFileSync(schemaPath, 'utf-8').replace('provider = "prisma-client-js"', 'provider = "prisma-client-js"\n  output   = "../../../prisma-client"')
    writeFileSync(schemaPath, schema)
    run('npx prisma validate --schema packages/shared/prisma/schema.prisma', cwd)
    run('npx prisma generate --schema packages/shared/prisma/schema.prisma', cwd)
    run('npx prisma format --schema packages/shared/prisma/schema.prisma', cwd)
    expect(blocks(readFileSync(schemaPath, 'utf-8'))).toEqual(blocks(schema))
    expect(blocks(schema)).toHaveLength(3)
  }, 60_000)

  it('the generated API and its integration specs type-check, with an owned subclass overriding the hooks', () => {
    writeFileSync(
      join(cwd, 'apps/api/src/modules/communities/communities.service.ts'),
      `import { BadRequestException, Injectable } from '@nestjs/common'
import type { Prisma } from '@prisma/client'
import { CommunitiesServiceBase, type CommunityRow } from './generated/communities.service.base'

@Injectable()
export class CommunitiesService extends CommunitiesServiceBase {
  protected async beforeCreate(data: Prisma.CommunityUncheckedCreateInput) {
    if (data.name === 'x') throw new BadRequestException('no')
    return { ...data, name: data.name.trim() }
  }

  protected toOutput(row: CommunityRow) {
    return { ...super.toOutput(row), label: \`\${row.name} (\${row.territory.name})\` }
  }
}
`
    )
    mkdirSync(join(cwd, 'stubs'), { recursive: true })
    writeFileSync(join(cwd, 'stubs/prisma.ts'), "import type { PrismaClient } from '@prisma/client'\nexport declare const prisma: PrismaClient\n")
    // the harness boots AppModule; the fixture's imports modules this scratch app does not have
    writeFileSync(join(cwd, 'apps/api/src/app.module.ts'), 'export declare class AppModule {}\n')
    writeFileSync(
      join(cwd, 'tsconfig.json'),
      JSON.stringify({
        // apps/api/tsconfig.json of the template, stricter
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
        include: ['apps/api/src/modules/**/*.ts', 'apps/api/src/common/prisma/prisma.service.ts', 'apps/api/test/*.ts'],
      })
    )
    run('npx tsc --noEmit -p tsconfig.json', cwd)
  }, 60_000)

  it('the generated web type-checks against @telamonjs/ui', () => {
    typeCheckWeb(join(cwd, 'apps/web'))
  }, 60_000)

  it("the domain files import nothing: the shared package's guard is green, and red on an import", () => {
    const shared = join(cwd, 'packages/shared')
    // a nested vitest run, without the outer run's worker variables
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('VITEST') && k !== 'NODE_OPTIONS'))
    const vitest = (): { ok: boolean; out: string } => {
      try {
        return { ok: true, out: execSync(`${join(cliRoot, 'node_modules/.bin/vitest')} run`, { cwd: shared, stdio: 'pipe', env }).toString() }
      } catch (error) {
        const e = error as { stdout?: Buffer; stderr?: Buffer }
        return { ok: false, out: `${e.stdout?.toString() ?? ''}${e.stderr?.toString() ?? ''}` }
      }
    }
    expect(vitest()).toMatchObject({ ok: true, out: expect.stringMatching(/1 passed/) })
    const path = join(shared, 'src/domain/territories.ts')
    const text = readFileSync(path, 'utf-8')
    writeFileSync(path, `import type { Prisma } from '@prisma/client'\n${text}`)
    try {
      expect(vitest()).toMatchObject({ ok: false, out: expect.stringMatching(/territories\.ts/) })
    } finally {
      writeFileSync(path, text)
    }
  }, 60_000)

  it('the generated web passes telamonjs lint: only the untranslated copies in en/es', () => {
    const report = lintProject(join(cwd, 'apps/web/src/app/admin'))
    expect(report.files).toBe(12)
    expect(report.findings.filter((f) => f.rule !== 'i18n-untranslated')).toEqual([])
    expect(report.findings.length).toBeGreaterThan(0)
    expect(report.findings.every((f) => /messages\/(en|es)\.json$/.test(f.file))).toBe(true)
  })
})
