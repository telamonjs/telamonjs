/**
 * Web templates of `generate module`: golden files for a fixture monorepo
 * (both messages and menu layouts), a `tsc` compile of the output against
 * the real @telamonjs/ui, `telamonjs lint` on it, and idempotency.
 */
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import ts from 'typescript'
import { z } from 'zod'
import { detectLayout } from '../../../_shared/layout.js'
import { lintProject } from '../../../lint/lint.js'
import { GenerationPlan } from '../engine.js'
import { typeCheckWeb } from '../__fixtures__/web-compile.js'
import { loadModules } from '../load.js'
import { planDomain } from '../domain.js'
import { planWeb, type WebContext } from './index.js'

const here = dirname(fileURLToPath(import.meta.url))
const FIXTURE = join(here, '__fixtures__', 'app')
// Inside packages/cli: tsc resolves @telamonjs/ui, zod and react-query from its node_modules.
const cliRoot = join(here, '..', '..', '..', '..', '..')

const temps: string[] = []
function copyFixture(): string {
  const root = mkdtempSync(join(cliRoot, '.web-module-'))
  temps.push(root)
  cpSync(FIXTURE, root, { recursive: true })
  return root
}
afterAll(() => {
  for (const t of temps) rmSync(t, { recursive: true, force: true })
})

// The template's .prettierrc without its tailwind plugin.
async function format(path: string, body: string): Promise<string> {
  const prettier = await import('prettier')
  return prettier.format(body, { filepath: path, semi: false, singleQuote: true, tabWidth: 2, trailingComma: 'es5' })
}

async function plan(root: string): Promise<GenerationPlan> {
  const { config, modules } = await loadModules(root)
  const ctx: WebContext = { root, layout: detectLayout(root), modules, config, format, sharedPackage: '@acme/shared' }
  const p = new GenerationPlan(root)
  for (const mod of modules) {
    // the domain files the web imports (planned by the command next to planWeb)
    await planDomain(p, mod, ctx)
    await planWeb(p, mod, ctx)
  }
  return p
}

/** Every file under `dir` (relative path → content), sorted. */
function tree(dir: string): Record<string, string> {
  return Object.fromEntries(
    (readdirSync(dir, { recursive: true, encoding: 'utf-8' }) as string[])
      .filter(rel => /\.(tsx?|json)$/.test(rel))
      .sort()
      .map(rel => [rel, readFileSync(join(dir, rel), 'utf-8')])
  )
}

describe('planWeb — single-file messages and menu', () => {
  let root: string
  let generated: GenerationPlan
  let split: { created: string[]; modified: string[] }

  beforeAll(async () => {
    root = copyFixture()
    generated = await plan(root)
    split = generated.split()
    generated.apply()
  })

  it('plans the client, config, owned seam and page per module, the detail hubs and the sub-resource tab, plus menu and messages', () => {
    expect(split.created).toEqual([
      'apps/web/src/app/admin/communities/[id]/page.tsx',
      'apps/web/src/app/admin/communities/[id]/tabs.ts',
      'apps/web/src/app/admin/communities/_components/DataTab.tsx',
      'apps/web/src/app/admin/communities/config.custom.tsx',
      'apps/web/src/app/admin/communities/config.tsx',
      'apps/web/src/app/admin/communities/page.tsx',
      'apps/web/src/app/admin/community-visits/_components/CommunityVisitsTab.tsx',
      'apps/web/src/app/admin/community-visits/config.custom.tsx',
      'apps/web/src/app/admin/community-visits/config.tsx',
      'apps/web/src/app/admin/plots/[id]/page.tsx',
      'apps/web/src/app/admin/plots/[id]/tabs.ts',
      'apps/web/src/app/admin/plots/_components/DataTab.tsx',
      'apps/web/src/app/admin/plots/config.custom.tsx',
      'apps/web/src/app/admin/plots/config.tsx',
      'apps/web/src/app/admin/plots/page.tsx',
      'apps/web/src/app/admin/territories/[id]/page.tsx',
      'apps/web/src/app/admin/territories/[id]/tabs.ts',
      'apps/web/src/app/admin/territories/_components/DataTab.tsx',
      'apps/web/src/app/admin/territories/config.custom.tsx',
      'apps/web/src/app/admin/territories/config.tsx',
      'apps/web/src/app/admin/territories/page.tsx',
      'apps/web/src/lib/api/communities-client.ts',
      'apps/web/src/lib/api/community-visits-client.ts',
      'apps/web/src/lib/api/plots-client.ts',
      'apps/web/src/lib/api/territories-client.ts',
      'packages/shared/src/domain/communities.ts',
      'packages/shared/src/domain/community-visits.ts',
      'packages/shared/src/domain/plots.ts',
      'packages/shared/src/domain/territories.ts',
    ])
    expect(split.modified).toEqual([
      'apps/web/messages/en.json',
      'apps/web/messages/es.json',
      'apps/web/messages/pt-BR.json',
      'apps/web/src/config/menu.ts',
    ])
    expect(generated.warnings).toEqual([])
  })

  it('matches the golden files', () => {
    for (const [rel, content] of Object.entries(tree(join(root, 'apps/web')))) {
      expect(content).toMatchSnapshot(rel)
    }
  })

  it('is idempotent: planning again into the written app changes nothing', async () => {
    const again = await plan(root)
    expect(again.files.size).toBe(0)
    expect(again.refused).toEqual([])
  })

  it('keeps a menu entry the app reformatted (Prettier spreads it over several lines)', async () => {
    const menu = join(root, 'apps/web/src/config/menu.ts')
    writeFileSync(menu, await format(menu, readFileSync(menu, 'utf-8')))
    expect([...(await plan(root)).files.keys()]).not.toContain(menu)
  })

  it('follows a changed label in the source locale only, keeping other locales and keys', async () => {
    const def = join(root, 'telamonjs/modules/plots.ts')
    writeFileSync(def, readFileSync(def, 'utf-8').replace("label: 'Famílias'", "label: 'Núcleos familiares'"))
    const p = await plan(root)
    p.apply()
    const read = (l: string) => JSON.parse(readFileSync(join(root, `apps/web/messages/${l}.json`), 'utf-8'))
    expect(read('pt-BR').plots.fields.households).toBe('Núcleos familiares')
    expect(read('en').plots.fields.households).toBe('Famílias')
    expect(Object.keys(read('pt-BR'))).toEqual(['nav', 'communities', 'community-visits', 'plots', 'territories'])
    expect(p.refused).toEqual([])
  })

  it('compiles against @telamonjs/ui (tsc --noEmit)', () => {
    typeCheckWeb(join(root, 'apps/web'))
  })

  it('passes telamonjs lint: no findings beyond the untranslated copies in en/es', () => {
    const report = lintProject(join(root, 'apps/web/src/app/admin'))
    expect(report.files).toBe(18)
    expect(report.findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
    // Every new key of en/es is a copy of the source text until someone translates it.
    expect(report.findings.every(f => /messages\/(en|es)\.json$/.test(f.file))).toBe(true)
  })
})

describe('planWeb — per-namespace messages and a per-module menu folder', () => {
  let root: string

  beforeAll(async () => {
    root = copyFixture()
    const messages = join(root, 'apps/web/messages')
    for (const locale of ['pt-BR', 'en', 'es']) {
      const data = JSON.parse(readFileSync(join(messages, `${locale}.json`), 'utf-8')) as Record<string, unknown>
      rmSync(join(messages, `${locale}.json`))
      mkdirSync(join(messages, locale))
      writeFileSync(join(messages, locale, 'nav.json'), `${JSON.stringify(data.nav, null, 2)}\n`)
    }
    const config = join(root, 'apps/web/src/config')
    mkdirSync(join(config, 'menu'))
    writeFileSync(join(config, 'menu/home.ts'), "export const home = [{ id: 'home', type: 'single' as const, title: 'Home', href: '/admin' }]\n")
    renameSync(join(config, 'menu.ts'), join(config, 'menu.old.ts'))
    writeFileSync(
      join(config, 'menu.ts'),
      `import { home } from './menu/home'

const ITEMS = [
  ...home,
]

export const menuConfig = ITEMS
`
    )
    const p = await plan(root)
    expect(p.warnings).toEqual([])
    p.apply()
  })

  it('writes one messages file per namespace and a menu file per standalone module', () => {
    const web = join(root, 'apps/web')
    expect(Object.keys(tree(join(web, 'messages/pt-BR')))).toEqual([
      'communities.json',
      'community-visits.json',
      'nav.json',
      'plots.json',
      'territories.json',
    ])
    expect(readFileSync(join(web, 'messages/pt-BR/plots.json'), 'utf-8')).toMatchSnapshot('pt-BR/plots.json')
    expect(readFileSync(join(web, 'src/config/menu.ts'), 'utf-8')).toMatchSnapshot('menu.ts')
    expect(readFileSync(join(web, 'src/config/menu/territories.ts'), 'utf-8')).toMatchSnapshot('menu/territories.ts')
    expect(Object.keys(tree(join(web, 'src/config/menu')))).toEqual(['communities.ts', 'home.ts', 'plots.ts', 'territories.ts'])
  })

  it('is idempotent', async () => {
    expect((await plan(root)).files.size).toBe(0)
  })
})

describe('generated validation schema (runtime)', () => {
  // The preprocessors config.tsx emits, evaluated as written there.
  it('sends dates as YYYY-MM-DD, empties as null, numbers as numbers, money as cents, JSON parsed, upper-cases codes', async () => {
    const root = copyFixture()
    const p = await plan(root)
    const config = [...p.files].find(([path]) => relative(root, path) === 'apps/web/src/app/admin/plots/config.tsx')?.[1] ?? ''
    const banner = '// 1. VALIDATION SCHEMA\n// ' + '='.repeat(76) + '\n'
    const src = config.slice(config.indexOf(banner) + banner.length, config.indexOf('export type'))
    const js = ts
      .transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022 } })
      .outputText.replace('export const validationSchema =', 'return')
    // the value lists config.tsx imports from the domain file
    const schema = new Function('z', 'PLOT_STATUS', 'PLOT_CROPS', js)(z, ['open', 'closed'], ['corn', 'beans']) as z.ZodTypeAny
    const parsed = schema.parse({
      communityId: '',
      code: ' ab-1 ',
      households: '',
      status: 'open',
      registeredOn: '2026-02-01T15:00:00.000Z',
      price: '12.5',
      visitAt: '2026-02-01T15:30:00.000Z',
      crops: ['corn'],
      fee: '12.50',
      deposit: '',
      features: ' {"rows": 3} ',
    })
    expect(parsed).toEqual({
      communityId: null,
      code: 'AB-1',
      households: null,
      status: 'open',
      registeredOn: '2026-02-01',
      price: 12.5,
      visitAt: '2026-02-01T15:30:00.000Z',
      crops: ['corn'],
      fee: 1250,
      deposit: null,
      features: { rows: 3 },
    })
    // the form's own values: the currency field edits units, the JSON textarea text
    const input = { ...parsed, fee: '12.50', features: '{}' }
    expect(schema.safeParse({ ...input, code: 'a b' }).success).toBe(false)
    expect(schema.safeParse({ ...input, status: 'other' }).success).toBe(false)
    expect(schema.safeParse({ ...input, price: '1e9' }).success).toBe(false)
    expect(schema.parse({ ...input, registeredOn: '2026-02-01' }).registeredOn).toBe('2026-02-01')
    // min/max of the definition (money in units, as the field shows it)
    expect(schema.safeParse({ ...input, households: '501' }).success).toBe(false)
    expect(schema.safeParse({ ...input, fee: '-0.01' }).success).toBe(false)
    expect(schema.parse({ ...input, fee: 0.1 }).fee).toBe(10)
    // an empty datetime is null, one without an offset is refused
    expect(schema.parse({ ...input, visitAt: '' }).visitAt).toBeNull()
    expect(schema.safeParse({ ...input, visitAt: '2026-02-01T15:30' }).success).toBe(false)
    // a required multiple enum needs at least one value of the list
    expect(schema.safeParse({ ...input, crops: [] }).success).toBe(false)
    expect(schema.safeParse({ ...input, crops: ['rice'] }).success).toBe(false)
    // JSON text that does not parse is refused; empty is null
    expect(schema.safeParse({ ...input, features: '{rows: 3}' }).success).toBe(false)
    expect(schema.parse({ ...input, features: '' }).features).toBeNull()
  })
})
