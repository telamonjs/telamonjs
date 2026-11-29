import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { loadModules } from './load.js'

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__', 'app')

// Outside the repository: no node_modules up the tree, so `@telamonjs/cli/module`
// resolves only through the loader's self-alias.
const temps: string[] = []
function tempApp(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'telamonjs-load-'))
  temps.push(root)
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  return root
}
afterEach(() => {
  for (const t of temps.splice(0)) rmSync(t, { recursive: true, force: true })
})

const def = (body: string) => `import { defineModule } from '@telamonjs/cli/module'\nexport default defineModule(${body})\n`
const territories = def(`{ name: 'territories', model: 'Territory', label: { one: 'T', other: 'Ts' }, fields: { name: { type: 'text', label: 'Nome' } } }`)

describe('loadModules', () => {
  it('normalizes the fixture project (config, defaults, refs, inverse relations)', async () => {
    const { config: { preset: _preset, ...config }, modules } = await loadModules(FIXTURE)
    expect({ config, modules }).toMatchSnapshot()
  })

  it('reads the config: modulesDir, presets, and the source locale default', async () => {
    const { config, modules } = await loadModules(FIXTURE)
    expect(config.modulesDir).toBe('definitions')
    expect(config.i18n.source).toBe('pt-BR')
    expect(config.presets.map(p => p.name)).toEqual(['tenant'])
    expect(modules.map(m => m.name)).toEqual(['communities', 'community-visits', 'territories'])
  })

  it('runs without a config file, from telamonjs/modules, through the self-alias', async () => {
    const root = tempApp({ 'telamonjs/modules/territories.ts': territories })
    const { config: { preset: _preset, ...config }, modules } = await loadModules(root)
    expect(config).toEqual({ modulesDir: 'telamonjs/modules', i18n: { source: 'pt-BR' }, presets: [] })
    expect(modules[0]).toMatchObject({ name: 'territories', display: 'name', file: 'telamonjs/modules/territories.ts' })
  })

  it('opts.modulesDir overrides the config', async () => {
    const root = tempApp({ 'defs/territories.ts': territories })
    const { modules } = await loadModules(root, { modulesDir: 'defs' })
    expect(modules).toHaveLength(1)
  })

  it('answers no modules when the directory does not exist', async () => {
    expect((await loadModules(tempApp({}))).modules).toEqual([])
  })

  describe('errors name the file and the key', () => {
    it('an invalid definition', async () => {
      const root = tempApp({ 'telamonjs/modules/territories.ts': def(`{ name: 'territories', model: 'territory', label: { one: 'T', other: 'Ts' }, fields: { name: { type: 'text', label: 'Nome' } } }`) })
      await expect(loadModules(root)).rejects.toThrow(/telamonjs\/modules\/territories\.ts: invalid module definition[\s\S]*- model: must be a PascalCase/)
    })

    it('a ref to a module without a definition', async () => {
      const root = tempApp({
        'telamonjs/modules/communities.ts': def(`{ name: 'communities', model: 'Community', label: { one: 'C', other: 'Cs' }, fields: { name: { type: 'text', label: 'Nome' }, territory: { type: 'ref', module: 'territories', label: 'T' } } }`),
      })
      await expect(loadModules(root)).rejects.toThrow(/communities\.ts[\s\S]*fields\.territory\.module: unknown module "territories"/)
    })

    it('a sub-resource tab on a generated parent without a detail page', async () => {
      const root = tempApp({
        'telamonjs/modules/territories.ts': territories,
        'telamonjs/modules/plots.ts': def(
          `{ name: 'plots', model: 'Plot', label: { one: 'P', other: 'Ps' }, parent: { field: 'territory', tab: { label: 'Lotes', order: 20 } }, fields: { name: { type: 'text', label: 'Nome' }, territory: { type: 'ref', module: 'territories', label: 'T' } }, list: { filters: ['territory'] } }`
        ),
      })
      await expect(loadModules(root)).rejects.toThrow(/plots\.ts: parent\.tab: territories has no detail page/)
    })

    it('a field a preset reserves', async () => {
      const root = tempApp({
        'telamonjs.config.ts': `import { defineConfig } from '@telamonjs/cli/module'\nexport default defineConfig({ presets: [{ name: 'tenant', reserved: ['tenantId'] }] })\n`,
        'telamonjs/modules/territories.ts': def(`{ name: 'territories', model: 'Territory', label: { one: 'T', other: 'Ts' }, fields: { name: { type: 'text', label: 'Nome' }, tenantId: { type: 'text', label: 'X' } } }`),
      })
      await expect(loadModules(root)).rejects.toThrow(/fields\.tenantId: "tenantId" is reserved/)
    })

    it('a file named differently from its module', async () => {
      const root = tempApp({ 'telamonjs/modules/places.ts': territories })
      await expect(loadModules(root)).rejects.toThrow(/places\.ts: name: "territories" must match the file name \(places\)/)
    })

    it('a file without a default export', async () => {
      const root = tempApp({ 'telamonjs/modules/territories.ts': `export const x = 1\n` })
      await expect(loadModules(root)).rejects.toThrow(/territories\.ts: export default defineModule/)
    })

    it('a file that does not compile', async () => {
      const root = tempApp({ 'telamonjs/modules/territories.ts': `export default {{{\n` })
      await expect(loadModules(root)).rejects.toThrow(/territories\.ts: could not load/)
    })

    it('no display and no text field', async () => {
      const root = tempApp({ 'telamonjs/modules/counters.ts': def(`{ name: 'counters', model: 'Counter', label: { one: 'C', other: 'Cs' }, fields: { value: { type: 'int', label: 'V' } } }`) })
      await expect(loadModules(root)).rejects.toThrow(/counters\.ts: display: no text field to name a row/)
    })

    it('an invalid config', async () => {
      const root = tempApp({ 'telamonjs.config.ts': `export default { modulesDir: 3 }\n` })
      await expect(loadModules(root)).rejects.toThrow(/telamonjs\.config\.ts: modulesDir: must be a non-empty string/)
    })
  })
})
