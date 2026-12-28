/**
 * The web half of `telamonjs generate module` (monorepo target, design §2.7):
 * plans the REST client, `config.tsx` + the owned `config.custom.tsx`,
 * `page.tsx`, the menu entry, the detail hub (`[id]/page.tsx`, `[id]/tabs.ts`,
 * tab components) and the messages of one module into a
 * `GenerationPlan`. Nothing is written here; the command runs the plan.
 */
import { existsSync, statSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import type { Layout } from '../../../_shared/layout.js'
import { camelCase } from '../../utils/formatters.js'
import { isPerNamespace, LOCALES, mergeLocaleMessages } from '../../messages-writer.js'
import type { GenerationPlan } from '../engine.js'
import type { NormalizedModule, ResolvedModuleConfig } from '../load.js'
import {
  clientFile,
  apiVar,
  childTabLine,
  menuItemLine,
  ownTabLines,
  parentView,
  tabComponent,
  messagesBlock,
  renderClient,
  renderConfig,
  renderConfigCustom,
  renderChildTab,
  renderDataTab,
  renderDetailPage,
  renderMenuFile,
  renderOwnedTab,
  renderPage,
  renderTabs,
  TAB_ENTRY,
  TAB_IMPORT,
  type TabLine,
} from './templates.js'

export interface WebContext {
  /** The app root (where `telamonjs.config.ts` lives); generated headers name paths relative to it. */
  root: string
  /** `detectLayout(root)`: the web app and the menu file. Only `kind: 'monorepo'` is supported. */
  layout: Layout
  /** Every loaded module (`loadModules(root).modules`), for ref lookups. */
  modules: NormalizedModule[]
  /** `loadModules(root).config`: `i18n.source` is the locale that gets the definition's labels. */
  config: ResolvedModuleConfig
  /**
   * Formats a generated body before its header is hashed: the app's Prettier.
   * Omitted: the body is used as rendered (already in the template's style).
   */
  format?: (path: string, body: string) => Promise<string>
  /** The shared package's name (`@acme/shared`): the web imports `<name>/domain/<module>`. */
  sharedPackage: string
}

/** Plans the web files of `mod`; call once per module into the command's plan. */
export async function planWeb(plan: GenerationPlan, mod: NormalizedModule, ctx: WebContext): Promise<void> {
  if (ctx.layout.kind !== 'monorepo') {
    throw new Error(`${mod.file}: generate module writes the monorepo layout only for now (apps/web + apps/api)`)
  }
  const web = ctx.layout.web
  const dir = join(web, 'src/app/admin', mod.name)
  const standalone = mod.parents.every(p => p.standalone)

  const emit = async (path: string, body: string, seam?: string, owned = false) => {
    const formatted = ctx.format ? await ctx.format(path, body) : body
    // `own: ['page.tsx']`: the app took the file over, created once and left alone.
    if (owned || mod.own.includes(relative(dir, path)) || mod.own.includes(basename(path))) plan.owned(path, formatted)
    else plan.generated(path, formatted, { source: mod.file, ...(seam ? { seam } : {}) })
  }

  const preset = ctx.config.preset
  await emit(join(web, 'src/lib/api', `${clientFile(apiVar(mod))}.ts`), preset.render('web.client', mod, () => renderClient(mod, ctx.sharedPackage, preset)))
  await emit(join(dir, 'config.tsx'), preset.render('web.config', mod, () => renderConfig(mod, ctx.sharedPackage, preset)), 'config.custom.tsx')
  await emit(join(dir, 'config.custom.tsx'), preset.render('web.config.custom', mod, () => renderConfigCustom(mod)), undefined, true)
  if (standalone) {
    await emit(join(dir, 'page.tsx'), preset.render('web.page', mod, () => renderPage(mod, ctx.sharedPackage, preset)))
    if (ctx.config.menu !== false && mod.menu.entry !== false) await planMenu(plan, mod, ctx, emit)
  }
  if (mod.detail) await planDetail(plan, mod, ctx, emit)
  for (const p of mod.parents) if (p.tab) await planChildTab(plan, mod, p.field, ctx, emit)
  planMessages(plan, mod, ctx)
}

type Emit = (path: string, body: string, seam?: string, owned?: boolean) => Promise<void>

const tabsFile = (ctx: WebContext, module: string) => join(ctx.layout.web, 'src/app/admin', module, '[id]/tabs.ts')

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** The quoted `permission` literal of a generated line. */
const permissionOf = (line: string) => line.match(/\bpermission: ('(?:[^'\\]|\\.)*')/)?.[1]

/**
 * One tab into a `tabs.ts`: its import and its entry, each at its sorted place. A tab whose id the file already has is left
 * alone but for its permission: the app may have given it another component, so the generated one's import would be unused.
 * A file created before tab icons (no `icon?:` in its `DetailTab`) gets the entry without its icon: it keeps type-checking.
 */
function insertTab(plan: GenerationPlan, path: string, tab: TabLine, manual: string): void {
  const id = tab.entry.match(TAB_ENTRY)?.[1] ?? ''
  // also an entry Prettier spread over several lines
  const registered = new RegExp(`^\\s*(?:\\{ *)?id: '${escapeRegExp(id)}',`, 'm')
  if (registered.test(plan.read(path) ?? '')) {
    const permission = permissionOf(tab.entry)
    if (permission) plan.setPermission(path, registered, permission)
    return
  }
  const line = /^\s*icon\?:/m.test(plan.read(path) ?? '') ? tab : { ...tab, entry: tab.entry.replace(/ icon: '[^']*',/, '') }
  plan.insertLine(path, { item: TAB_IMPORT, line: line.import }, manual)
  plan.insertLine(path, { start: /^export const tabs\b/, end: /^\]/, item: TAB_ENTRY, line: line.entry }, manual)
}

/**
 * The detail hub: the generated page and data tab, an owned stub per other
 * declared tab, and `tabs.ts` (created once with every known tab, then only
 * lines inserted, so tabs added later and hand-written ones coexist).
 */
async function planDetail(plan: GenerationPlan, mod: NormalizedModule, ctx: WebContext, emit: Emit): Promise<void> {
  const dir = join(ctx.layout.web, 'src/app/admin', mod.name)
  const preset = ctx.config.preset
  await emit(join(dir, '[id]/page.tsx'), preset.render('web.detail', mod, () => renderDetailPage(mod)))
  for (const tab of mod.detail?.tabs ?? []) {
    const path = join(dir, '_components', `${tab.id === 'data' ? 'DataTab' : tabComponent(tab.id)}.tsx`)
    if (tab.id === 'data') await emit(path, preset.render('web.tab.data', mod, () => renderDataTab(mod)))
    else await emit(path, renderOwnedTab(mod, tab), undefined, true)
  }
  const children = mod.inverse.filter(i => i.tab).map(i => ({ child: ctx.modules.find(m => m.name === i.module) as NormalizedModule, field: i.field }))
  const lines = [...ownTabLines(mod), ...children.map(({ child, field }) => childTabLine(child, field))]
  const path = tabsFile(ctx, mod.name)
  await emit(path, preset.render('web.tabs', mod, () => renderTabs(mod, lines)), undefined, true)
  const rel = relative(ctx.root, path)
  for (const line of lines) insertTab(plan, path, line, `add \`${line.import}\` and \`${line.entry}\` to ${rel} by hand`)
}

/**
 * A sub-resource's tab component under the parent of `field`, plus its line in
 * that parent's `tabs.ts` when the file exists. A generated parent writes the
 * line itself (it knows its children), so a missing file only warns for a
 * hand-written parent.
 */
async function planChildTab(plan: GenerationPlan, mod: NormalizedModule, field: string, ctx: WebContext, emit: Emit): Promise<void> {
  const { parent, component } = parentView(mod, field)
  const generatedParent = ctx.modules.find(m => m.name === parent.module)
  await emit(
    join(ctx.layout.web, 'src/app/admin', mod.name, '_components', `${component}.tsx`),
    ctx.config.preset.render('web.tab.child', mod, () => renderChildTab(mod, field, generatedParent))
  )
  const path = tabsFile(ctx, parent.module)
  if (generatedParent && plan.read(path) === undefined) return
  const line = childTabLine(mod, field)
  insertTab(plan, path, line, `add \`${line.import}\` and \`${line.entry}\` to the ${parent.module} detail tabs by hand`)
}

async function planMenu(
  plan: GenerationPlan,
  mod: NormalizedModule,
  ctx: WebContext,
  emit: (path: string, body: string) => Promise<void>
): Promise<void> {
  const menu = ctx.layout.menu
  const folder = menu.replace(/\.ts$/, '')
  const rel = relative(ctx.root, menu)

  // One file per module plus an import and a spread line in the menu root.
  if (existsSync(folder) && statSync(folder).isDirectory()) {
    const name = camelCase(mod.name)
    const text = plan.read(menu) ?? ''
    if (!/^import \{ \w+ \} from '\.\/menu\/[\w-]+'$/m.test(text) || !/^\s*\.\.\.\w+,\s*$/m.test(text)) {
      plan.warnings.push(`${rel}: add \`import { ${name} } from './menu/${mod.name}'\` and \`...${name},\` to the menu by hand`)
    } else {
      plan.insertLine(menu, { item: /^import \{ (\w+) \} from '\.\/menu\/[\w-]+'$/, line: `import { ${name} } from './menu/${mod.name}'` }, '')
      plan.insertLine(menu, { item: /^\s*\.\.\.(\w+),\s*$/, line: `...${name},` }, '')
    }
    await emit(join(folder, `${mod.name}.ts`), ctx.config.preset.render('web.menu', mod, () => renderMenuFile(mod)))
    return
  }

  // Single file: a one-line item in the group's children, or at the top level.
  // An entry already there (also one Prettier spread over several lines) is left alone but for its permission.
  if (plan.read(menu)?.includes(`href: '/admin/${mod.name}'`)) {
    return plan.setPermission(menu, new RegExp(`\\bhref: '/admin/${escapeRegExp(mod.name)}'`), permissionOf(menuItemLine(mod)) as string)
  }
  const group = mod.menu.group
  plan.insertLine(
    menu,
    {
      start: group ? new RegExp(`^\\s*id: '${escapeRegExp(group)}',`) : /^export const menuConfig\b/,
      end: group ? /^\s*\],?\s*$/ : /^\]/,
      item: /^\s*\{ id: '([^']+)', type: 'single'/,
      line: menuItemLine(mod),
    },
    group
      ? `no menu group with id '${group}'; add ${menuItemLine(mod)} to the menu by hand`
      : `no \`export const menuConfig\` array; add ${menuItemLine(mod)} to the menu by hand`
  )
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Sets every leaf of `target` that `source` also has to the source's value, in place; true when one changed. */
function overwriteExisting(target: Record<string, unknown>, source: Record<string, unknown>): boolean {
  let changed = false
  for (const [k, v] of Object.entries(source)) {
    // Own keys only, never the prototype chain: a message JSON could carry `__proto__`
    if (k === '__proto__' || k === 'constructor' || k === 'prototype' || !Object.prototype.hasOwnProperty.call(target, k)) continue
    if (isRecord(v) && isRecord(target[k])) changed = overwriteExisting(target[k] as Record<string, unknown>, v) || changed
    else if (!isRecord(v) && target[k] !== v) {
      target[k] = v
      changed = true
    }
  }
  return changed
}

/**
 * In `target` (another locale), the values still equal to the previous source
 * text (`before`) take the new one: an untranslated copy follows the source, a
 * translation (any other value) stays.
 */
function followSource(target: Record<string, unknown>, before: Record<string, unknown>, block: Record<string, unknown>): boolean {
  let changed = false
  for (const [k, v] of Object.entries(block)) {
    if (isRecord(v) && isRecord(target[k]) && isRecord(before[k])) {
      changed = followSource(target[k] as Record<string, unknown>, before[k] as Record<string, unknown>, v) || changed
    } else if (!isRecord(v) && target[k] === before[k] && target[k] !== undefined && target[k] !== v) {
      target[k] = v
      changed = true
    }
  }
  return changed
}

/**
 * The module's namespace in every locale the app has. The source locale follows
 * the definition (a changed label is rewritten in place); the other locales get
 * missing keys as a copy of the source text that `i18n-untranslated` flags until
 * someone translates it, and a copy follows a changed source text. A translated
 * value is never touched. Keys of removed fields are left alone.
 */
function planMessages(plan: GenerationPlan, mod: NormalizedModule, ctx: WebContext): void {
  const dir = join(ctx.layout.web, 'messages')
  if (!existsSync(dir)) {
    plan.warnings.push(`${relative(ctx.root, dir)} is missing: the ${mod.name} messages were not written`)
    return
  }
  const source = ctx.config.i18n.source
  const block = messagesBlock(mod)
  const perNamespace = isPerNamespace(dir)
  const scopeOf = (data: Record<string, unknown>) => (perNamespace ? data : data[mod.name])
  // the source text before this run: what an untranslated copy still equals
  const sourceText = plan.read(perNamespace ? join(dir, source, `${mod.name}.json`) : join(dir, `${source}.json`))
  const before = sourceText === undefined ? undefined : scopeOf(JSON.parse(sourceText) as Record<string, unknown>)
  for (const locale of [source, ...LOCALES.filter(l => l !== source)]) {
    const updated = new Map<string, string>()
    const read = (path: string) => {
      const text = plan.read(path)
      if (text === undefined) return text
      const data = JSON.parse(text) as Record<string, unknown>
      const scope = scopeOf(data)
      const changed =
        locale === source ? isRecord(scope) && overwriteExisting(scope, block) : isRecord(scope) && isRecord(before) && followSource(scope, before, block)
      if (!changed) return text
      const next = `${JSON.stringify(data, null, 2)}\n`
      updated.set(path, next)
      return next
    }
    const writes = mergeLocaleMessages(dir, locale, { [mod.name]: block }, read)
    for (const [path, content] of writes) plan.write(path, content)
    for (const [path, content] of updated) if (!writes.some(([p]) => p === path)) plan.write(path, content)
  }
}
