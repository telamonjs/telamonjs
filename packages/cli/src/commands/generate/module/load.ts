/**
 * Loads `telamonjs.config.ts` and the module definitions in `modulesDir` with
 * jiti, validates each one and normalizes them into the model the templates
 * read: every default applied, refs resolved to their parent, inverse
 * relations computed. Errors name the file (relative to the app root) and the key.
 */
import { existsSync, readdirSync } from 'node:fs'
import { basename, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'
import type { ModuleDefinition, ModuleField, ModuleListStatus, ModuleParent, ModulePreset, NormalizedField, NormalizedModule, RefField, ResolvedRef } from '../../../module/index.js'
import { camelCase, capitalize, kebabCase } from '../utils/formatters.js'
import { assertValidPreset, composePresets, type ComposedPreset } from './presets.js'
import { assertValidModule } from './validate.js'

export interface ResolvedModuleConfig {
  modulesDir: string
  i18n: { source: string }
  /** Set when no module gets a menu entry. */
  menu?: false
  presets: ModulePreset[]
  /** `presets` composed in order (design §4.3). */
  preset: ComposedPreset
}

export type { InverseRelation, NormalizedField, NormalizedModule, ResolvedRef } from '../../../module/index.js'

export interface LoadedModules {
  config: ResolvedModuleConfig
  /** Sorted by name. */
  modules: NormalizedModule[]
}

/** The codes a module puts in the catalog: a read-only one has no write code; `permissions.extra` always. */
export function catalogCodes(mod: NormalizedModule): string[] {
  const extra = mod.permissions.extra.map((p) => p.code)
  return mod.readOnly ? [mod.permissions.read, ...extra] : [mod.permissions.read, mod.permissions.write, ...extra]
}

/** The URL value of the rail's launcher when `detail.defaultTab` is set (`useTabUrlSync`'s, in @telamonjs/ui). */
const NONE_TAB = 'all'

/** The id of a sub-resource's tab in the `tabs.ts` of the parent of `field`. */
export function childTabId(child: NormalizedModule, field: string): string {
  const parent = child.parents.find(x => x.field === field)?.module
  // two parents in one module would collide in its tabs.ts: the field tells them apart
  return child.parents.filter(x => x.module === parent).length > 1 ? `${child.name}-${kebabCase(field)}` : child.name
}

export const CONFIG_FILES =['telamonjs.config.ts', 'telamonjs.config.mts', 'telamonjs.config.js', 'telamonjs.config.mjs']
const DEFINITION_EXT = new Set(['.ts', '.mts', '.js', '.mjs'])
const DEFAULT_MODULES_DIR = 'telamonjs/modules'

// A definition runs against the CLI that reads it, not the app's installed copy
// (no version skew in link mode, nothing to install). `.js` once built, `.ts` under vitest.
function selfModulePath(): string {
  const js = fileURLToPath(new URL('../../../module/index.js', import.meta.url))
  return existsSync(js) ? js : js.replace(/\.js$/, '.ts')
}

export async function loadModules(appRoot: string, opts: { modulesDir?: string } = {}): Promise<LoadedModules> {
  const root = resolve(appRoot)
  // ponytail: no fs/module cache -- a CLI run loads each file once, and tests reuse paths.
  const jiti = createJiti(import.meta.url, {
    alias: { '@telamonjs/cli/module': selfModulePath() },
    fsCache: false,
    moduleCache: false,
  })
  const load = async (file: string, what: string): Promise<unknown> => {
    let mod: Record<string, unknown>
    try {
      mod = await jiti.import<Record<string, unknown>>(file)
    } catch (error) {
      throw new Error(`${relative(root, file)}: could not load: ${(error as Error).message}`)
    }
    if (!('default' in mod)) throw new Error(`${relative(root, file)}: export default ${what}({ … }) is missing`)
    return mod.default
  }

  const configFile = CONFIG_FILES.map(f => join(root, f)).find(existsSync)
  const config = resolveConfig(configFile ? await load(configFile, 'defineConfig') : {}, configFile ? relative(root, configFile) : '')
  if (opts.modulesDir) config.modulesDir = opts.modulesDir

  const dir = join(root, config.modulesDir)
  const files = existsSync(dir)
    ? readdirSync(dir)
        .filter(f => DEFINITION_EXT.has(extname(f)) && !f.endsWith('.d.ts'))
        .sort()
        .map(f => join(dir, f))
    : []

  const raw: Array<{ file: string; value: unknown }> = []
  for (const file of files) {
    raw.push({ file: relative(root, file), value: await load(file, 'defineModule') })
  }

  const known = raw.map(r => (r.value as { name?: unknown }).name).filter((n): n is string => typeof n === 'string')
  const reserved = config.presets.flatMap(p => p.reserved ?? [])
  const validators = new Map<string, NonNullable<NormalizedField['validator']>>()
  const defs = raw.map(({ file, value }) => {
    const definition = assertValidModule(expandKinds(value, config.preset.kinds, validators), { file, modules: known, reserved })
    const stem = basename(file, extname(file))
    if (definition.name !== stem) throw new Error(`${file}: name: "${definition.name}" must match the file name (${stem})`)
    for (const p of config.presets) {
      const error = p.meta?.(definition.meta ?? {}, definition)
      if (error) throw new Error(`${file}: meta: ${error} (preset ${p.name})`)
    }
    return { file, definition }
  })

  const modules = normalize(defs)
  for (const m of modules) {
    for (const u of m.unique) u.columns = config.preset.uniqueColumns(u.columns, m)
    for (const f of m.fields) {
      const validator = validators.get(`${m.name}.${f.name}`)
      if (validator) f.validator = validator
    }
  }
  return { config, modules }
}

function resolveConfig(value: unknown, file: string): ResolvedModuleConfig {
  const fail = (key: string, message: string) => new Error(`${file}: ${key}: ${message}`)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw fail('(config)', 'export default defineConfig({ … })')
  const c = value as Record<string, unknown>
  if (c.modulesDir !== undefined && (typeof c.modulesDir !== 'string' || c.modulesDir.trim() === '')) throw fail('modulesDir', 'must be a non-empty string')
  const i18n = c.i18n as { source?: unknown } | undefined
  if (i18n !== undefined && (typeof i18n !== 'object' || i18n === null)) throw fail('i18n', 'must be { source? }')
  if (i18n?.source !== undefined && typeof i18n.source !== 'string') throw fail('i18n.source', 'must be a locale, e.g. "pt-BR"')
  if (c.menu !== undefined && typeof c.menu !== 'boolean') throw fail('menu', 'must be a boolean (false: no module gets a menu entry)')
  if (c.presets !== undefined && !Array.isArray(c.presets)) throw fail('presets', 'must be an array of definePreset({ … })')
  const presets = (c.presets ?? []) as unknown[]
  presets.forEach((p, i) => assertValidPreset(p, (key, message) => fail(`presets[${i}]${key}`, message)))
  return {
    modulesDir: (c.modulesDir as string | undefined) ?? DEFAULT_MODULES_DIR,
    i18n: { source: (i18n?.source as string | undefined) ?? 'pt-BR' },
    ...(c.menu === false ? { menu: false as const } : {}),
    presets: presets as ModulePreset[],
    preset: composePresets(presets as ModulePreset[]),
  }
}

/** A name of `list.filters` that is a date range: a `date` or `datetime` field, or `createdAt` (sent as `created`). */
function dateFilter(name: string, fields: ModuleDefinition['fields']): NonNullable<NormalizedModule['list']['dateFilters']>[number] | undefined {
  if (name === 'createdAt') return { param: 'created', column: name, type: 'datetime' }
  const { type } = fields[name]
  return type === 'date' || type === 'datetime' ? { param: name, column: name, type } : undefined
}

type Displayed = { file: string; definition: ModuleDefinition; display: string; displayField?: string }

function normalize(defs: Array<{ file: string; definition: ModuleDefinition }>): NormalizedModule[] {
  // Pass 1: displays, which refs need from their parent.
  const byName = new Map<string, Displayed>()
  for (const { file, definition: d } of defs) {
    const display = d.display ?? Object.entries(d.fields).find(([, f]) => f.type === 'text')?.[0]
    if (!display) throw new Error(`${file}: display: no text field to name a row; set display to one of the fields`)
    byName.set(d.name, { file, definition: d, display })
  }
  // A ref display names the row with its parent's display, which must be a field of its own.
  for (const entry of byName.values()) {
    const f = entry.definition.fields[entry.display]
    if (f.type !== 'ref') continue
    const parent = byName.get(f.module)
    if (parent && parent.definition.fields[parent.display].type === 'ref') {
      throw new Error(`${entry.file}: display: "${entry.display}" points at ${f.module}, whose display is a ref too; name the row with another field`)
    }
    entry.displayField = parent ? parent.display : (f.display as string)
  }

  // Pass 2: fields and module defaults.
  const modules = [...byName.values()].map(({ file, definition: d, display }): NormalizedModule => {
    const refModels = Object.values(d.fields).map(f => (f.type === 'ref' ? resolveRef(f, byName).model : undefined))
    const reorder = d.list?.reorder
    const fields = Object.entries(d.fields).map(([name, f]): NormalizedField => {
      // the position of list.reorder: the server writes it, the list is drawn in its order
      const hidden = name === reorder?.field ? [...new Set([...(f.hidden ?? []), 'list', 'form'] as const)] : f.hidden ?? []
      const common = { name, column: name, optional: f.optional ?? false, hidden }
      if (f.type === 'decimal') return { ...f, ...common, precision: f.precision ?? 14, scale: f.scale ?? 2 }
      if (f.type === 'enum' && f.open) return { ...f, ...common, validator: f.open.validator }
      if (f.type !== 'ref') return { ...f, ...common }
      const ref = resolveRef(f, byName)
      // Two refs to one model, or a ref to the model itself, need a name on both sides of each relation.
      if (refModels.filter(m => m === ref.model).length > 1 || f.module === d.name) ref.relationName = `${d.model}${capitalize(name)}`
      // `ref` is the one source of the parent; drop the raw hand-written-parent keys.
      const { model: _m, client: _c, display: _d, ...rest } = f
      return { ...rest, ...common, column: `${name}Id`, ref }
    })
    const columnOf = (n: string) => fields.find(f => f.name === n)?.column ?? n
    const list = d.list ?? {}
    const parents = (d.parent === undefined ? [] : Array.isArray(d.parent) ? d.parent : [d.parent]).map((p: ModuleParent) => ({
      field: p.field,
      module: (d.fields[p.field] as RefField).module,
      ...(p.tab ? { tab: p.tab } : {}),
      standalone: p.standalone ?? true,
    }))
    const parentDef = parents.length ? byName.get(parents[0].module)?.definition : undefined
    // a sub-resource without a menu of its own looks like its parent in the dialog headers
    const icon = d.menu?.icon ?? parentDef?.menu?.icon ?? 'FileText'
    return {
      file,
      name: d.name,
      model: d.model,
      label: d.label,
      ...(d.description ? { description: d.description } : {}),
      display,
      fields,
      server: { fields: d.server?.fields ?? [] },
      unique: (d.unique ?? []).map(u => ({
        fields: u.fields,
        columns: u.fields.map(columnOf),
        message: u.message,
        ...(u.where ? { where: Object.fromEntries(Object.entries(u.where).map(([k, v]) => [columnOf(k), v as string | number | boolean | null])) } : {}),
      })),
      index: (d.index ?? []).map(cols => cols.map(columnOf)),
      list: {
        // a JSON value has no cell of its own: a column only when list.columns names it
        columns: list.columns ?? fields.filter(f => !f.hidden.includes('list') && f.type !== 'json').map(f => f.name),
        search: list.search ?? fields.filter(f => f.type === 'text').map(f => f.name),
        sort: list.sort ?? (reorder ? { by: reorder.field, order: 'asc' } : { by: 'createdAt', order: 'desc' }),
        filters: (list.filters ?? []).filter(name => !dateFilter(name, d.fields)),
        ...(list.toolbarFilters ? { toolbarFilters: list.toolbarFilters } : {}),
        ...(list.filters?.some(name => dateFilter(name, d.fields)) ? { dateFilters: list.filters.flatMap(name => dateFilter(name, d.fields) ?? []) } : {}),
        ...(list.extraFilters && Object.keys(list.extraFilters).length
          ? {
              extraFilters: Object.entries(list.extraFilters).map(([name, { label, options }]) => ({
                name,
                label,
                ...(options ? { values: Object.keys(options), options } : { values: ['true', 'false'] }),
              })),
            }
          : {}),
        ...(list.status
          ? {
              status: {
                field: list.status.field,
                column: columnOf(list.status.field),
                ...statusValues(list.status, d.fields[list.status.field]),
                groups: Object.entries(list.status.groups ?? {}).map(([id, g]) => ({ id, label: g.label, values: g.values })),
                ...(list.status.default !== undefined ? { default: list.status.default } : {}),
                more: list.status.more ?? [],
                tones: list.status.tones ?? {},
                ...(list.status.allLabel ? { allLabel: list.status.allLabel } : {}),
              },
            }
          : {}),
        ...(list.rowHref ? { rowHref: true as const } : {}),
        ...(list.footer ? { footer: list.footer } : {}),
        empty: { ...list.empty, icon: list.empty?.icon ?? icon },
        ...(reorder
          ? {
              reorder: {
                field: reorder.field,
                column: columnOf(reorder.field),
                ...(reorder.within ? { within: { field: reorder.within, column: columnOf(reorder.within) } } : {}),
              },
            }
          : {}),
      },
      ...(d.detail ? { detail: { tabs: d.detail.tabs, layout: d.detail.layout ?? 'tabs', ...(d.detail.defaultTab !== undefined ? { defaultTab: d.detail.defaultTab } : {}) } } : {}),
      ...(parents.length ? { parent: parents[0] } : {}),
      parents,
      permissions: { read: d.permissions?.read ?? `${d.name}.read`, write: d.permissions?.write ?? `${d.name}.write`, extra: d.permissions?.extra ?? [] },
      menu: d.menu ?? {},
      icon,
      color: d.color ?? parentDef?.color ?? 'blue',
      view: { stats: d.view?.stats ?? [] },
      form: { sections: d.form?.sections ?? [], ...(d.form?.tabs !== undefined ? { tabs: d.form.tabs } : {}) },
      insertOnly: d.insertOnly ?? false,
      readOnly: d.readOnly ?? false,
      ...(d.spec ? { spec: d.spec } : {}),
      own: d.own ?? [],
      meta: d.meta ?? {},
      inverse: [],
    }
  })

  // Pass 3: inverse relations on generated parents.
  const index = new Map(modules.map(m => [m.name, m]))
  for (const child of modules) {
    for (const f of child.fields) {
      if (f.type !== 'ref' || !f.ref.generated) continue
      const parent = index.get(f.ref.module)
      if (!parent) continue
      const tab = child.parents.find(p => p.field === f.name)?.tab
      if (tab && !parent.detail) {
        throw new Error(`${child.file}: parent.tab: ${parent.name} has no detail page; add detail: { tabs: [{ id: 'data', label: '…', order: 10 }] } to ${parent.file}`)
      }
      parent.inverse.push({
        name: camelCase(child.name) + (f.ref.relationName ? capitalize(f.name) : ''),
        module: child.name,
        model: child.model,
        field: f.name,
        ...(f.ref.relationName ? { relationName: f.ref.relationName } : {}),
        ...(tab ? { tab } : {}),
      })
    }
  }
  for (const m of modules) m.inverse.sort((a, b) => a.name.localeCompare(b.name))

  // detail.defaultTab names a tab of the hub: a declared one or a sub-resource's (`all` is the launcher's URL value)
  for (const m of modules) {
    const want = m.detail?.defaultTab
    if (want === undefined) continue
    const ids = [...(m.detail?.tabs ?? []).map(t => t.id), ...m.inverse.filter(i => i.tab).map(i => childTabId(index.get(i.module) as NormalizedModule, i.field))]
    if (ids.includes(NONE_TAB)) throw new Error(`${m.file}: detail.defaultTab: the tab id "${NONE_TAB}" is reserved for the "All sections" launcher (?tab=${NONE_TAB}); rename that tab`)
    if (!ids.includes(want)) throw new Error(`${m.file}: detail.defaultTab: "${want}" is not a tab of ${m.name} (expected one of: ${ids.join(', ')})`)
  }
  return modules.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * `value` with each field of a preset kind turned into its base type (the
 * kind's keys as defaults), so validation and templates see a built-in type;
 * the kind's DTO validator goes to `validators` (`<module>.<field>`).
 */
function expandKinds(value: unknown, kinds: ComposedPreset['kinds'], validators: Map<string, NonNullable<NormalizedField['validator']>>): unknown {
  const d = value as { name?: unknown; fields?: unknown }
  if (!kinds.size || typeof d !== 'object' || d === null || typeof d.fields !== 'object' || d.fields === null) return value
  const fields = Object.fromEntries(
    Object.entries(d.fields as Record<string, unknown>).map(([name, f]) => {
      const kind = typeof f === 'object' && f !== null ? kinds.get((f as { type?: string }).type ?? '') : undefined
      if (!kind) return [name, f]
      const { base, validator, ...defaults } = kind
      if (validator) validators.set(`${String(d.name)}.${name}`, validator)
      return [name, { ...defaults, ...(f as object), type: base }]
    })
  )
  return { ...d, fields }
}

/** How the web writes a parent's name that is not a text: a day, an instant, money, a decimal. */
function displayFormat(f: ModuleField | undefined): Pick<ResolvedRef, 'displayFormat'> {
  if (f?.type === 'date' || f?.type === 'datetime') return { displayFormat: { type: f.type } }
  if (f?.type === 'money') return { displayFormat: { type: f.type, ...(f.currency ? { currency: f.currency } : {}) } }
  if (f?.type === 'decimal') return { displayFormat: { type: f.type, scale: f.scale ?? 2 } }
  return {}
}

function resolveRef(f: RefField, byName: Map<string, Displayed>): ResolvedRef {
  const parent = byName.get(f.module)
  if (parent) {
    const { model, meta } = parent.definition
    const through = parent.displayField ? { displayField: parent.displayField } : {}
    // the field the text comes from: the parent's own, or the one its ref display shows
    const own = parent.definition.fields[parent.display]
    const source = own.type === 'ref' ? byName.get(own.module)?.definition : parent.definition
    const shown = parent.displayField ?? parent.display
    const labels = source?.fields[shown].type === 'enum' ? { displayOptions: `${source.name}.options.${shown}` } : displayFormat(source?.fields[shown])
    return { module: f.module, model, client: `${camelCase(f.module)}Api`, display: parent.display, ...through, ...labels, generated: true, meta: meta ?? {} }
  }
  // validateModule guarantees all three when the module has no definition.
  return { module: f.module, model: f.model as string, client: f.client as string, display: f.display as string, generated: false }
}

/** The values of the status buttons, in their order: a boolean's `'true'`/`'false'` as its labels name them, else the enum's. */
function statusValues(status: ModuleListStatus, f: ModuleField | undefined): { values: string[]; labels?: { true: string; false: string } } {
  if (f?.type === 'boolean' && status.labels) return { values: Object.keys(status.labels), labels: status.labels }
  return { values: f?.type === 'enum' ? Object.keys(f.values) : [] }
}
