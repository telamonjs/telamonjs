import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

  it('normalizes server columns, indexes, partial uniques, self refs, several parents and a ref display', async () => {
    const options = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__', 'options')
    const files = Object.fromEntries(
      ['categories', 'projects', 'tasks', 'project-tasks', 'task-reviews'].map(n => [`telamonjs/modules/${n}.ts`, readFileSync(join(options, `${n}.ts`), 'utf-8')])
    )
    const { modules } = await loadModules(tempApp(files))
    const byName = Object.fromEntries(modules.map(m => [m.name, m]))
    const tasks = byName.tasks
    expect(tasks.server).toEqual({ fields: [{ name: 'codeHash', type: 'String?' }] })
    expect(tasks.index).toEqual([['status', 'createdAt'], ['codeHash', 'status']])
    expect(tasks.unique).toEqual([
      { fields: ['codeHash'], columns: ['codeHash'], message: 'An active task already has this code', where: { status: 'active' } },
      { fields: ['category', 'title'], columns: ['categoryId', 'title'], message: 'This category already has an active task with this title', where: { status: 'active' } },
    ])
    // a self ref: always a named relation, its other side on the same model
    const categories = byName.categories
    expect(categories.fields.find(f => f.name === 'parent')).toMatchObject({ column: 'parentId', ref: { module: 'categories', model: 'Category', relationName: 'CategoryParent', generated: true } })
    expect(categories.inverse).toEqual([
      { name: 'categoriesParent', module: 'categories', model: 'Category', field: 'parent', relationName: 'CategoryParent' },
      { name: 'tasks', module: 'tasks', model: 'Task', field: 'category' },
    ])
    // several parents: each gets its tab; the first is still \`parent\`
    const joined = byName['project-tasks']
    expect(joined.parents).toEqual([
      { field: 'project', module: 'projects', tab: { label: 'Tasks', order: 20 }, standalone: false },
      { field: 'task', module: 'tasks', tab: { label: 'Projects', order: 20 }, standalone: true },
    ])
    expect(joined.parent).toEqual(joined.parents[0])
    expect(byName.projects.inverse).toEqual([{ name: 'projectTasks', module: 'project-tasks', model: 'ProjectTask', field: 'project', tab: { label: 'Tasks', order: 20 } }])
    expect(tasks.inverse).toEqual([{ name: 'projectTasks', module: 'project-tasks', model: 'ProjectTask', field: 'task', tab: { label: 'Projects', order: 20 } }])
    // a ref display: the module names its rows with the parent's display, and refs to it read through it
    expect(joined.display).toBe('task')
    expect(byName['task-reviews'].fields[0]).toMatchObject({ ref: { module: 'project-tasks', display: 'task', displayField: 'title' } })
    // the single-object parent and the plain modules keep their shape
    expect(byName.projects).toMatchObject({ server: { fields: [] }, index: [], parents: [] })
    expect(byName.projects.parent).toBeUndefined()
  })

  it('normalizes list.reorder: the columns, the default sort, the position out of the form and the default columns', async () => {
    const options = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__', 'options')
    const files = Object.fromEntries(['projects', 'milestones'].map(n => [`telamonjs/modules/${n}.ts`, readFileSync(join(options, `${n}.ts`), 'utf-8')]))
    const milestones = (await loadModules(tempApp(files))).modules.find(m => m.name === 'milestones')!
    expect(milestones.list.reorder).toEqual({ field: 'position', column: 'position', within: { field: 'project', column: 'projectId' } })
    expect(milestones.list.sort).toEqual({ by: 'position', order: 'asc' })
    expect(milestones.list.columns).toEqual(['project', 'title'])
    expect(milestones.fields.find(f => f.name === 'position')?.hidden).toEqual(['list', 'form'])
    // list.sort wins; list.columns may name the position
    const sorted = files['telamonjs/modules/milestones.ts'].replace("filters: ['project'],", "filters: ['project'], sort: { by: 'title', order: 'desc' }, columns: ['position', 'title'],")
    const other = (await loadModules(tempApp({ ...files, 'telamonjs/modules/milestones.ts': sorted }))).modules.find(m => m.name === 'milestones')!
    expect(other.list.sort).toEqual({ by: 'title', order: 'desc' })
    expect(other.list.columns).toEqual(['position', 'title'])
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

    it('a detail.defaultTab that names no tab of the hub (declared or a sub-resource\'s)', async () => {
      const hub = (defaultTab: string) =>
        def(
          `{ name: 'territories', model: 'Territory', label: { one: 'T', other: 'Ts' }, fields: { name: { type: 'text', label: 'Nome' } }, detail: { tabs: [{ id: 'data', label: 'Dados', order: 10 }], layout: 'rail', defaultTab: '${defaultTab}' } }`
        )
      const plots = def(
        `{ name: 'plots', model: 'Plot', label: { one: 'P', other: 'Ps' }, parent: { field: 'territory', tab: { label: 'Lotes', order: 20 } }, fields: { name: { type: 'text', label: 'Nome' }, territory: { type: 'ref', module: 'territories', label: 'T' } }, list: { filters: ['territory'] } }`
      )
      await expect(loadModules(tempApp({ 'telamonjs/modules/territories.ts': hub('history'), 'telamonjs/modules/plots.ts': plots }))).rejects.toThrow(
        /territories\.ts: detail\.defaultTab: "history" is not a tab of territories \(expected one of: data, plots\)/
      )
      // the data tab and a sub-resource's tab both qualify
      await expect(loadModules(tempApp({ 'telamonjs/modules/territories.ts': hub('data'), 'telamonjs/modules/plots.ts': plots }))).resolves.toBeDefined()
      await expect(loadModules(tempApp({ 'telamonjs/modules/territories.ts': hub('plots'), 'telamonjs/modules/plots.ts': plots }))).resolves.toBeDefined()
    })

    it('a detail.defaultTab beside a tab with the reserved id "all"', async () => {
      const root = tempApp({
        'telamonjs/modules/territories.ts': def(
          `{ name: 'territories', model: 'Territory', label: { one: 'T', other: 'Ts' }, fields: { name: { type: 'text', label: 'Nome' } }, detail: { tabs: [{ id: 'data', label: 'Dados', order: 10 }, { id: 'all', label: 'Tudo', order: 20 }], layout: 'rail', defaultTab: 'data' } }`
        ),
      })
      await expect(loadModules(root)).rejects.toThrow(/territories\.ts: detail\.defaultTab: the tab id "all" is reserved/)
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

    it('a ref display whose parent is named by a ref too', async () => {
      const root = tempApp({
        'telamonjs/modules/territories.ts': territories,
        'telamonjs/modules/plots.ts': def(`{ name: 'plots', model: 'Plot', label: { one: 'P', other: 'Ps' }, display: 'territory', fields: { territory: { type: 'ref', module: 'territories', label: 'T' } } }`),
        'telamonjs/modules/lots.ts': def(`{ name: 'lots', model: 'Lot', label: { one: 'L', other: 'Ls' }, display: 'plot', fields: { plot: { type: 'ref', module: 'plots', label: 'P' } } }`),
      })
      await expect(loadModules(root)).rejects.toThrow(/lots\.ts: display: "plot" points at plots, whose display is a ref too/)
    })

    it('an invalid config', async () => {
      const root = tempApp({ 'telamonjs.config.ts': `export default { modulesDir: 3 }\n` })
      await expect(loadModules(root)).rejects.toThrow(/telamonjs\.config\.ts: modulesDir: must be a non-empty string/)
    })
  })
})
