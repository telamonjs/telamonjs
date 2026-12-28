/**
 * Web templates of `telamonjs generate module` (monorepo target): the REST
 * client, the `CrudConfig` (`config.tsx` + the owned `config.custom.tsx`), the
 * list page and the menu entry. Pure functions of a normalized module; the
 * output follows the template's Prettier style and passes `telamonjs lint`.
 *
 * Text is never a literal: labels are `msg('<module>.fields.<field>')`, enum
 * labels `msg('<module>.options.<field>.<value>')` (both written to the
 * messages by `messagesBlock`), chrome text comes from the library's own
 * `telamonjs.*` messages.
 */
import type { ModuleOpenEnum } from '../../../../module/index.js'
import { childTabId, type NormalizedField, type NormalizedModule } from '../load.js'
import { camelCase, capitalize, kebabCase, lowerFirst } from '../../utils/formatters.js'
import { NO_PRESET, slot, type ComposedPreset } from '../presets.js'
import { closedEnums, domainImport } from '../domain.js'
import { enumConst } from '../api/names.js'
import { INT4_MAX, INT4_MIN, isList } from '../api/nest.js'

type RefNormalizedField = Extract<NormalizedField, { type: 'ref' }>

/** A single-quoted TS string literal. */
const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

export const apiVar = (mod: NormalizedModule) => `${camelCase(mod.name)}Api`
export const configVar = (mod: NormalizedModule) => `${camelCase(mod.name)}Config`
const formDataType = (mod: NormalizedModule) => `${mod.model}FormData`
/** `territoriesApi` → `territories-client`, `usuariosApi` → `usuarios-client` (the template's naming). */
export const clientFile = (client: string) => `${kebabCase(client.replace(/Api$/, ''))}-client`
/** The options loader exported by config.tsx for a parent: `territoriesOptions`. */
const optionsVar = (ref: RefNormalizedField['ref']) => `${lowerFirst(ref.client.replace(/Api$/, ''))}Options`

/** The parent's display as a property path: `name`, or `task.title` when the parent is named by a ref. */
const displayPath = (ref: RefNormalizedField['ref']) => (ref.displayField ? `${ref.display}.${ref.displayField}` : ref.display)

/** The parent's display read from `v` (`row.shift.period`). */
const refPath = (f: RefNormalizedField, v: string) => `${v}.${f.name}${f.optional ? '?.' : '.'}${displayPath(f.ref)}`
/** The parent's name depends on the app's language: an `I18nText`, not a string. */
const isTranslated = (ref: RefNormalizedField['ref']) => !!(ref.displayOptions || ref.displayFormat)

/** A day, an instant, money or a decimal: its text depends on the app's language. */
type Formatted = NonNullable<RefNormalizedField['ref']['displayFormat']>
/** The format of what a field shows: its own value, or its parent's name. */
const formatOf = (f: NormalizedField): Formatted | undefined => {
  if (f.type === 'ref') return f.ref.displayFormat
  return f.type === 'date' || f.type === 'datetime' || f.type === 'money' || f.type === 'decimal' ? f : undefined
}
/** `v` in the app's language, by `format` (`useFormat()`, in a component) or `fmtText` (a text slot of the config). */
const formatted = (f: Formatted, v: string, by: 'format' | 'fmtText'): string => {
  switch (f.type) {
    case 'date':
      // a calendar day: no time zone applied, so it never shifts
      return `${by}.civilDate(${v})`
    case 'datetime':
      return `${by}.dateTime(${v})`
    case 'money':
      return `${by}.currency(${v} / 100${f.currency ? `, ${q(f.currency)}` : ''})`
    case 'decimal':
      return `${by}.number(${v}, { minimumFractionDigits: ${f.scale}, maximumFractionDigits: ${f.scale} })`
  }
}
/** `v` in a list cell, by the cell components of config.tsx. */
const formattedCell = (f: Formatted, v: string): string => {
  switch (f.type) {
    case 'date':
      return `<DayCell value={${v}} />`
    case 'datetime':
      return `<DateTimeCell value={${v}} />`
    case 'money':
      return `<MoneyCell cents={${v}}${f.currency ? ` currency=${q(f.currency)}` : ''} />`
    case 'decimal':
      return `<DecimalCell value={${v}} scale={${f.scale}} />`
  }
}

/**
 * The parent's name at `path`, for a text slot (`slot`), a component with `format` (`view`) or a list cell (`cell`):
 * an enum's label, a value in the app's language, or undefined for a plain text, read as it is. `empty` when the
 * parent (an optional ref) or its display is missing.
 */
const refText = (ref: RefNormalizedField['ref'], path: string, empty: string, as: 'slot' | 'view' | 'cell'): string | undefined => {
  if (ref.displayOptions) {
    const k = `\`${ref.displayOptions}.\${${path}}\``
    return `${path} ? ${as === 'slot' ? `msg(${k})` : `<Msg k={${k}} />`} : ${empty}`
  }
  const f = ref.displayFormat
  if (!f) return undefined
  // a parent's decimal arrives as a string; 0 is a value, so only a missing one is empty
  const v = f.type === 'money' || f.type === 'decimal' ? `Number(${path})` : path
  return `${path} == null ? ${empty} : ${as === 'cell' ? formattedCell(f, v) : formatted(f, v, as === 'slot' ? 'fmtText' : 'format')}`
}

const fieldMsg = (mod: NormalizedModule, f: NormalizedField) => `msg(${q(`${mod.name}.fields.${f.name}`)})`
const refs = (fields: NormalizedField[]) => fields.filter((f): f is RefNormalizedField => f.type === 'ref')
/** One entry per parent client, in first-use order. */
const parents = (fields: NormalizedField[]) => [...new Map(refs(fields).map(f => [f.ref.client, f.ref])).values()]
const field = (mod: NormalizedModule, name: string) => mod.fields.find(f => f.name === name) as NormalizedField
/** The select options of a filter over a boolean. */
const FLAG_OPTIONS = ['true', 'false'].map(v => `{ value: ${q(v)}, label: msg(${q(`telamonjs.common.${v === 'true' ? 'yes' : 'no'}`)}) },`)
/** The select options of an enum: the domain file's list, each value with its message. */
const enumOptions = (mod: NormalizedModule, f: NormalizedField) =>
  `${enumConst(mod.model, f.name)}.map((value) => ({ value, label: msg(\`${mod.name}.options.${f.name}.\${value}\`) }))`
/** The options loaders config.tsx exports for an open enum: the form's, and the filter's when it has its own. */
const fieldLoader = (f: NormalizedField) => `${f.name}FieldLoader`
const filterLoader = (f: OpenEnumField) => (f.open.filterOptions ? `${f.name}FilterLoader` : fieldLoader(f))
type OpenEnumField = Extract<NormalizedField, { type: 'enum' }> & { open: ModuleOpenEnum }
const isOpen = (f: NormalizedField): f is OpenEnumField => f.type === 'enum' && !!f.open
/** The import of the enum lists `fields` use from the module's domain file, or ''. */
const enumImport = (mod: NormalizedModule, fields: NormalizedField[], sharedPackage: string) => {
  const lists = closedEnums(fields).map(f => enumConst(mod.model, f.name))
  return lists.length ? `import { ${lists.join(', ')} } from ${q(domainImport(sharedPackage, mod))}\n` : ''
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

/**
 * A definition's text as a message that renders it as written: braces and `<` are
 * syntax in ICU, and one bad message shows its key on screen. `plural`: inside a
 * plural branch, where `#` is the count.
 */
export function icuText(text: string, plural = false): string {
  if (!(plural ? /[{}<#]|''/ : /[{}<]|''/).test(text)) return text
  return text.replace(/'/g, "''").replace(plural ? /[{}<>#]+/g : /[{}<>]+/g, "'$&'")
}

/** `icuText` on every string of a block. */
const icuTexts = (value: unknown): unknown =>
  typeof value === 'string'
    ? icuText(value)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, icuTexts(v)]))
      : value

/** The module's namespace in the source locale: every text the web templates reference. */
export function messagesBlock(mod: NormalizedModule): Record<string, unknown> {
  const lower = (s: string) => s.charAt(0).toLocaleLowerCase() + s.slice(1)
  const fields = Object.fromEntries(mod.fields.map(f => [f.name, f.label]))
  const descriptions = Object.fromEntries(mod.fields.flatMap(f => (f.description ? [[f.name, f.description]] : [])))
  const placeholders = Object.fromEntries(mod.fields.flatMap(f => (f.placeholder ? [[f.name, f.placeholder]] : [])))
  // a section's key is its first field (a field is in one section only)
  const sections = Object.fromEntries(
    mod.form.sections.map(s => [s.fields[0], { label: s.label, ...(s.description ? { description: s.description } : {}) }])
  )
  const extras = mod.list.extraFilters ?? []
  // a boolean status names its two values too (`list.status.labels`)
  const status = mod.list.status
  const options = Object.fromEntries([
    ...mod.fields.flatMap(f => (f.type === 'enum' ? [[f.name, f.values]] : [])),
    ...(status?.labels ? [[status.field, status.labels]] : []),
    ...extras.flatMap(f => (f.options ? [[f.name, f.options]] : [])),
  ])
  const noun = mod.label.counter ?? { one: lower(mod.label.one), other: lower(mod.label.other) }
  const one = icuText(noun.one, true)
  const other = icuText(noun.other, true)
  const texts = {
    title: mod.label.other,
    one: mod.label.one,
    ...(mod.label.new ? { new: mod.label.new } : {}),
    ...(mod.description ? { description: mod.description } : {}),
    counter: '',
    fields,
    ...(Object.keys(descriptions).length ? { descriptions } : {}),
    ...(Object.keys(placeholders).length ? { placeholders } : {}),
    ...(Object.keys(sections).length ? { sections } : {}),
    ...(Object.keys(options).length ? { options } : {}),
    ...(extras.length ? { filters: Object.fromEntries(extras.map(f => [f.name, f.label])) } : {}),
    ...(status?.groups.length || status?.allLabel
      ? // `all` is never a group id (validate.ts)
        { statusGroups: { ...Object.fromEntries(status.groups.map(g => [g.id, g.label])), ...(status.allLabel ? { all: status.allLabel } : {}) } }
      : {}),
    ...(mod.list.empty.title
      ? { empty: { title: mod.list.empty.title, ...(mod.list.empty.description ? { description: mod.list.empty.description } : {}) } }
      : {}),
    ...(mod.list.footer ? { footer: mod.list.footer } : {}),
    ...(mod.detail ? { tabs: Object.fromEntries(mod.detail.tabs.map(t => [t.id, t.label])) } : {}),
    ...tabMessages(mod),
  }
  return {
    ...(icuTexts(texts) as Record<string, unknown>),
    // =0 in the plural form: some locales (pt-BR) read 0 as `one`
    counter: `{count, plural, =0 {# ${other}} one {# ${one}} other {# ${other}}}`,
  }
}

/** `list.footer`: the fixed note of the list's status bar, on the page and in a parent's tab. */
const footerProp = (mod: NormalizedModule) => `footerContent={<Msg k="${mod.name}.footer" />}`

/** `tab` of a sub-resource, or `tabFor.<field>` per parent with a tab when it has several. */
function tabMessages(mod: NormalizedModule): Record<string, unknown> {
  const tabbed = mod.parents.filter(p => p.tab)
  if (mod.parents.length > 1) return tabbed.length ? { tabFor: Object.fromEntries(tabbed.map(p => [p.field, p.tab?.label])) } : {}
  return tabbed.length ? { tab: tabbed[0].tab?.label } : {}
}

// ---------------------------------------------------------------------------
// REST client — src/lib/api/<name>-client.ts
// ---------------------------------------------------------------------------

export function renderClient(mod: NormalizedModule, sharedPackage: string, preset: ComposedPreset = NO_PRESET): string {
  // The wire type lives in the client-safe domain file (design §5); a preset's
  // \`client.fields\` extend it here.
  const fields = slot(preset, 'client.fields', mod, '  ')
  const from = q(domainImport(sharedPackage, mod))
  const entity = fields
    ? `import type { ${mod.model} as ${mod.model}Row } from ${from}\n${slot(preset, 'client.imports', mod)}\nexport interface ${mod.model} extends ${mod.model}Row {\n${fields}}\n`
    : `import type { ${mod.model} } from ${from}\n${slot(preset, 'client.imports', mod)}\nexport type { ${mod.model} }\n`
  return `/**
 * The ONLY file that talks to the ${mod.name} API. config.tsx and components
 * import from here, never from apiGet/apiPost directly. Extra endpoints go in
 * a hand-written file next to this one.
 */
import type { ListQueryParams, PaginatedResponse } from '@telamonjs/ui'
import { ${mod.readOnly ? 'apiGet' : mod.insertOnly ? 'apiGet, apiPost' : 'apiDelete, apiGet, apiPatch, apiPost'} } from './client'
${mod.readOnly ? '' : `import type { ${formDataType(mod)} } from '@/app/admin/${mod.name}/config'\n`}${entity}
const BASE_URL = '/${mod.name}'

export const ${apiVar(mod)} = {
  list: (params: ListQueryParams): Promise<PaginatedResponse<${mod.model}>> => {
    const query = new URLSearchParams({
      page: String(params.page),
      pageSize: String(params.pageSize),
    })
    if (params.search) query.set('search', params.search)
    if (params.sortBy) query.set('sortBy', params.sortBy)
    if (params.sortOrder) query.set('sortOrder', params.sortOrder)
    // Toolbar filters arrive keyed by column (\`territoryId\`), the API's query params
    for (const [name, value] of Object.entries(params.filters ?? {})) {
      if (value !== undefined && value !== null && value !== '') query.set(name, String(value))
    }
    return apiGet(\`\${BASE_URL}?\${query}\`)
  },
  getById: (id: string): Promise<${mod.model}> => apiGet(\`\${BASE_URL}/\${id}\`),${
    mod.list.status
      ? `
  /** Rows per ${mod.list.status.column} under the other filters (the counts of the status buttons). */
  ${mod.list.status.column}Counts: (filters: Record<string, unknown> = {}): Promise<Record<string, number>> => {
    const query = new URLSearchParams()
    for (const [name, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') query.set(name, String(value))
    }
    return apiGet(\`\${BASE_URL}/${mod.list.status.column}-counts?\${query}\`)
  },`
      : ''
  }${
    mod.readOnly
      ? ''
      : `
  create: (data: ${formDataType(mod)}): Promise<${mod.model}> => apiPost(BASE_URL, data),`
  }${
    mod.insertOnly || mod.readOnly
      ? ''
      : `
  update: (id: string, data: Partial<${formDataType(mod)}>): Promise<${mod.model}> =>
    apiPatch(\`\${BASE_URL}/\${id}\`, data),
  delete: (id: string): Promise<void> => apiDelete(\`\${BASE_URL}/\${id}\`),${
    mod.list.reorder
      ? `
  /** Saves the order of a group: every id of it, in the new order. */
  reorder: (ids: string[]): Promise<void> => apiPatch(\`\${BASE_URL}/reorder\`, { ids }),`
      : ''
  }`
  }
}
`
}

// ---------------------------------------------------------------------------
// config.tsx
// ---------------------------------------------------------------------------

/** Form value → API value. FormData submits strings, the masked date field an ISO instant. */
const PREPROCESS = {
  text: `const text = (v: unknown) => (typeof v === 'string' ? v.trim() || null : v)`,
  upper: `const upper = (v: unknown) => (typeof v === 'string' ? v.trim().toUpperCase() || null : v)`,
  lower: `const lower = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() || null : v)`,
  num: `const num = (v: unknown) => (v === '' || v === null || v === undefined ? null : Number(v))`,
  bool: `const bool = (v: unknown) => (typeof v === 'string' ? v === 'true' : v)`,
  // The date field sends an ISO instant (local noon), the API a 'YYYY-MM-DD' day
  day: `const day = (v: unknown) => (typeof v === 'string' ? v.slice(0, 10) || null : v)`,
  option: `const option = (v: unknown) => (v === '' ? null : v)`,
  list: `const list = (v: unknown) => (v === '' || v === null || v === undefined ? [] : v)`,
  // not a preprocessor: the transform of a JSON field's text
  json: `// JSON text → its value; text that does not parse fails the field
const parseJson = (v: string, ctx: z.RefinementCtx): unknown => {
  try {
    return JSON.parse(v)
  } catch {
    ctx.addIssue({ code: 'custom' })
    return z.NEVER
  }
}`,
} as const
type Preprocess = keyof typeof PREPROCESS

function zodFor(f: NormalizedField, mod: NormalizedModule): { pre: Preprocess; schema: string } {
  switch (f.type) {
    case 'text': {
      let schema = 'z.string()'
      if (f.maxLength !== undefined) schema += `.max(${f.maxLength})`
      if (f.pattern !== undefined) schema += `.regex(new RegExp(${q(f.pattern)}))`
      return { pre: f.transform ?? 'text', schema }
    }
    case 'date':
      return { pre: 'day', schema: `z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/)` }
    case 'datetime':
      // the datetime field sends an ISO instant (UTC), '' when cleared
      return { pre: 'option', schema: 'z.string().datetime({ offset: true })' }
    case 'boolean':
      return { pre: 'bool', schema: 'z.boolean()' }
    case 'int':
      return { pre: 'num', schema: `z.number().int().min(${f.min ?? INT4_MIN}).max(${f.max ?? INT4_MAX})` }
    case 'decimal': {
      const limit = 10 ** (f.precision - f.scale)
      return { pre: 'num', schema: `z.number()${f.min === undefined ? `.gt(-${limit})` : `.min(${f.min})`}${f.max === undefined ? `.lt(${limit})` : `.max(${f.max})`}` }
    }
    case 'money':
      // the currency field edits units ('12.50'); the bounds read in units, the API gets cents
      return {
        pre: 'num',
        schema: `z.number().min(${(f.min ?? INT4_MIN) / 100}).max(${(f.max ?? INT4_MAX) / 100}).transform((v) => Math.round(v * 100))`,
      }
    case 'json':
      return { pre: 'text', schema: 'z.string().transform(parseJson)' }
    case 'coordinate': {
      const limit = f.axis === 'lat' ? 90 : 180
      return { pre: 'num', schema: `z.number().min(-${limit}).max(${limit})` }
    }
    case 'enum': {
      const value = f.open ? 'z.string().min(1)' : `z.enum(${enumConst(mod.model, f.name)})`
      if (f.multiple) return { pre: 'list', schema: `z.array(${value})${f.optional ? '' : '.min(1)'}` }
      return { pre: 'option', schema: value }
    }
    case 'ref':
      return { pre: 'option', schema: 'z.string().min(1)' }
  }
}

function formType(f: NormalizedField): string {
  switch (f.type) {
    case 'int':
      return 'number'
    case 'decimal':
    case 'coordinate':
      return 'float'
    case 'money':
      return 'currency'
    case 'json':
      return 'textarea'
    case 'enum':
      return f.multiple ? 'multiselect' : 'relationship'
    case 'ref':
      return 'relationship'
    default:
      return f.type
  }
}

function formField(mod: NormalizedModule, f: NormalizedField, first: boolean): string {
  const lines = [`name: ${q(f.column)}`, `label: ${fieldMsg(mod, f)}`, `type: ${q(formType(f))}`]
  // `1.500` typed in a 2-place column is 1500, in a 3-place one 1.5
  if (f.type === 'decimal') lines.push(`scale: ${f.scale}`)
  if (!f.optional) lines.push('required: true')
  if (first) lines.push('focus: true')
  if (f.description) lines.push(`description: msg(${q(`${mod.name}.descriptions.${f.name}`)})`)
  if (f.placeholder) lines.push(`placeholder: msg(${q(`${mod.name}.placeholders.${f.name}`)})`)
  if (f.type === 'json') lines.push(`span: '2'`)
  if (f.type === 'enum') lines.push(`loadField: ${f.open ? fieldLoader(f) : `async () => ${enumOptions(mod, f)}`}`)
  if (f.type === 'ref') lines.push(`loadField: ${optionsVar(f.ref)}`)
  return `      {\n${lines.map(l => `        ${l},`).join('\n')}\n      },`
}

const GRID = `grid: '2'`

/**
 * The form sections: `form.sections` (title, description and icon from the
 * definition, fields in the order listed), else one "Details" section with
 * every form field. The first field of the form gets the focus.
 */
function formSections(mod: NormalizedModule, formFields: NormalizedField[]): string {
  const groups = mod.form.sections.length
    ? mod.form.sections.map(s => {
        const key = `${mod.name}.sections.${s.fields[0]}`
        const head = [`label: msg(${q(`${key}.label`)})`]
        if (s.description) head.push(`description: msg(${q(`${key}.description`)})`)
        if (s.icon) head.push(`icon: ${q(s.icon)}`)
        // without a grid the fields follow the width of the column
        head.push(s.column ? `column: ${s.column}` : GRID)
        return { head, fields: s.fields.map(name => field(mod, name)) }
      })
    : [{ head: [`label: msg('telamonjs.common.details')`, GRID], fields: formFields }]
  return groups
    .map(
      (g, i) => `  {
${g.head.map(l => `    ${l},`).join('\n')}
    fields: [
${g.fields.map((f, j) => formField(mod, f, i === 0 && j === 0)).join('\n')}
    ],
  },`
    )
    .join('\n')
}

/** The `list.status` field, drawn as a `StatusBadge` of its tone in the list. */
const isStatusColumn = (mod: NormalizedModule, f: NormalizedField) => f.name === mod.list.status?.field

function column(mod: NormalizedModule, f: NormalizedField): string {
  const header = `header: ${fieldMsg(mod, f)}`
  const v = `row.original.${f.column}`
  const guard = (expr: string, empty = 'null') => (f.optional ? `${v} === null ? ${empty} : ${expr}` : expr)
  if (isStatusColumn(mod, f)) {
    // a boolean indexes the tone map as 'true'/'false'
    const toneKey = f.type === 'boolean' ? `String(${v})` : v
    const badge = `<StatusBadge tone={statusTones[${toneKey}] ?? 'neutral'} label={msg(\`${mod.name}.options.${f.name}.\${${v}}\`)} />`
    return `  {\n    ${header},\n    accessorKey: ${q(f.column)},\n    cell: ({ row }) =>\n      ${guard(badge)},\n  },`
  }
  switch (f.type) {
    case 'ref': {
      const cell = refText(f.ref, refPath(f, 'row.original'), 'null', 'cell')
      return `  {\n    id: ${q(f.name)},\n    ${header},\n    accessorFn: (row) => ${refPath(f, 'row')}${f.optional ? " ?? ''" : ''},\n    enableSorting: false,\n${cell ? `    cell: ({ row }) =>\n      ${cell},\n` : ''}  },`
    }
    case 'enum':
      // the labels of a list, comma separated; a list has no order to sort by
      if (f.multiple) return `  {\n    ${header},\n    accessorKey: ${q(f.column)},\n    enableSorting: false,\n    cell: ({ row }) => ${listLabels(mod, f, v)},\n  },`
      return `  {\n    ${header},\n    accessorKey: ${q(f.column)},\n    cell: ({ row }) =>\n      ${guard(`<Msg k={\`${mod.name}.options.${f.name}.\${${v}}\`} />`)},\n  },`
    case 'datetime':
      return `  {\n    ${header},\n    accessorKey: ${q(f.column)},\n    cell: ({ row }) => ${guard(formattedCell(f, v))},\n  },`
    case 'money':
      return `  {\n    ${header},\n    accessorKey: ${q(f.column)},\n    cell: ({ row }) => ${guard(formattedCell(f, v))},\n  },`
    case 'json':
      return `  {\n    ${header},\n    accessorKey: ${q(f.column)},\n    enableSorting: false,\n    cell: ({ row }) => JSON.stringify(${v}),\n  },`
    case 'boolean':
      return `  {\n    ${header},\n    accessorKey: ${q(f.column)},\n    cell: ({ row }) => <Msg k={${v} ? 'telamonjs.common.yes' : 'telamonjs.common.no'} />,\n  },`
    case 'date':
      return `  { ${header}, accessorKey: ${q(f.column)}, cell: ({ row }) => ${formattedCell(f, v)} },`
    case 'decimal':
      return `  {\n    ${header},\n    accessorKey: ${q(f.column)},\n    cell: ({ row }) =>\n      ${guard(formattedCell(f, v))},\n  },`
    default:
      return `  { ${header}, accessorKey: ${q(f.column)} },`
  }
}

/** The labels of a multiple enum's values, comma separated (JSX). */
const listLabels = (mod: NormalizedModule, f: NormalizedField, v: string) =>
  `${v}.map((value, i) => (\n      <span key={value}>\n        {i > 0 && ', '}\n        <Msg k={\`${mod.name}.options.${f.name}.\${value}\`} />\n      </span>\n    ))`

/** Value → form value of the fields the form edits in another shape: money in units, JSON as text. */
function editValue(f: NormalizedField): string | undefined {
  const v = `row.${f.column}`
  if (f.type === 'money') return f.optional ? `${v} === null ? null : ${v} / 100` : `${v} / 100`
  if (f.type === 'json') return f.optional ? `${v} === null ? '' : JSON.stringify(${v}, null, 2)` : `JSON.stringify(${v}, null, 2)`
  return undefined
}

/** A key of an object literal: bare when it is an identifier, quoted otherwise. */
const key = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k))

/**
 * `statusTones` of config.tsx: the one tone map of a module with `list.status`,
 * read by the status buttons (their dots), the status column and the dialog
 * header badge. Group ids and values; a value takes its group's tone, an
 * untoned value is left out (read as neutral).
 */
function statusTonesConst(mod: NormalizedModule): string {
  const status = mod.list.status
  if (!status) return ''
  const values = status.values
  const toneOf = (v: string) => status.tones[v] ?? status.tones[status.groups.find(g => g.values.includes(v))?.id ?? '']
  const entries = [
    ...status.groups.flatMap(g => (status.tones[g.id] ? [`  ${key(g.id)}: ${q(status.tones[g.id])},`] : [])),
    ...values.flatMap(v => (toneOf(v) ? [`  ${key(v)}: ${q(toneOf(v))},`] : [])),
  ]
  return `
/** The status tones (a value takes its group's): the list's buttons, the status column and the dialog header. A value without one is neutral. */
export const statusTones: Record<string, StatusTone> = {${entries.length ? `\n${entries.join('\n')}\n` : ''}}
`
}

/** Icon of a stat card per field type, all in the ui's own icon set. */
const STAT_ICON: Partial<Record<NormalizedField['type'], string>> = {
  text: 'FileText',
  int: 'BarChart3',
  decimal: 'BarChart3',
  money: 'DollarSign',
  coordinate: 'MapPin',
  date: 'Calendar',
  boolean: 'CheckCircle',
  enum: 'Tag',
  ref: 'Link',
}

/** A stat card's value from `item`: text, a number, a message, or null (shown as "-"). */
function statValue(mod: NormalizedModule, f: NormalizedField): string {
  const v = `item.${f.column}`
  const guard = (expr: string) => (f.optional ? `${v} === null ? null : ${expr}` : expr)
  switch (f.type) {
    case 'ref':
      return refText(f.ref, refPath(f, 'item'), 'null', 'slot') ?? `${refPath(f, 'item')}${f.optional ? ' ?? null' : ''}`
    case 'enum':
      return guard(`msg(\`${mod.name}.options.${f.name}.\${${v}}\`)`)
    case 'boolean':
      return `msg(${v} ? 'telamonjs.common.yes' : 'telamonjs.common.no')`
    case 'date':
    case 'money':
    case 'decimal':
      // a stat value is not a component (no useFormat): fmtText, resolved where it is drawn
      return guard(formatted(f, v, 'fmtText'))
    default:
      return v
  }
}

/** The header's second line: the first list column after the display and the status that is text or a ref. */
function subtitleField(mod: NormalizedModule): NormalizedField | undefined {
  return mod.list.columns
    .map(name => field(mod, name))
    .find(f => f.name !== mod.display && f.name !== mod.list.status?.field && (f.type === 'text' || f.type === 'ref'))
}

/** The fields the header already shows (display, subtitle, status, `view.stats`): the view body and the data tab leave them out. */
function headerFields(mod: NormalizedModule): Set<string> {
  return new Set([mod.display, subtitleField(mod)?.name, mod.list.status?.field, ...mod.view.stats].filter((n): n is string => !!n))
}

/**
 * The dialogs' header (`header`, shared by view, edit and create) and the view
 * dialog's body (`RecordView`): the module's icon and color, the record's
 * name, a second field, the status badge and `view.stats` as stat cards.
 */
function renderDialogParts(mod: NormalizedModule, section: number): string {
  const status = mod.list.status
  const second = subtitleField(mod)
  const subtitle =
    second &&
    (second.type !== 'ref' ? `item.${second.column}` : (refText(second.ref, refPath(second, 'item'), 'null', 'slot') ?? refPath(second, 'item')))
  // an empty title would read "Loading…" in the header: a row without its optional display shows the module's label
  const title = displayValue(mod, 'item', `msg(${q(`${mod.name}.one`)})`)
  const lines = [`icon: ${q(mod.icon)},`, `iconColor: ${q(mod.color)},`, `title: (item) => ${title},`]
  if (subtitle) lines.push(`subtitle: (item) => ${subtitle},`)
  if (status) {
    lines.push(
      "// the status, in the tone of the list's buttons and column",
      'badge: {',
      `  field: ${q(status.column)},`,
      '  tones: statusTones,',
      `  getLabel: (item) => msg(\`${mod.name}.options.${status.field}.\${item.${status.column}}\`),`,
      '},'
    )
  }
  const stats = mod.view.stats.map(name => field(mod, name))
  if (stats.length) {
    lines.push(
      '// view only: the edit form leaves the stat cards out',
      'stats: {',
      '  items: [',
      ...stats.map(f => `    { label: ${fieldMsg(mod, f)}, value: (item) => ${statValue(mod, f)}, icon: ${q(STAT_ICON[f.type] ?? 'FileText')}, color: ${q(mod.color)} },`),
      '  ],',
      '},'
    )
  }
  const { usesFormat, fields } = recordFields(mod, '          ')
  return `// ============================================================================
// ${section}. DIALOGS: one header for view, edit and create; the view's body
// ============================================================================
${mod.detail ? "// the arrow of the row's \"Open record\", on the view header's too\nconst ArrowRight = getIcon('ArrowRight')\n\n" : ''}export const header: DialogHeaderConfig<${mod.model}> = {
${lines.map(l => `  ${l}`).join('\n')}
}
${
  mod.detail
    ? `
/** The view header's way to the detail page (/admin/${mod.name}/<id>); that page leaves it out of its own header. */
export const openRecord = (item: ${mod.model} | null) =>
  item ? (
    <Button asChild size='sm' variant='outline'>
      <Link href={\`/admin/${mod.name}/\${item.id}\`}>
        <Msg k='telamonjs.common.openRecord' />
        <ArrowRight className='h-4 w-4' />
      </Link>
    </Button>
  ) : null
`
    : ''
}
/** The view dialog's body (${mod.list.rowHref ? 'the row menu' : 'a row click'} opens it): the fields it has, but those the header shows. */
function RecordView({ row }: { row: ${mod.model} }) {
${usesFormat ? '  const format = useFormat()\n' : ''}  return (
    <div className='p-6'>
      <DetailCard
        layout='vertical'
        hideEmpty
        fieldLayout='2-col'
        fields={[
${fields.join('\n')}
        ]}
      />
    </div>
  )
}

`
}

export function renderConfig(mod: NormalizedModule, sharedPackage: string, preset: ComposedPreset = NO_PRESET): string {
  const Entity = mod.model
  const api = apiVar(mod)
  // read-only: no form, no validation, no mutations (the loaders of the ref filters stay)
  const ro = mod.readOnly
  const formFields = ro ? [] : mod.fields.filter(f => !f.hidden.includes('form'))
  const loaderFields = ro ? mod.list.filters.map(name => field(mod, name)) : formFields
  const columns = mod.list.columns.map(name => field(mod, name))
  const zod = formFields.map(f => ({ f, ...zodFor(f, mod) }))
  const used = new Set<Preprocess>([...zod.map(z => z.pre), ...(formFields.some(f => f.type === 'json') ? ['json' as const] : [])])
  const helpers = (Object.keys(PREPROCESS) as Preprocess[]).filter(p => used.has(p)).map(p => PREPROCESS[p])
  const record = recordFields(mod, '')
  const usesMsgComponent = record.usesMsg || !!mod.detail || columns.some(f => (f.type === 'enum' && !isStatusColumn(mod, f)) || f.type === 'boolean' || (f.type === 'ref' && !!f.ref.displayOptions))
  const statusBadge = columns.some(f => isStatusColumn(mod, f))
  const uiTypes = ['CrudColumnDef', 'CrudConfig', 'DialogHeaderConfig', ...(ro ? [] : ['FormSection']), ...(mod.list.status ? ['StatusTone'] : [])]
  const uiValues = [...(mod.detail ? ['Button'] : []), ...(statusBadge ? ['StatusBadge'] : [])]
  const uiImport = uiValues.length
    ? `import { ${uiValues.join(', ')}, ${uiTypes.map(t => `type ${t}`).join(', ')} } from '@telamonjs/ui'`
    : `import type { ${uiTypes.join(', ')} } from '@telamonjs/ui'`
  const empty = mod.list.empty
  const cells = new Set(columns.map(f => formatOf(f)?.type))
  const usesFormat = columns.some(formatOf) || record.usesFormat
  // the header's title, subtitle and stats, and the options of the refs
  const slots = [mod.display, subtitleField(mod)?.name, ...mod.view.stats].filter(n => n !== undefined).map(name => field(mod, name))
  const usesFmtText = slots.some(formatOf) || parents(loaderFields).some(ref => ref.displayFormat)
  const edits = formFields.flatMap(f => {
    const value = editValue(f)
    return value ? [`${f.column}: ${value}`] : []
  })

  // a ref to the module itself reads its own client, already imported
  const parentImports = parents(loaderFields)
    .filter(ref => ref.module !== mod.name)
    .map(ref => `import { ${ref.client} } from '@/lib/api/${clientFile(ref.client)}'`)
  const optionLoaders = parents(loaderFields).map(
    ref => `/**
 * Options of the ${ref.module} selects and filters (value: id, label: ${displayPath(ref)}): the first 100
 * matching the typed \`search\` (the parent's list.search)${ref.displayField ? '' : `, by ${ref.display}`}${ref.generated ? ', and the saved `id` when that page leaves it out' : ''}.
 */
export const ${optionsVar(ref)} = async (search?: string, id?: string): Promise<Array<{ value: string; label: ${isTranslated(ref) ? 'I18nText' : 'string'} }>> => {
  // a react-query queryFn passes its context first (queryFn: ${optionsVar(ref)}): only text is a search
  const { data } = await ${ref.client}.list({ page: 1, pageSize: 100, search: typeof search === 'string' ? search : undefined${ref.displayField ? '' : `, sortBy: ${q(ref.display)}, sortOrder: 'asc'`} })
${ref.generated ? `  const rows = [...data]
  if (id && !rows.some((row) => row.id === id)) {
    const saved = await ${ref.client}.getById(id).catch(() => undefined)
    if (saved) rows.unshift(saved)
  }
  return rows.map` : `  // ponytail: a client the generator did not write offers \`list\` only: a saved row past this page shows no label
  return data.map`}((row) => ({ value: row.id, label: ${refText(ref, `row.${displayPath(ref)}`, "''", 'slot') ?? `String(row.${displayPath(ref)})`} }))
}`
  )

  // open enums: the app's loaders, for the form and for the filter of the page
  const openForm = formFields.filter(isOpen)
  const openFilters = mod.list.filters.map(name => field(mod, name)).filter(isOpen)
  const openLoaders = new Map([
    ...openForm.map(f => [fieldLoader(f), f.open.options] as const),
    ...openFilters.map(f => [filterLoader(f), f.open.filterOptions ?? f.open.options] as const),
  ])
  if (openLoaders.size) {
    optionLoaders.push(
      `/** The options of a field whose values are created in the app: gets the typed search and the saved values. */
type OptionsLoader = (search: string, saved: string[]) => Promise<Array<{ value: string; label: I18nText }>>
/** A select passes the saved value (null when empty), a multiselect a list of them: the loader always gets a list. */
const savedAsList = (load: OptionsLoader) => (search = '', saved: string | string[] = []) => load(search, [saved].flat().filter(Boolean))
${[...openLoaders].map(([name, { loader }]) => `export const ${name} = savedAsList(${loader})`).join('\n')}`
    )
  }
  const openImports = [...new Set([...openLoaders.values()].map(o => o.import))]
  // the labels of the options, and the parent's name a tab passes to its factory
  const textLabels = openLoaders.size > 0 || parents(loaderFields).some(isTranslated) || (!ro && mod.parents.length > 0)

  const defaults = formFields.flatMap(f => {
    const value = 'default' in f && f.default !== undefined ? f.default : f.type === 'boolean' ? false : undefined
    if (value === undefined) return []
    // money: the form edits units
    const literal = Array.isArray(value)
      ? `[${value.map(q).join(', ')}]`
      : typeof value === 'string'
        ? q(value)
        : String(f.type === 'money' ? (value as number) / 100 : value)
    return [`${f.column}: ${literal}`]
  })
  const sort = mod.list.sort
  const sortBy = sort.by === 'createdAt' || sort.by === 'updatedAt' ? sort.by : field(mod, sort.by).column
  const title = (v: string) => displayValue(mod, v)
  // form.tabs: a tab per section in both form dialogs
  const tabs = mod.form.tabs === undefined ? '' : `, useTabs: ${mod.form.tabs}`

  return `'use client'

${mod.detail ? "import Link from 'next/link'\n" : ''}${ro ? '' : "import { z } from 'zod'\n"}${uiImport}
import { DetailCard } from '@telamonjs/ui/detail'
import { ${usesFmtText ? 'fmtText, ' : ''}msg${usesMsgComponent ? ', Msg' : ''}${usesFormat ? ', useFormat' : ''}${textLabels ? ', type I18nText' : ''} } from '@telamonjs/ui/i18n'
import { getIcon } from '@/lib/icons'
import { ${api}, type ${Entity} } from '@/lib/api/${clientFile(api)}'
${enumImport(mod, formFields, sharedPackage)}${[...parentImports, ...openImports].map(i => `${i}\n`).join('')}${slot(preset, 'config.imports', mod)}import { customize } from './config.custom'

${ro ? '' : `// ============================================================================
// 1. VALIDATION SCHEMA
// ============================================================================
${helpers.join('\n')}

export const validationSchema = z.object({
${zod.map(({ f, pre, schema }) => `  ${f.column}: z.preprocess(${pre}, ${schema}${f.optional && !isList(f) ? '.nullish()' : ''}),`).join('\n')}
})

export type ${formDataType(mod)} = z.infer<typeof validationSchema>
`}${optionLoaders.length ? `\n${optionLoaders.join('\n\n')}\n` : ''}${
    cells.has('date')
      ? `
/** A calendar day in the app's language, the same day in every time zone. */
function DayCell({ value }: { value: string | null }) {
  return <>{useFormat().civilDate(value)}</>
}
`
      : ''
  }${
    cells.has('datetime')
      ? `
/** An instant in the app's locale and time zone. */
function DateTimeCell({ value }: { value: string }) {
  return <>{useFormat().dateTime(value)}</>
}
`
      : ''
  }${
    cells.has('money')
      ? `
/** Cents in the field's currency, or the app's (TelamonjsI18nProvider). */
function MoneyCell({ cents, currency }: { cents: number; currency?: string }) {
  return <>{useFormat().currency(cents / 100, currency)}</>
}
`
      : ''
  }${
    cells.has('decimal')
      ? `
/** A number with \`scale\` decimal places, in the app's locale. */
function DecimalCell({ value, scale }: { value: number; scale: number }) {
  return <>{useFormat().number(value, { minimumFractionDigits: scale, maximumFractionDigits: scale })}</>
}
`
      : ''
  }${statusTonesConst(mod)}
// ============================================================================
// 2. COLUMNS
// ============================================================================
export const columns: CrudColumnDef<${Entity}>[] = [
${columns.map(f => column(mod, f)).join('\n')}
]

${ro ? '' : `// ============================================================================
// 3. FORM SECTIONS (rendered inside the create/edit dialogs)
// ============================================================================
export const formSections: FormSection[] = [
${formSections(mod, formFields)}
]

`}${renderDialogParts(mod, ro ? 3 : 4)}// ============================================================================
// ${ro ? 4 : 5}. CRUD CONFIG (adjust it in config.custom.tsx, never here)
// ============================================================================
const baseConfig: CrudConfig<${Entity}${ro ? '' : `, ${formDataType(mod)}`}> = {
  module: {
    name: ${q(mod.name)},
    title: msg(${q(`${mod.name}.title`)}),
    description: msg(${q(`${mod.name}.title`)}),
    route: ${q(`/admin/${mod.name}`)},
  },

  // Checked with the PermissionsProvider's \`can\`; the API enforces the same codes.
  permissions: {
    view: ${q(mod.permissions.read)},${
      ro
        ? ''
        : `
    create: ${q(mod.permissions.write)},`
    }${
      mod.insertOnly || ro
        ? ''
        : `
    edit: ${q(mod.permissions.write)},
    delete: ${q(mod.permissions.write)},`
    }
  },

  list: {
    // Empty: the shell breadcrumb already names the page.
    title: '',
    description: '',
    // The empty state: the module's icon${empty.title ? ' and texts (list.empty)' : ", the library's texts"}${
      empty.title ? `\n    emptyTitle: msg(${q(`${mod.name}.empty.title`)}),` : ''
    }${empty.description ? `\n    emptyDescription: msg(${q(`${mod.name}.empty.description`)}),` : ''}
    emptyIcon: ${q(empty.icon)},${mod.label.new && !ro ? `\n    // The create button, here and in the page header (label.new)\n    createLabel: msg(${q(`${mod.name}.new`)}),` : ''}
    columns,${
      // a reorderable list: the server's default order is the position, and a sort here would be a
      // column sort, which turns dragging off (ListPage itself makes it the paginated table)
      mod.list.reorder
        ? ''
        : `\n    defaultSortBy: ${q(sortBy)},\n    defaultSortOrder: ${q(sort.order)},`
    }
${mod.list.rowHref ? `    // The row is a link to the detail hub\n    rowHref: (row) => \`/admin/${mod.name}/\${row.id}\`,\n` : ''}    serverSidePagination: true,
    infiniteScroll: true,
    defaultPageSize: 100,
    toolbar: { counterLabel: msg(${q(`${mod.name}.counter`)})${mod.list.search.length ? '' : ', showSearch: false'} },${reorderConfig(mod)}
  },

${ro ? '' : '  form: { sections: formSections, validation: validationSchema },\n\n'}  query: { queryKey: [${q(mod.name)}], queryFn: ${api}.list, staleTime: 30_000 },

${ro ? `  // Read-only: the server writes the rows, the list has no create, update or delete.\n  mutations: { getForView: ${api}.getById },` : `  mutations: {
    // mutationFn resolves { success, data? }: the client returns the raw entity.
    create: {
      mutationFn: async (data) => ({ success: true, data: await ${api}.create(data) }),
      invalidates: [[${q(mod.name)}]],
    },${
      mod.insertOnly
        ? `
    // Insert-only: rows are never updated nor deleted
    getForView: ${api}.getById,`
        : `
    update: {
      mutationFn: async ({ id, data }) => ({ success: true, data: await ${api}.update(id, data) }),
      invalidates: [[${q(mod.name)}]],
    },
    delete: {
      mutationFn: async ({ id }) => {
        await ${api}.delete(id)
        return { success: true }
      },
      invalidates: [[${q(mod.name)}]],
    },
    // The entity's columns are the form's field names${
      edits.length
        ? `; money is edited in units, JSON as text
    getForEdit: async (id) => {
      const row = await ${api}.getById(id)
      return { ...row, ${edits.join(', ')} }
    },`
        : `
    getForEdit: ${api}.getById,`
    }
    // The view dialog shows the entity as the API answers it
    getForView: ${api}.getById,`
    }
  },`}

  actionsConfig: {${mod.detail && !mod.list.rowHref ? `
    // One inline action, the way to the detail hub (/admin/${mod.name}/<id>); the rest in the "..." menu
    display: { maxInline: 1 },
    custom: [
      {
        id: 'open',
        position: 'before',
        icon: getIcon('ArrowRight'),
        tooltip: msg('telamonjs.common.openRecord'),
        href: (row) => \`/admin/${mod.name}/\${row.id}\`,
      },
    ],` : `
    // Every row action in the "..." menu: no button repeats the row click, no trash icon on every row
    display: { mode: 'dropdown' },`}
    standard: {
      // ${mod.list.rowHref ? 'The view dialog opens from here: the row itself leads to the detail hub' : 'A row click opens the view dialog; the menu item is the way there for keyboard users'}
      view: { icon: getIcon('Eye'), tooltip: msg('telamonjs.common.view') },${
        mod.insertOnly || ro
          ? `
      edit: false,
      delete: false,`
          : `
      edit: { icon: getIcon('Pencil'), tooltip: msg('telamonjs.common.edit') },
      delete: {
        icon: getIcon('Trash2'),
        tooltip: msg('telamonjs.common.delete'),
        confirmDialog: {
          title: (row) => ${title('row')},
          description: msg('telamonjs.dialog.confirmDeleteDescription'),
          confirmText: msg('telamonjs.common.delete'),
          cancelText: msg('telamonjs.common.cancel'),
          variant: 'destructive',
        },
      },`
      }
    },
  },

  // ${mod.list.rowHref ? 'The row menu' : 'A row click'} opens the view (its footer offers edit and delete as the row does)
  dialogs: {
    view: {
      urlParam: 'view',
      title: (item) => ${title('item')},
      size: 'lg',
      headerConfig: ${mod.detail ? '{ ...header, actions: openRecord }' : 'header'},
      renderContent: (row) => <RecordView row={row} />,
    },${ro || mod.insertOnly ? '' : `
    edit: { urlParam: 'edit', title: (item) => ${title('item')}, headerConfig: header${tabs} },`}${ro ? '' : `
    create: {
      urlParam: 'create',
      title: msg(${q(`${mod.name}.${mod.label.new ? 'new' : 'one'}`)}),
      headerConfig: { ...header, title: msg(${q(`${mod.name}.${mod.label.new ? 'new' : 'one'}`)}), subtitle: ${mod.description ? `msg(${q(`${mod.name}.description`)})` : 'undefined'} },${defaults.length ? `\n      defaultValues: { ${defaults.join(', ')} },` : ''}${tabs ? `\n      ${tabs.slice(2)},` : ''}
    },`}
  },
}

export const ${configVar(mod)} = customize(baseConfig)
${mod.parents.map(p => subresourceFactory(mod, p.field)).join('')}`
}

/**
 * \`list.reorder\` of config.tsx: rows dragged into order (the paginated table,
 * every row on its one page of 100). \`within\` lets that filter stay active;
 * page.tsx says when dragging waits for it.
 */
function reorderConfig(mod: NormalizedModule): string {
  const reorder = mod.list.reorder
  if (!reorder) return ''
  return `
    // Rows ordered by dragging (list.reorder): the server saves the ${reorder.column} of each
    reorder: {
      onReorder: (ids) => ${apiVar(mod)}.reorder(ids),
      getLabel: (row) => ${displayValue(mod, 'row')},
      permission: ${q(mod.permissions.write)},${reorder.within ? `\n      within: ${q(reorder.within.column)},` : ''}
      // the API takes the rows on screen and keeps the ones a filter or a search hides in place
      partial: true,
    },`
}

type Parent = NormalizedModule['parents'][number]

/**
 * The names of a sub-resource's view under one parent. With one parent:
 * `communityVisitsConfigFor`, `CommunityVisitsTab`, `<module>.tab`; with
 * several, each carries the field: `projectTasksConfigForProject`,
 * `ProjectTasksForProjectTab`, `<module>.tabFor.project`.
 */
export function parentView(mod: NormalizedModule, fieldName: string = (mod.parent as Parent).field) {
  const multi = mod.parents.length > 1
  const p = mod.parents.find(x => x.field === fieldName) as Parent
  return {
    parent: p,
    factory: `${configVar(mod)}For${multi ? capitalize(fieldName) : ''}`,
    component: tabComponent(multi ? `${mod.name}-for-${kebabCase(fieldName)}` : mod.name),
    message: multi ? `${mod.name}.tabFor.${fieldName}` : `${mod.name}.tab`,
    hide: multi ? `hide${capitalize(fieldName)}` : 'hideParent',
    tabId: childTabId(mod, fieldName),
  }
}

/**
 * A sub-resource's list inside its parent's tab: rows of that parent only
 * (`?<parent>Id=`), the parent field hidden from the dialogs (`visibleWhen`
 * drops it from the submitted values) and sent by the create mutation.
 */
function subresourceFactory(mod: NormalizedModule, fieldName: string): string {
  const config = configVar(mod)
  const view = parentView(mod, fieldName)
  const parent = field(mod, fieldName)
  const id = parent.column
  const hide = view.hide
  if (mod.readOnly) {
    // nothing to hide or create: only the rows of one parent
    return `
/** This list inside a ${parent.name} detail tab: its rows only. */
export const ${view.factory} = (${id}: string): typeof ${config} => ({
  ...${config},
  query: {
    ...${config}.query,
    queryKey: [${q(mod.name)}, ${id}],
    queryFn: (params) => ${apiVar(mod)}.list({ ...params, filters: { ...params.filters, ${id} } }),
  },
})
`
  }
  return `
const ${hide} = <F extends { name: string }>(f: F) => (f.name === ${q(id)} ? { ...f, visibleWhen: () => false } : f)

/** This list inside a ${parent.name} detail tab: its rows only; the dialogs hide the ${parent.name} and create under it. \`name\`: of that ${parent.name}, the subtitle of the create dialog. */
export const ${view.factory} = (${id}: string, name?: I18nText): typeof ${config} => ({
  ...${config},
  query: {
    ...${config}.query,
    queryKey: [${q(mod.name)}, ${id}],
    queryFn: (params) => ${apiVar(mod)}.list({ ...params, filters: { ...params.filters, ${id} } }),
  },
  form: {
    ...${config}.form,
    sections: [${config}.form?.sections ?? formSections].flat().map((section) => ({
      ...section,
      fields: section.fields.map((f) => (Array.isArray(f) ? f.map(${hide}) : ${hide}(f))) as FormSection['fields'],
    })),
  },
  dialogs: {
    ...${config}.dialogs,
    create: ${config}.dialogs?.create && {
      ...${config}.dialogs.create,
      headerConfig: ${config}.dialogs.create.headerConfig && { ...${config}.dialogs.create.headerConfig, ...(name && { subtitle: name }) },
    },
  },
  mutations: {
    ...${config}.mutations,
    create: {
      invalidates: [[${q(mod.name)}]],
      ...${config}.mutations.create,
      mutationFn: async (data) => ({ success: true, data: await ${apiVar(mod)}.create({ ...data, ${id} }) }),
    },
  },
})
`
}

/** The owned seam: created once, never rewritten. */
export function renderConfigCustom(mod: NormalizedModule): string {
  const T = mod.readOnly ? `CrudConfig<${mod.model}>` : `CrudConfig<${mod.model}, ${formDataType(mod)}>`
  return `import type { CrudConfig } from '@telamonjs/ui'
import type { ${mod.model} } from '@/lib/api/${clientFile(apiVar(mod))}'
${mod.readOnly ? '' : `import type { ${formDataType(mod)} } from './config'\n`}
/**
 * Hand-written adjustments to the generated config.tsx: extra columns, custom
 * actions, the dialogs' headers or the view's body (\`config.dialogs.view\`).
 * Created once by \`telamonjs generate module\`; the generator never touches
 * this file again.
 */
export const customize = (
  config: ${T}
): ${T} => config
`
}

// ---------------------------------------------------------------------------
// page.tsx
// ---------------------------------------------------------------------------

export function renderPage(mod: NormalizedModule, sharedPackage: string, preset: ComposedPreset = NO_PRESET): string {
  const imports = slot(preset, 'page.imports', mod)
  const props = preset.fragments('page.props', mod).map(p => ` ${p.trim()}`).join('')
  const Page = `${capitalize(camelCase(mod.name))}Page`
  const config = configVar(mod)
  const api = apiVar(mod)
  const filters = mod.list.filters.map(name => field(mod, name))
  const status = mod.list.status
  const canCreate = !mod.readOnly
  // with status buttons the other filters live in the Filters panel (URL-backed chips); without, each is a toolbar select.
  // `list.toolbarFilters` names the selects instead, and the panel has the others
  const chosen = mod.list.toolbarFilters
  const fieldFilters = filters.filter(f => f.name !== status?.field)
  const selects = chosen ? chosen.map(name => field(mod, name)) : status ? [] : fieldFilters
  const panel = fieldFilters.filter(f => !selects.includes(f))
  const parentRefs = parents(filters)
  const loaderOf = (f: NormalizedField) => (f.type === 'ref' ? optionsVar(f.ref) : isOpen(f) ? filterLoader(f) : undefined)
  const queryVar = (ref: RefNormalizedField['ref']) => optionsVar(ref).replace(/Options$/, '')
  const groupsConst = status && status.groups.length ? enumConst(mod.model, `${status.field}Groups`) : undefined

  // ── module-level pieces ────────────────────────────────────────────────────
  const urlKeys = [...(status ? [status.column] : []), ...selects.map(f => f.column)]
  const urlFilters = urlKeys.length ? `// The toolbar filters follow the URL: a reload or a pasted link keeps the list state.\nconst URL_FILTERS = { ${urlKeys.map(k => `${k}: 'string'`).join(', ')} } as const\n` : ''

  // a toned button's dot reads the module's tone map (config.tsx), as the column and the dialog header
  const dot = (id: string) => (status?.tones[id] ? `, dot: toneDot(${q(id)})` : '')
  const buttonLine = (b: { value: string; label: string; values: string }, id: string) =>
    `  { value: ${q(b.value)}, label: ${b.label}, values: ${b.values}${dot(id)} },`
  const optionMsg = (v: string) => `msg(${q(`${mod.name}.options.${status?.field}.${v}`)})`
  const grouped = new Set(status?.groups.flatMap(g => g.values))
  const statusButtons = status
    ? [
        ...status.groups.map(g => buttonLine({ value: g.id, label: `msg(${q(`${mod.name}.statusGroups.${g.id}`)})`, values: `${groupsConst}[${q(g.id)}]` }, g.id)),
        ...status.values
          .filter(v => !grouped.has(v) && !status.more.includes(v))
          .map(v => buttonLine({ value: v, label: optionMsg(v), values: `[${q(v)}]` }, v)),
      ]
    : []
  const statusMore = status ? status.more.map(v => buttonLine({ value: v, label: optionMsg(v), values: `[${q(v)}]` }, v)) : []
  const dots = [...statusButtons, ...statusMore].some(line => line.includes('toneDot('))
  const statusConsts = status
    ? `${
        dots
          ? `
/** A status button's dot: its tone in the module's tone map. */
const toneDot = (id: string) => STATUS_TONE_DOT[statusTones[id] ?? 'neutral']
`
          : ''
      }
/** The status buttons: a group is the sum of its values. */
const STATUS_BUTTONS: Array<{ value: string; label: I18nText; values: readonly string[]; dot?: string }> = [
${statusButtons.join('\n')}
]

/** Rare values: in the Filters panel, a chip while active. */
const STATUS_MORE: typeof STATUS_BUTTONS = [
${statusMore.join('\n')}
]
`
    : ''

  // the filters that are not a field are always in the panel
  const extras = (mod.list.extraFilters ?? []).map(f => {
    const optionLabel = (v: string) => (f.options ? `${mod.name}.options.${f.name}.${v}` : v === 'true' ? 'telamonjs.common.yes' : 'telamonjs.common.no')
    return `  {
    kind: 'options',
    param: ${q(f.name)},
    label: msg(${q(`${mod.name}.filters.${f.name}`)}),
    options: [
${f.values.map(v => `      { value: ${q(v)}, label: msg(${q(optionLabel(v))}) },`).join('\n')}
    ],
  },`
  })
  const ranges = (mod.list.dateFilters ?? []).map(
    f => `  {
    kind: 'dateRange',
    param: ${q(f.param)},
    label: msg(${q(f.column === 'createdAt' ? 'telamonjs.detail.createdAt' : `${mod.name}.fields.${f.column}`)}),
    apiValue: ${f.type === 'date' ? "'date'" : "'instant'"},
    presets: DATE_PRESETS,
  },`
  )
  const panelDefs = [...panel.map(f =>
    f.type === 'ref'
      ? `  {
    kind: 'options',
    param: ${q(f.column)},
    label: ${fieldMsg(mod, f)},
    queryKey: [${q(f.ref.module)}, 'options'],
    load: (search) => ${optionsVar(f.ref)}(search),
  },`
      : isOpen(f)
        ? `  {
    kind: 'options',
    param: ${q(f.column)},
    label: ${fieldMsg(mod, f)},
    queryKey: [${q(mod.name)}, 'options', ${q(f.name)}],
    load: (search, { selected }) => ${filterLoader(f)}(search, selected),
  },`
        : `  {
    kind: 'options',
    param: ${q(f.column)},
    label: ${fieldMsg(mod, f)},
    options: ${f.type === 'boolean' ? `[\n${FLAG_OPTIONS.map(o => `      ${o}`).join('\n')}\n    ]` : enumOptions(mod, f)},
  },`
  ), ...ranges, ...extras]
  const hasPanel = panelDefs.length > 0
  const panelConsts = hasPanel
    ? `${ranges.length ? `
/** The shortcuts next to the calendar, in the user's time zone. */
const DATE_PRESETS = ['today', 'yesterday', 'last7Days', 'last30Days', 'thisMonth', 'lastMonth'] as const
` : ''}
/** The Filters panel: URL-backed, each active filter is a removable chip. */
const FILTERS: UrlFilterDef[] = [
${panelDefs.join('\n')}
]
`
    : ''

  // ── header ─────────────────────────────────────────────────────────────────
  const headerProps = [
    `title={msg(${q(`${mod.name}.title`)})}`,
    ...(mod.description ? [`description={msg(${q(`${mod.name}.description`)})}`] : []),
    ...(mod.menu.icon ? [`icon=${q(mod.menu.icon)}`] : []),
  ]
  // the header's button takes the text of the list's own (label.new), as config.custom.tsx leaves it
  const createLabel = canCreate && mod.label.new ? `label={text(${config}.list.createLabel)} ` : ''
  const header = canCreate
    ? `
/** Title, description and the primary action: "New" opens the list's create dialog (\`?create=1\`). */
function ListHeader() {
  const { user } = useSession()
  const { setParams } = useUrlSync()${createLabel ? '\n  const text = useText()' : ''}
  return (
    <AdminHeader
${headerProps.map(p => `      ${p}`).join('\n')}
      actions={
        can(user, ${q(mod.permissions.write)}) ? <TabToolbar.AddButton ${createLabel}onClick={() => setParams({ create: '1' })} /> : undefined
      }
    />
  )
}

`
    : ''
  const headerJsx = canCreate ? '<ListHeader />' : `<AdminHeader ${headerProps.join(' ')} />`

  // ── the config the page renders ────────────────────────────────────────────
  const showAdd = canCreate ? 'showAdd: false, ' : ''
  const selectConfig = (f: NormalizedField) => {
    const head = `        {
          key: ${q(f.column)},
          label: ${fieldMsg(mod, f)},
          displayMode: 'select',
          allValue: 'all',`
    // loaded when it opens; the chosen one is asked for by its value, for a link to one past the first page
    if (chosen && loaderOf(f)) return `${head}
          options: [{ value: 'all', label: msg('telamonjs.common.all') }],
          loadOptions: () => ${loaderOf(f)}(undefined, inSight.${f.column} ?? undefined),
        },`
    if (f.type === 'boolean') return `${head}
          options: [
            { value: 'all', label: msg('telamonjs.common.all') },
${FLAG_OPTIONS.map(o => `            ${o}`).join('\n')}
          ],
        },`
    const options = f.type === 'ref' ? `...(${queryVar(f.ref)}.data ?? [])` : isOpen(f) ? `...(${f.name}Query.data ?? [])` : `...${enumOptions(mod, f)}`
    return `${head}
          options: [
            { value: 'all', label: msg('telamonjs.common.all') },
            ${options},
          ],
        },`
  }
  const statusFilter = status
    ? `        {
          key: ${q(status.column)},
          label: ${fieldMsg(mod, field(mod, status.field))},
          displayMode: 'buttons',
          allValue: 'all',
          showAll: true,${status.default !== undefined ? `\n          defaultValue: ${q(status.default)},` : ''}
          options: [
            ...STATUS_BUTTONS.map(({ values: vs, ...button }) => ({ ...button, count: count(vs) })),
            ...STATUS_MORE.map(({ values: vs, ...button }) => ({ ...button, count: count(vs), more: true })),
            { value: 'all', label: msg(${q(status.allLabel ? `${mod.name}.statusGroups.all` : 'telamonjs.common.all')}), count: total },
          ],
        },`
    : ''
  const toolbarFilters = [...(status ? [statusFilter] : []), ...selects.map(selectConfig)].join('\n')
  const toolbar = toolbarFilters
    ? `toolbar: {
      ...${config}.list.toolbar,
      ${showAdd}filters: [
${toolbarFilters}
      ],
    },`
    : `toolbar: { ...${config}.list.toolbar, showAdd: false },`
  const within = mod.list.reorder?.within
  // the selects whose value the page reads: for the counts, the loaded options and the drag
  const sight = chosen ? selects.filter(f => status || loaderOf(f) || f.name === within?.field) : []
  // list.reorder is partial (the API keeps the rows a filter hides in place), so filters leave
  // dragging on; the page adds the one thing only it knows: whether the URL names the parent
  // the order lives inside
  const offs: Array<[string, string]> = []
  if (within) {
    offs.push([
      sight.some(f => f.name === within.field) ? `!inSight.${within.column}` : status || panel.some(f => f.name === within.field) ? `!values.${within.column}` : `!${within.column} || ${within.column} === 'all'`,
      `msg('telamonjs.data.reorderOffWithin', { label: text(${fieldMsg(mod, field(mod, within.field))}) ?? '' })`,
    ])
  }
  const reorderOff = offs.map(([when, why]) => `${when} ? ${why} : `).join('') + 'undefined'
  const reorderList = offs.length
    ? `
    reorder: ${config}.list.reorder && { ...${config}.list.reorder, disabled: ${reorderOff} },`
    : ''
  // the parent of the order, from the URL the toolbar select writes
  const withinParam = within && !status && !chosen
  const rewrites = status || selects.length || canCreate
  const pageConfig = (indent: string, withQuery: boolean) =>
    `({
  ...${config},${
    withQuery
      ? `
  query: {
    ...${config}.query,
    queryKey: [${q(mod.name)}, 'filters', values],
    queryFn: (params) => ${api}.list({ ...params, filters: { ...params.filters, ...values } }),
  },`
      : ''
  }
  list: {
    ...${config}.list,
    ${toolbar}${reorderList}
  },
})`.replace(/\n/g, `\n${indent}`)

  // ── the selects of list.toolbarFilters ─────────────────────────────────────
  const clears = !!chosen && selects.length > 0 && (hasPanel || !!status?.more.length)
  const clearSelects = `setParams({ ${selects.map(f => `${f.column}: null`).join(', ')} }, { replace: true })`
  const urlNames = [...(sight.length ? ['getParam'] : []), ...(clears ? ['setParams'] : [])]

  // ── component body ─────────────────────────────────────────────────────────
  const queries = [
    ...(status || chosen ? [] : parentRefs.map(ref => `  const ${queryVar(ref)} = useQuery({
    queryKey: [${q(ref.module)}, 'options'],
    queryFn: () => ${optionsVar(ref)}(),
    staleTime: 60_000,
  })`)),
    ...(chosen ? [] : selects.filter(isOpen)).map(f => `  const ${f.name}Query = useQuery({
    queryKey: [${q(mod.name)}, 'options', ${q(f.name)}],
    queryFn: () => ${filterLoader(f)}(),
    staleTime: 60_000,
  })`),
    ...(status
      ? [`  const counts = useQuery({
    queryKey: [${q(mod.name)}, 'status-counts'${hasPanel ? ', values' : ''}${sight.length ? ', inSight' : ''}],
    queryFn: () => ${api}.${status.column}Counts(${hasPanel && sight.length ? '{ ...values, ...inSight }' : hasPanel ? 'values' : sight.length ? 'inSight' : ''}),
    staleTime: 30_000,
  })`]
      : []),
  ]
  const panelHook = `${hasPanel ? '  const { values, filtersPanel, activeFilters, onClearFilters } = useUrlFilters(FILTERS)\n' : ''}${
    urlNames.length ? `  const { ${urlNames.join(', ')} } = useUrlSync()\n` : ''
  }${
    sight.length ? `  // the selects in sight, as the URL has them\n  const inSight = { ${sight.map(f => `${f.column}: getParam(${q(f.column)})`).join(', ')} }\n` : ''
  }${
    clears ? `  // "Clear" empties the selects in sight too, not only the chips\n  const clearFilters = () => ${hasPanel ? `{\n    onClearFilters()\n    ${clearSelects}\n  }` : clearSelects}\n` : ''
  }${
    withinParam ? `  const { getParam } = useUrlSync()\n  const ${within.column} = getParam(${q(within.column)})\n` : ''
  }${within ? '  const text = useText()\n' : ''}`
  const deps = [
    ...(status ? ['counts.data'] : chosen ? [] : parentRefs.map(ref => `${queryVar(ref)}.data`)),
    ...(chosen ? [] : selects.filter(isOpen)).map(f => `${f.name}Query.data`),
    ...sight.filter(f => loaderOf(f) || f.name === within?.field).map(f => `inSight.${f.column}`),
    ...(hasPanel ? ['values'] : []),
    ...(withinParam ? [within.column] : []),
    ...(within ? ['text'] : []),
  ]
  const countHelpers = status
    ? `    const total = counts.data ? Object.values(counts.data).reduce((sum, n) => sum + n, 0) : undefined
    const count = (vs: readonly string[]) => (counts.data ? vs.reduce((sum, v) => sum + (counts.data[v] ?? 0), 0) : undefined)
`
    : ''
  const listProps = [
    ...(urlKeys.length ? ['urlSync urlFilters={URL_FILTERS}'] : []),
    `header={${headerJsx}}`,
    ...(mod.list.footer ? [footerProp(mod)] : []),
    ...(hasPanel ? [`filtersPanel={filtersPanel} activeFilters={activeFilters} onClearFilters={${clears ? 'clearFilters' : 'onClearFilters'}}`] : clears ? ['onClearFilters={clearFilters}'] : []),
  ]
  const needsMemo = status || selects.length > 0 || hasPanel
  const reactImports = needsMemo ? `import { useMemo } from 'react'\n` : ''
  const queryImport = queries.length ? `import { useQuery } from '@tanstack/react-query'\n` : ''
  const uiNames = [
    'AdminHeader',
    'ListPage',
    ...(dots ? ['STATUS_TONE_DOT'] : []),
    ...(canCreate ? ['TabToolbar'] : []),
    ...(hasPanel ? ['useUrlFilters', 'type UrlFilterDef'] : []),
    ...(canCreate || withinParam || urlNames.length ? ['useUrlSync'] : []),
  ].sort((a, b) => a.replace('type ', '').localeCompare(b.replace('type ', ''), 'en', { sensitivity: 'base' }))
  const i18nNames = [...(status ? ['type I18nText'] : []), ...(mod.list.footer ? ['Msg'] : []), 'msg', ...(within || createLabel ? ['useText'] : [])]
  const configNames = [config, ...parentRefs.map(optionsVar), ...filters.filter(isOpen).map(filterLoader), ...(dots ? ['statusTones'] : [])]
  const appImports = [
    ...(canCreate ? ["import { useSession } from '@/hooks/use-session'"] : []),
    ...(status || hasPanel ? [`import { ${api} } from '@/lib/api/${clientFile(api)}'`] : []),
    ...(canCreate ? ["import { can } from '@/lib/permissions'"] : []),
  ]
  const domainNames = [
    ...closedEnums(fieldFilters).map(f => enumConst(mod.model, f.name)),
    ...(groupsConst ? [groupsConst] : []),
  ]
  const domain = domainNames.length ? `import { ${domainNames.join(', ')} } from ${q(domainImport(sharedPackage, mod))}\n` : ''
  const head = `'use client'

${reactImports}${queryImport}import { ${uiNames.join(', ')} } from '@telamonjs/ui'
import { ${i18nNames.join(', ')} } from '@telamonjs/ui/i18n'
${appImports.map(l => `${l}\n`).join('')}${domain}${imports}import { ${configNames.join(', ')} } from './config'
`
  const comment = mod.readOnly
    ? '// Read-only: the server writes the rows, this list only reads them.'
    : '// All CRUD happens in dialogs on this list: there are no new/ or edit routes.'
  // what the panel holds in a list without status buttons
  const inPanel = [...(ranges.length ? ['date ranges'] : []), ...(extras.length ? ['filters that are not a field'] : [])].join(' and the ')
  const note = status
    ? `// Status buttons with counts, ${selects.length ? `the filters in sight as selects${hasPanel ? ', the others in the Filters panel' : ''}` : 'the other filters in the Filters panel'}; all of it in the URL.`
    : chosen
      ? '// The filters in sight as toolbar selects, the others in the Filters panel; all of it in the URL.'
      : selects.length
        ? `// One toolbar select per list filter, kept in the URL.${hasPanel ? ` The ${inPanel} are in the Filters panel.` : ''}`
        : hasPanel ? `// The ${inPanel} are in the Filters panel, kept in the URL.` : ''

  const body = needsMemo
    ? `export default function ${Page}() {
${panelHook}${queries.join('\n')}
  const config = useMemo(
    (): typeof ${config} => {
${countHelpers}      return ${pageConfig('      ', hasPanel)}
    },
    [${deps.join(', ')}]
  )

  return <ListPage config={config} ${listProps.join(' ')}${props} />
}
`
    : rewrites
      ? `const config: typeof ${config} = ${pageConfig('', false)}

export default function ${Page}() {
  return <ListPage config={config} ${listProps.join(' ')}${props} />
}
`
      : `export default function ${Page}() {
  return <ListPage config={${config}} ${listProps.join(' ')}${props} />
}
`
  return `${head}
${comment}
${note ? `${note}\n` : ''}${urlFilters}${statusConsts}${panelConsts}${header}${body}`
}

// ---------------------------------------------------------------------------
// Menu
// ---------------------------------------------------------------------------

/** The menu entry as one line: an item of a single-file `menuConfig`. */
export function menuItemLine(mod: NormalizedModule): string {
  const parts = [
    `id: ${q(mod.name)}`,
    `type: 'single'`,
    `title: msg(${q(`${mod.name}.title`)})`,
    `href: ${q(`/admin/${mod.name}`)}`,
    ...(mod.menu.icon ? [`icon: ${q(mod.menu.icon)}`] : []),
    `permission: ${q(mod.permissions.read)}`,
  ]
  return `{ ${parts.join(', ')} },`
}

/** `src/config/menu/<name>.ts` of a per-module menu folder. */
export function renderMenuFile(mod: NormalizedModule): string {
  const extra = [
    ...(mod.menu.group ? [`group: ${q(mod.menu.group)}`] : []),
    ...(mod.menu.order !== undefined ? [`order: ${mod.menu.order}`] : []),
  ]
  const item = menuItemLine(mod).replace(/ },$/, extra.length ? `, ${extra.join(', ')} },` : ' },')
  return `import type { SingleMenuItem } from '@telamonjs/ui'
import { msg } from '@telamonjs/ui/i18n'

/** This module's menu entry: \`group\` is the id of a menu group, \`order\` sorts it among its siblings. */
export const ${camelCase(mod.name)}: Array<SingleMenuItem & { group?: string; order?: number }> = [
  ${item}
]
`
}

// ---------------------------------------------------------------------------
// Detail hub — [id]/page.tsx, [id]/tabs.ts, _components/*Tab.tsx (design §2.5)
// ---------------------------------------------------------------------------

/**
 * The record query shared by the hub's header and the data tab (React Query
 * dedupes it): the view dialog's fetch of the final config (config.custom.tsx
 * included), `getById` without one.
 */
const detailQuery = (mod: NormalizedModule) =>
  `{ queryKey: [${q(mod.name)}, 'detail', id], queryFn: () => (${configVar(mod)}.mutations.getForView ?? ${apiVar(mod)}.getById)(id) }`

/** `history` → `HistoryTab`; the `data` tab is `DataTab`. */
export const tabComponent = (id: string) => `${capitalize(camelCase(id))}Tab`

/** A tab's component import in a parent's `tabs.ts` (one sorted line, keyed by the component). */
export const TAB_IMPORT = /^import \{ (\w+) \} from '@\/app\/admin\/[\w-]+\/_components\/\w+'$/
/** A tab's entry in `tabs` (one sorted line, keyed by the tab id). */
export const TAB_ENTRY = /^\s*\{ id: '([^']+)',/

export interface TabLine {
  import: string
  entry: string
}

/** The detail tabs a module declares (`detail.tabs`). */
export function ownTabLines(mod: NormalizedModule): TabLine[] {
  return (mod.detail?.tabs ?? []).map(t => ({
    import: `import { ${tabComponent(t.id)} } from '@/app/admin/${mod.name}/_components/${tabComponent(t.id)}'`,
    // the data tab's icon; another declared tab gets its icon in tabs.ts (owned)
    entry: `{ id: ${q(t.id)}, label: msg(${q(`${mod.name}.tabs.${t.id}`)}), order: ${t.order}, ${t.id === 'data' ? "icon: 'FileText', " : ''}component: ${tabComponent(t.id)} },`,
  }))
}

/** The line a sub-resource adds to a parent's `tabs.ts` (the parent of `fieldName`), gated by the child's read permission, with the icon of its dialog headers. */
export function childTabLine(mod: NormalizedModule, fieldName?: string): TabLine {
  const view = parentView(mod, fieldName)
  const Tab = view.component
  const order = view.parent.tab?.order ?? 0
  return {
    import: `import { ${Tab} } from '@/app/admin/${mod.name}/_components/${Tab}'`,
    entry: `{ id: ${q(view.tabId)}, label: msg(${q(view.message)}), order: ${order}, icon: ${q(mod.icon)}, permission: ${q(mod.permissions.read)}, component: ${Tab} },`,
  }
}

/**
 * `[id]/tabs.ts`, created once: the module's own tabs plus its generated
 * sub-resources. Shared afterwards: the generator only inserts lines.
 */
export function renderTabs(mod: NormalizedModule, lines: TabLine[]): string {
  const sorted = <T>(list: T[], key: (t: T) => string) => [...list].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
  const imports = sorted(lines.map(l => l.import), l => l.match(TAB_IMPORT)?.[1] ?? l)
  const entries = sorted(lines.map(l => l.entry), l => l.match(TAB_ENTRY)?.[1] ?? l)
  return `/**
 * The tabs of the ${mod.name} detail page: one import and one line per tab,
 * in alphabetical order. \`telamonjs generate module\` created this file and
 * only inserts lines here (the definition's detail.tabs, each sub-resource's
 * parent.tab); add a hand-written tab the same way.
 */
import type { ComponentType } from 'react'
import type { PortalItem } from '@telamonjs/ui'
import { msg, type I18nText } from '@telamonjs/ui/i18n'
${imports.join('\n')}

export interface DetailTab {
  id: string
  label: I18nText
  /** Left to right, ascending. */
  order: number
  /** Hidden for users without it. */
  permission?: string
  /** A Lucide name from the app's icon registry, on the tab (or the rail). */
  icon?: string
  /** The icon's color on the rail (\`detail.layout: 'rail'\`). Default: blue. */
  color?: PortalItem['color']
  /** Gets the id of the record the page shows. */
  component: ComponentType<{ id: string }>
}

// prettier-ignore
export const tabs: DetailTab[] = [
${entries.map(e => `  ${e}`).join('\n')}
]
`
}

/**
 * The text that names a row `v`: its display field (an enum's label, a day or a number in the app's language), or the parent's
 * display for a ref display. `empty`: the expression for a row without an optional one.
 */
function displayValue(mod: NormalizedModule, v: string, empty?: string): string {
  const display = field(mod, mod.display)
  if (display.type === 'ref') {
    const path = refPath(display, v)
    return refText(display.ref, path, empty ?? "''", 'slot') ?? `String(${path})`
  }
  const value = `${v}.${display.column}`
  if (display.type === 'enum') {
    const label = `msg(\`${mod.name}.options.${display.name}.\${${value}}\`)`
    return display.optional ? `${value} === null ? ${empty ?? "''"} : ${label}` : label
  }
  const format = formatOf(display)
  if (format) return `${display.optional ? `${value} === null ? ${empty ?? "''"} : ` : ''}${formatted(format, value, 'fmtText')}`
  if (!display.optional) return `String(${value})`
  return empty ? `${value} === null ? ${empty} : String(${value})` : `String(${value} ?? '')`
}

export function renderDetailPage(mod: NormalizedModule): string {
  const Page = `${mod.model}DetailPage`
  const config = configVar(mod)
  // the list's edit dialog, on this page, for writers
  const editable = !mod.readOnly && !mod.insertOnly
  const reactImport = editable ? "import { useState } from 'react'\n" : ''
  const query = editable ? 'useQuery, useQueryClient' : 'useQuery'
  // detail.layout: horizontal tabs, or the sections on a rail with icons
  const rail = mod.detail?.layout === 'rail'
  const ui = [rail ? 'AdminPortal' : 'AdminTabs', ...(editable ? ['Button', 'CrudEditDialog'] : []), 'DetailHeader', ...(rail ? ['type PortalItem'] : []), 'ShellPage', 'useTabUrlSync'].join(', ')
  const editState = editable
    ? `  const t = useTelamonjsT()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const { dialogs, form, mutations } = ${config}
  const canEdit =
    can(user, ${q(mod.permissions.write)}) && dialogs?.edit !== undefined && form !== undefined && mutations.getForEdit !== undefined && mutations.update !== undefined
`
    : ''
  const actions = editable
    ? `
          canEdit && data ? (
            // below sm only the icon: the actions keep their width and the title truncates
            <Button size='sm' onClick={() => setEditing(true)} aria-label={t('common.edit')} title={t('common.edit')}>
              <Pencil className='h-4 w-4' />
              <span className='hidden sm:inline'>{t('common.edit')}</span>
            </Button>
          ) : null
        `
    : ''
  const editDialog = editable
    ? `
      {canEdit && (
        // the list's edit dialog: form, dialogs.edit and the mutations of the final config
        <CrudEditDialog
          config={${config}}
          id={id}
          open={editing}
          onOpenChange={setEditing}
          // the record (and the list) read fresh data after saving
          onSuccess={() => queryClient.invalidateQueries({ queryKey: [${q(mod.name)}] })}
        />
      )}`
    : ''
  return `'use client'

${reactImport}import { useParams } from 'next/navigation'
import { ${query} } from '@tanstack/react-query'
import { ${ui} } from '@telamonjs/ui'
${editable ? "import { useTelamonjsT } from '@telamonjs/ui/i18n'\n" : ''}${editable ? "import { useSession } from '@/hooks/use-session'\n" : ''}import { ${apiVar(mod)} } from '@/lib/api/${clientFile(apiVar(mod))}'
${editable ? "import { getIcon } from '@/lib/icons'\nimport { can } from '@/lib/permissions'\n" : ''}import { ${config}, header, openRecord } from '../config'
import { tabs } from './tabs'
${editable ? "\nconst Pencil = getIcon('Pencil')\n" : ''}
// The detail hub of a ${mod.name} record: a one-line header from its view dialog's (name, second line,
// status and stats as badges; at the right its actions${editable ? ', Edit for writers' : ''} and maximize) and the tabs of tabs.ts${rail ? ' on a rail (AdminPortal)' : ''}.${mod.readOnly ? ' It only reads: the server writes the records.' : ''}
// It reads the list's final config (config.custom.tsx included): the view dialog's header and fetch${editable ? ', the edit dialog' : ''}.
export default function ${Page}() {
  const { id } = useParams<{ id: string }>()
${editable ? '  const { user } = useSession()\n' : ''}  const { data, error } = useQuery(${detailQuery(mod)})
  const viewHeader = ${config}.dialogs?.view?.headerConfig ?? header
${editState}  // a tabs.ts created before tab icons has no icon${rail ? ' nor color' : ''} in its DetailTab: read as optional
  const sorted = [...(tabs as Array<(typeof tabs)[number] & { icon?: string${rail ? "; color?: PortalItem['color']" : ''} }>)].sort((a, b) => a.order - b.order)
  // every tab, with its permission: ${rail ? 'AdminPortal' : 'AdminTabs'} hides the denied ones and corrects a ?tab= that names one
  const { activeTab, setTab } = useTabUrlSync({ tabs: sorted.map((t) => t.id)${rail ? ', allowNone: true' : ''}${rail && mod.detail?.defaultTab ? `, defaultTab: ${q(mod.detail.defaultTab)}` : ''} })

  return (
    <ShellPage>
      <DetailHeader
        item={data ?? null}
        error={error}
        config={{
          ...viewHeader,
          // the view's "Open record" leads here: left out; the other actions of config.custom.tsx stay
          actions: viewHeader.actions === openRecord ? undefined : viewHeader.actions,
        }}${editable ? `
        actions={${actions}}` : ''}
        maximizable
      />
${rail ? `      {/* no ?tab: ${mod.detail?.defaultTab ? `the ${mod.detail.defaultTab} section, the "All sections" launcher at ?tab=all` : 'the "All sections" launcher'}. A section mounts only while open, a list scrolls
          inside it on mobile; full-bleed panels: the tab components pad themselves or are lists */}
      <AdminPortal
        tabs={sorted.map(({ id: value, label, icon, color, permission, component: Tab }) => ({ value, label, icon, color, permission, padded: false, content: <Tab id={id} /> }))}
        value={activeTab}
        onValueChange={setTab}
        keepAlive={false}
        mobileFill
      />` : `      <AdminTabs
        tabs={sorted.map(({ id: value, label, icon, permission, component: Tab }) => ({ value, label, icon, permission, content: <Tab id={id} /> }))}
        value={activeTab}
        onValueChange={setTab}
      />`}${editDialog}
    </ShellPage>
  )
}
`
}

/** The read-only value of a field in the data tab, from \`row\`. */
function viewValue(mod: NormalizedModule, f: NormalizedField): string {
  const v = `row.${f.column}`
  const guard = (expr: string) => (f.optional ? `${v} === null ? null : ${expr}` : expr)
  switch (f.type) {
    case 'ref':
      return refText(f.ref, refPath(f, 'row'), 'null', 'view') ?? `${refPath(f, 'row')}${f.optional ? ' ?? null' : ''}`
    case 'enum':
      // an empty list is empty: hideEmpty leaves it out
      if (f.multiple) return `${v}.length === 0 ? null : ${listLabels(mod, f, v)}`
      return guard(`<Msg k={\`${mod.name}.options.${f.name}.\${${v}}\`} />`)
    case 'date':
    case 'datetime':
    case 'money':
    case 'decimal':
      return guard(formatted(f, v, 'format'))
    case 'json':
      return guard(`JSON.stringify(${v})`)
    case 'boolean':
      return `<Msg k={${v} ? 'telamonjs.common.yes' : 'telamonjs.common.no'} />`
    default:
      return v
  }
}

/**
 * The record's fields read-only, as `DetailCard` entries reading `row` (and
 * `format`, `useFormat()`, when `usesFormat`): all but those hidden from both
 * list and form and those the header shows (the view dialog and the detail
 * page show the same header). The data tab and the view dialog show the same fields.
 */
function recordFields(mod: NormalizedModule, indent: string) {
  const inHeader = headerFields(mod)
  const shown = mod.fields.filter(f => !(f.hidden.includes('list') && f.hidden.includes('form')) && !inHeader.has(f.name))
  return {
    usesMsg: shown.some(f => f.type === 'enum' || f.type === 'boolean' || (f.type === 'ref' && !!f.ref.displayOptions)),
    // in the app's locale, time zone and currency
    usesFormat: shown.some(formatOf),
    fields: shown.map(f => `${indent}{ name: ${q(f.name)}, label: ${fieldMsg(mod, f)}, value: ${viewValue(mod, f)} },`),
  }
}

/** `_components/DataTab.tsx`: the record's fields (as the view dialog's body: the header shows the rest). */
export function renderDataTab(mod: NormalizedModule): string {
  const { usesMsg, usesFormat, fields } = recordFields(mod, '            ')
  return `'use client'

import { useQuery } from '@tanstack/react-query'
import { LoadingSkeleton, QueryErrorState } from '@telamonjs/ui'
import { DetailCard } from '@telamonjs/ui/detail'
import { msg${usesMsg ? ', Msg' : ''}${usesFormat ? ', useFormat' : ''} } from '@telamonjs/ui/i18n'
import { ${apiVar(mod)} } from '@/lib/api/${clientFile(apiVar(mod))}'
import { ${configVar(mod)} } from '../config'

/** The fields of a ${mod.name} record it has, read-only; the page header shows its name, status and stats. */
export function DataTab({ id }: { id: string }) {
  const { data: row, error, refetch } = useQuery(${detailQuery(mod)})
${usesFormat ? '  const format = useFormat()\n' : ''}
  // the padding of the app's other tab contents
  return (
    <div className='p-4 lg:p-6'>
      {error ? (
        <QueryErrorState error={error} onRetry={refetch} />
      ) : !row ? (
        <LoadingSkeleton shape='card' />
      ) : (
        <DetailCard
          layout='vertical'
          hideEmpty
          fieldLayout='2-col'
          fields={[
${fields.join('\n')}
          ]}
        />
      )}
    </div>
  )
}
`
}

/** An owned stub for a declared tab other than \`data\`: created once, the app fills it. */
export function renderOwnedTab(mod: NormalizedModule, tab: { id: string; label: string }): string {
  return `'use client'

/**
 * The "${tab.label}" tab of the ${mod.name} detail page. Created once by
 * \`telamonjs generate module\`: yours to fill; it gets the record's id.
 */
export function ${tabComponent(tab.id)}(_props: { id: string }) {
  return null
}
`
}

/** \`_components/<Name>Tab.tsx\` of a sub-resource: its list, embedded in the tab of the parent of \`fieldName\`; \`owner\`: that parent's module, when it is generated. */
export function renderChildTab(mod: NormalizedModule, fieldName?: string, owner?: NormalizedModule): string {
  const view = parentView(mod, fieldName)
  const parent = field(mod, view.parent.field)
  // the create dialog names the parent, from the record its detail page has loaded
  const named = mod.readOnly ? undefined : owner
  const text = named && /\bfmtText\b|\bmsg\(/.exec(displayValue(named, 'record', 'undefined'))?.[0].replace('(', '')
  const i18n = [...(text ? [text] : []), ...(mod.list.footer ? ['Msg'] : [])]
  const self = named?.name === mod.name
  return `'use client'

import { useMemo } from 'react'
${named ? "import { useQuery } from '@tanstack/react-query'\n" : ''}import { ListPage } from '@telamonjs/ui'
${i18n.length ? `import { ${i18n.join(', ')} } from '@telamonjs/ui/i18n'\n` : ''}${
    named
      ? `import { ${apiVar(named)} } from '@/lib/api/${clientFile(apiVar(named))}'\n${self ? '' : `import { ${configVar(named)} } from '@/app/admin/${named.name}/config'\n`}`
      : ''
  }import { ${self ? `${configVar(mod)}, ` : ''}${view.factory} } from '../config'

/**
 * The ${mod.name} of one ${parent.name}, in a tab of its detail page
 * (registered with one line in that page's tabs.ts).
 *
 * AdminTabs keeps every tab mounted: \`dialogUrlSync={false}\` stops two lists
 * from both opening on one \`?edit=\`, and the toolbar's add button exists once
 * per mounted list (inactive tabs are hidden, so role queries see only the
 * active one; text and test-id queries see them all).
 */
export function ${view.component}({ id }: { id: string }) {
${
    named
      ? `  // the record its page loads, read from the cache (\`enabled: false\`: never a request from here); no name until it arrives
  const { data: record } = useQuery(${detailQuery(named).replace(/ }$/, ', enabled: false }')})
  const config = useMemo(() => ${view.factory}(id, record ? (${displayValue(named, 'record', 'undefined')}) : undefined), [id, record])`
      : `  const config = useMemo(() => ${view.factory}(id), [id])`
  }
  return <ListPage config={config} embedded dialogUrlSync={false}${mod.list.footer ? ` ${footerProp(mod)}` : ''} />
}
`
}
