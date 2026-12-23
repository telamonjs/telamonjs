/**
 * The client-safe domain file of a module (design §5):
 * `packages/shared/src/domain/<name>.ts`, with the enum value lists, the wire
 * type and the limits of the definition and **no imports at all**, so browser
 * code can import it without pulling Prisma or Node built-ins. The API DTOs
 * validate against its lists; the web client re-exports its wire type and the
 * selects map its lists to `msg('<module>.options.<field>.<value>')`.
 *
 * Apps import it through the shared package's `./domain/*` subpath:
 * `import { COMMUNITY_KIND } from '@acme/shared/domain/communities'`.
 */
import { join, relative } from 'node:path'
import { capitalize } from '../utils/formatters.js'
import { enumConst } from './api/names.js'
import type { GenerationPlan } from './engine.js'
import type { Formatter } from './format.js'
import type { NormalizedField, NormalizedModule } from './load.js'
import { NO_PRESET, type ComposedPreset } from './presets.js'

type EnumField = Extract<NormalizedField, { type: 'enum' }>

/** The `exports` entry of the shared package that serves the domain files. */
export const DOMAIN_EXPORT = { key: './domain/*', target: './dist/domain/*.js' }

const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
/** An object key, quoted only when it is not an identifier. */
const key = (s: string) => (/^[A-Za-z_$][\w$]*$/.test(s) ? s : q(s))

/** `@acme/shared` + `communities` → `@acme/shared/domain/communities`. */
export const domainImport = (sharedPackage: string, mod: NormalizedModule) => `${sharedPackage}/domain/${mod.name}`

/** `Community` + `kind` → `CommunityKind`, the type of an enum's values. */
export const enumType = (mod: NormalizedModule, field: string) => `${mod.model}${capitalize(field)}`

/** `Community` → `COMMUNITY_LIMITS`. */
export const limitsConst = (mod: NormalizedModule) => enumConst(mod.model, 'limits')

/** The enum fields of `fields`. */
export const enums = (fields: NormalizedField[]) => fields.filter((f): f is EnumField => f.type === 'enum')
/** The ones whose values are all in the definition: what checks or offers the list. */
export const closedEnums = (fields: NormalizedField[]) => enums(fields).filter((f) => !f.open)

function wireType(f: NormalizedField, mod: NormalizedModule): string {
  switch (f.type) {
    case 'boolean':
      return 'boolean'
    case 'int':
    case 'decimal':
    case 'money':
    case 'coordinate':
      return 'number'
    case 'enum':
      return f.multiple ? `${enumType(mod, f.name)}[]` : enumType(mod, f.name)
    case 'json':
      return 'unknown'
    default:
      return 'string'
  }
}

/** `min: 0, max: 10` of the bounds a definition sets, or ''. */
const range = (f: { min?: number; max?: number }) =>
  [f.min === undefined ? '' : `min: ${f.min}`, f.max === undefined ? '' : `max: ${f.max}`].filter(Boolean).join(', ')

/** A field that can be null on the wire: a JSON value is `unknown` already, a list is empty instead. */
export const nullable = (f: NormalizedField) => f.optional && f.type !== 'json' && !(f.type === 'enum' && f.multiple)

/** The checks a client can show before the API refuses a value. */
function limits(f: NormalizedField): string | undefined {
  switch (f.type) {
    case 'text':
      return f.maxLength === undefined ? undefined : `{ maxLength: ${f.maxLength} }`
    case 'int':
    case 'money':
      return range(f) ? `{ ${range(f)} }` : undefined
    case 'decimal':
      return `{ precision: ${f.precision}, scale: ${f.scale}${range(f) ? `, ${range(f)}` : ''} }`
    case 'coordinate':
      return f.axis === 'lat' ? '{ min: -90, max: 90 }' : '{ min: -180, max: 180 }'
    default:
      return undefined
  }
}

export function domainFile(mod: NormalizedModule): string {
  const lists = enums(mod.fields).map((f) =>
    f.open
      ? `/** The values the app ships with; others are created in the app. */
export const ${enumConst(mod.model, f.name)}: readonly string[] = [${Object.keys(f.values).map(q).join(', ')}]
export type ${enumType(mod, f.name)} = string
`
      : `export const ${enumConst(mod.model, f.name)} = [${Object.keys(f.values).map(q).join(', ')}] as const
export type ${enumType(mod, f.name)} = (typeof ${enumConst(mod.model, f.name)})[number]
`
  )
  // status buttons: the groups of values, shared by the API (expands `?status=<group>`) and the web (sums the counts)
  const status = mod.list.status
  const groups = status?.groups.length
    ? `\nexport const ${enumConst(mod.model, `${status.field}Groups`)} = {\n${status.groups
        .map((g) => `  ${key(g.id)}: [${g.values.map(q).join(', ')}],`)
        .join('\n')}\n} as const\n`
    : ''
  const orNull = (f: NormalizedField) => (nullable(f) ? ' | null' : '')
  const props = mod.fields.flatMap((f) => {
    const own = `  ${f.column}: ${wireType(f, mod)}${orNull(f)}`
    // List and detail rows carry the parent's display field (design §2.3).
    if (f.type !== 'ref') return [own]
    // a parent named by a ref (a join module) shows that ref's parent
    const shown = f.ref.displayField ? `{ ${key(f.ref.displayField)}: string }` : 'string'
    return [own, `  ${f.name}: { ${key(f.ref.display)}: ${shown} }${orNull(f)}`]
  })
  const limited = mod.fields.flatMap((f) => {
    const l = limits(f)
    return l ? [`  ${f.column}: ${l},`] : []
  })
  return `/**
 * ${mod.label.other}: what the browser and the API share. No imports, ever:
 * client components import this file, and an import here could pull Prisma
 * or Node built-ins into the browser bundle.
 */
${lists.map((l) => `\n${l}`).join('')}${groups}
/** A row as the API answers it (dates as 'YYYY-MM-DD', decimals as numbers). */
export interface ${mod.model} {
  id: string
${props.join('\n')}
}
${limited.length ? `\n/** Limits the API enforces, for hand-written client checks. */\nexport const ${limitsConst(mod)} = {\n${limited.join('\n')}\n} as const\n` : ''}`
}

/** Plans `packages/shared/src/domain/<name>.ts`. */
export async function planDomain(
  plan: GenerationPlan,
  mod: NormalizedModule,
  ctx: { root: string; format?: Formatter; preset?: ComposedPreset }
): Promise<void> {
  const path = join(ctx.root, 'packages/shared/src/domain', `${mod.name}.ts`)
  const body = (ctx.preset ?? NO_PRESET).render('domain', mod, () => domainFile(mod))
  plan.generated(path, ctx.format ? await ctx.format(path, body) : body, { source: mod.file })
}

/**
 * The shared package's `"./domain/*"` export: inserted as the last entry of
 * its `exports` map when missing. Without an `exports` map (every deep path
 * resolves as is) it only warns: adding one would hide the app's other deep
 * imports.
 */
export function planDomainExport(plan: GenerationPlan, root: string): void {
  const path = join(root, 'packages/shared/package.json')
  const text = plan.read(path) ?? ''
  const line = `"${DOMAIN_EXPORT.key}": "${DOMAIN_EXPORT.target}"`
  let exports: unknown
  try {
    exports = (JSON.parse(text) as { exports?: unknown }).exports
  } catch {
    exports = undefined
  }
  if (exports && typeof exports === 'object' && DOMAIN_EXPORT.key in exports) return
  const block = text.match(/("exports"\s*:\s*\{)([^{}]*?)(\s*\})/)
  if (!exports || !block) {
    plan.warnings.push(`${relative(root, path)}: add ${line} to "exports" so the apps can import the domain files`)
    return
  }
  const [whole, open, entries, close] = block
  const indent = entries.match(/\n([ \t]*)"/)?.[1] ?? '    '
  plan.write(path, text.replace(whole, `${open}${entries}${entries.trim() ? ',' : ''}\n${indent}${line}${close}`))
}
