/**
 * Plans the API slice of one module in a monorepo: the Prisma model, the Nest
 * module under `apps/api/src/modules/<name>/`, the permission catalog lines
 * and the `AppModule` registration.
 */
import { existsSync, readdirSync } from 'node:fs'
import { basename, join, relative, resolve } from 'node:path'
import { withoutCaseMode } from '../../../../utils/database-provider.js'
import { isMysql, schemaFolder } from '../../../_shared/layout.js'
import type { Layout } from '../../../_shared/layout.js'
import { inverseRegion, withInverseRegion, type GenerationPlan } from '../engine.js'
import type { Formatter } from '../format.js'
import type { SharedLine } from '../../../../module/index.js'
import { catalogCodes, type NormalizedModule } from '../load.js'
import { NO_PRESET, type ComposedPreset } from '../presets.js'
import { controllerFile, dtoFile, indexFile, nestNames, ownedModuleFile, ownedServiceFile, serviceBaseFile } from './nest.js'
import { camelCase } from '../../utils/formatters.js'
import { inverseLine, inverseLineFor, prismaModel } from './prisma.js'
import { closure, harnessFile, ownedSpecFile, specFile } from './spec.js'

export interface ApiContext {
  root: string
  layout: Layout
  format: Formatter
  /** The app's presets, composed (`loadModules(root).config.preset`). */
  preset?: ComposedPreset
  /** The shared package's name (`@acme/shared`): the DTOs import `<name>/domain/<module>`. */
  sharedPackage: string
  /** Every definition of the app: the spec creates parents and children through their bodies. */
  modules?: NormalizedModule[]
}

const PERMISSION_ITEM = /^\s*\{ code: '([^']+)'/
const MODULE_IMPORT = /^import \{ (\w+Module) \} from '\.\/modules\//
const MODULE_ENTRY = /^\s*(\w+Module),\s*$/

/**
 * The generated spec of `mod`. It builds rows of other modules too (its parents and
 * children, see `closure`), so generating those modules plans it again (`specsOf`).
 */
export async function planSpec(plan: GenerationPlan, mod: NormalizedModule, ctx: ApiContext): Promise<void> {
  const preset = ctx.preset ?? NO_PRESET
  const file = `generated/${mod.name}.int.spec.ts`
  const path = join(ctx.root, 'apps/api/src/modules', mod.name, file)
  const body = await ctx.format(path, preset.render('api.spec', mod, () => specFile(mod, ctx.modules ?? [mod], ctx.sharedPackage, preset)))
  // `own: ['<name>.int.spec.ts']`: the app took the file over, created once and left alone
  if (mod.own.includes(file) || mod.own.includes(basename(file))) plan.owned(path, body)
  else plan.generated(path, body, { source: mod.file, seam: `${mod.name}.spec.ts` })
}

/** The modules besides `selected` whose specs build rows of one of them: their specs follow a change there. */
export function specsOf(selected: NormalizedModule[], modules: NormalizedModule[]): NormalizedModule[] {
  const names = new Set(selected.map((m) => m.name))
  return modules.filter((m) => !names.has(m.name) && closure(m, modules).some((c) => names.has(c.name)))
}

export async function planApi(plan: GenerationPlan, mod: NormalizedModule, ctx: ApiContext): Promise<void> {
  const { root, layout, format } = ctx
  const preset = ctx.preset ?? NO_PRESET
  const header = { source: mod.file }
  const inverse = planPrisma(plan, mod, layout, root, preset)

  // Nest module: generated files, then the owned seams
  const dir = join(root, 'apps/api/src/modules', mod.name)
  const render = (id: Parameters<ComposedPreset['render']>[0], builtin: () => string) => preset.render(id, mod, builtin)
  const generated: Array<[string, string]> = [
    [`generated/${mod.name}.dto.ts`, render('api.dto', () => dtoFile(mod, ctx.sharedPackage, preset))],
    [`generated/${mod.name}.controller.ts`, render('api.controller', () => controllerFile(mod, preset))],
    [
      `generated/${mod.name}.service.base.ts`,
      render('api.service.base', () => {
        const base = serviceBaseFile(mod, ctx.sharedPackage, preset)
        return isMysql(layout.prismaDir) ? withoutCaseMode(base) : base
      }),
    ],
    ['generated/index.ts', render('api.index', () => indexFile(mod))],
  ]
  await planSpec(plan, mod, ctx)
  for (const [file, body] of generated) {
    const path = join(dir, file)
    const owner = file.includes('service.base') ? `${mod.name}.service.ts` : file.endsWith('.int.spec.ts') ? `${mod.name}.spec.ts` : `${mod.name}.module.ts`
    // `own: ['<name>.int.spec.ts']`: the app took the file over, created once and left alone
    if (mod.own.includes(file) || mod.own.includes(basename(file))) plan.owned(path, await format(path, body))
    else plan.generated(path, await format(path, body), { ...header, seam: owner })
  }
  for (const [file, body] of [
    [`${mod.name}.service.ts`, render('api.service', () => ownedServiceFile(mod))],
    [`${mod.name}.module.ts`, render('api.module', () => ownedModuleFile(mod))],
    [`${mod.name}.spec.ts`, ownedSpecFile(mod)],
  ] as const) {
    const path = join(dir, file)
    plan.owned(path, await format(path, body))
  }
  // the harness of every spec, once per app
  const harness = join(root, 'apps/api/test/int-harness.ts')
  if (!plan.files.has(harness) && !plan.kept.includes(relative(root, harness))) plan.owned(harness, await format(harness, harnessFile()))

  // Shared files: one sorted line each, an existing key left alone; presets may replace them
  const shared = preset.sharedLines(mod, builtinSharedLines(mod, layout, root))
  for (const { path, manual, id: _id, ...options } of shared) {
    plan.insertLine(resolve(root, path), options, manual ?? `add ${options.line}`)
  }
  // A default code (`<name>.read` / `.write`) no module uses any more, after `permissions` or
  // `readOnly` changed: the insert above never removes it, so drop its catalog line here
  const used = new Set((ctx.modules ?? [mod]).flatMap(catalogCodes))
  const stale = [`${mod.name}.read`, `${mod.name}.write`].filter((code) => !used.has(code))
  const rbac = resolve(root, layout.rbac)
  const catalog = plan.read(rbac)
  if (catalog !== undefined && stale.length) {
    plan.write(rbac, catalog.split('\n').filter((l) => !stale.includes(l.match(PERMISSION_ITEM)?.[1] ?? '')).join('\n'))
  }

  // A hand-written model the schema files do not show: warn only when no schema file
  // (nested ones included) nor shared-line target has the line, e.g. one a preset inserted
  if (inverse.length) {
    const files = [...prismaFiles(layout.prismaDir), ...shared.map((l) => resolve(root, l.path))]
    for (const { model, line, of } of inverse) {
      const [name, type] = line.split(' ')
      const field = new RegExp(`^\\s*${name}\\s+${type.replace(/[[\]]/g, '\\$&')}(\\s|$)`)
      // the field inside `model <model> { … }`: a generated parent may have one of the same name
      const has = (text: string) => new RegExp(`^model\\s+${model}\\s*\\{\\n((?:(?!\\}).*\\n)*)`, 'm').exec(text)?.[1].split('\n').some((l) => field.test(l))
      if (!files.some((p) => has(plan.read(p) ?? ''))) {
        plan.warnings.push(`model ${model} was not found: add ${line} to it (the other side of ${of})`)
      }
    }
  }
}

/** Every `.prisma` file under `dir`, nested folders included. */
function prismaFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  return (readdirSync(dir, { recursive: true, encoding: 'utf-8' }) as string[]).filter((f) => f.endsWith('.prisma')).map((f) => join(dir, f))
}

/** The built-in shared lines of a module: the catalog (`permissions`) and `AppModule`. */
function builtinSharedLines(mod: NormalizedModule, layout: Layout, root: string): SharedLine[] {
  // Goes inside a single-quoted TS string: escape the backslash first, then the quote
  const category = mod.label.other.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  const words = mod.name.replace(/-/g, ' ')
  const permissions = [
    { code: mod.permissions.read, description: `View ${words}` },
    // read-only: nothing is written through the API, so there is no write code
    ...(mod.readOnly ? [] : [{ code: mod.permissions.write, description: mod.insertOnly ? `Create ${words}` : `Create, edit and delete ${words}` }]),
    ...mod.permissions.extra,
  ]
  const appModule = join(root, 'apps/api/src/app.module.ts')
  const { module: className } = nestNames(mod)
  return [
    ...permissions.map((p): SharedLine => {
      const line = `{ code: '${p.code}', category: '${category}', description: '${p.description}' },`
      return { id: 'permissions', path: layout.rbac, start: /export const PERMISSIONS[^=]*=\s*\[/, end: /^\s*\]/, item: PERMISSION_ITEM, line, manual: `add to PERMISSIONS: ${line}` }
    }),
    {
      id: 'app-module.import',
      path: appModule,
      item: MODULE_IMPORT,
      line: `import { ${className} } from './modules/${mod.name}/${mod.name}.module'`,
      manual: `import ${className} from './modules/${mod.name}/${mod.name}.module'`,
    },
    {
      id: 'app-module.entry',
      path: appModule,
      start: /^\s*imports:\s*\[/,
      end: /^ {0,2}\],?\s*$/,
      item: MODULE_ENTRY,
      line: `${className},`,
      manual: `add ${className} to the imports of AppModule`,
    },
  ]
}

/**
 * The model: its own file in a schema folder, or a marked block in schema.prisma.
 * Returns the inverse lines whose hand-written model was not found, for the caller to warn.
 */
function planPrisma(plan: GenerationPlan, mod: NormalizedModule, layout: Layout, root: string, preset: ComposedPreset): Array<{ model: string; line: string; of: string }> {
  const header = { source: mod.file }
  const folder = schemaFolder(layout.prismaDir)
  const schemaPath = join(layout.prismaDir, 'schema.prisma')
  const ownPath = folder ? join(folder, `${mod.name}.prisma`) : schemaPath
  const own = plan.read(ownPath)
  const ownText = folder ? own : blockOf(own, mod.name)

  // Every schema source but this module's own model, to find a hand-written one in the way
  const others = folder
    ? readdirSync(folder)
        .filter((f) => f.endsWith('.prisma') && f !== `${mod.name}.prisma`)
        .map((f) => [join(folder, f), plan.read(join(folder, f)) ?? ''] as const)
    : [[schemaPath, ownText === undefined ? (own ?? '') : (own ?? '').replace(ownText, '')] as const]
  const clash = others.find(([, text]) => new RegExp(`^model\\s+${mod.model}\\s*\\{`, 'm').test(text))
  if (clash) plan.refused.push({ path: relative(root, clash[0]), reason: 'foreign' })

  const body = withInverseRegion(preset.render('prisma.model', mod, () => prismaModel(mod, preset, isMysql(layout.prismaDir))), inverseRegion(ownText))
  if (folder) plan.generated(ownPath, body, header)
  else if (existsSync(schemaPath) || own !== undefined) plan.generatedBlock(schemaPath, mod.name, body, header)
  else plan.warnings.push(`${relative(root, layout.prismaDir)} has no schema.prisma nor schema/ folder: model ${mod.model} was not written`)

  // A hand-written model gets the other side of each ref to it, and of each relation a preset adds to it
  const inverse = [
    ...mod.fields.flatMap((f) => (f.type === 'ref' && !f.ref.generated ? [{ model: f.ref.model, line: inverseLineFor(mod, f), of: `${mod.model}.${f.name}` }] : [])),
    ...preset.inverse(mod).map((i) => ({ model: i.model, line: inverseLine(mod, i.name ?? camelCase(mod.name), i.relationName), of: `a relation of ${mod.model}` })),
  ]
  const schemaFiles = folder ? readdirSync(folder).filter((f) => f.endsWith('.prisma')).map((f) => join(folder, f)) : [schemaPath]
  // a partial unique (`where:`) is a preview feature of Prisma 7: the app enables it once
  if (mod.unique.some((u) => u.where)) {
    const texts = schemaFiles.map((p) => [p, plan.read(p) ?? ''] as const)
    if (!texts.some(([, t]) => /previewFeatures\s*=\s*\[[^\]]*"partialIndexes"/.test(t))) {
      const generator = texts.find(([, t]) => /^generator\s+\w+\s*\{/m.test(t))?.[0] ?? schemaPath
      plan.warnings.push(`${relative(root, generator)}: add "partialIndexes" to previewFeatures of the generator block: unique.where of ${mod.name} needs it (prisma validate refuses where: without it)`)
    }
  }
  const missing: typeof inverse = []
  for (const entry of inverse) {
    const start = new RegExp(`^model\\s+${entry.model}\\s*\\{`)
    const path = schemaFiles.find((p) => (plan.read(p) ?? '').split('\n').some((l) => start.test(l)))
    if (!path) missing.push(entry)
    // ponytail: placed among the fields by name, left unaligned; prisma format aligns it
    else plan.insertLine(path, { start, end: /^\}/, item: /^\s*(\w+)\s+\w/, line: entry.line }, `add to model ${entry.model}: ${entry.line}`)
  }
  return missing
}

/** The text between `// telamonjs:module:<id>` and its end marker, or undefined. */
function blockOf(text: string | undefined, id: string): string | undefined {
  if (text === undefined) return undefined
  const begin = `// telamonjs:module:${id}\n`
  const start = text.indexOf(begin)
  const stop = text.indexOf(`// telamonjs:module:${id}:end`, start)
  return start === -1 || stop === -1 ? undefined : text.slice(start, stop)
}
