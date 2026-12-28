/**
 * Validation of a `generate module` definition. The `@telamonjs/cli/module`
 * types catch most mistakes in the editor; this catches the rest (and the
 * definitions written without types) with one message per offending key.
 */
import type { ModuleColor, ModuleDefinition, ModuleFieldType } from '../../../module/index.js'

export interface ModuleIssue {
  /** Dotted key path inside the definition, e.g. `fields.name.type`; `''` for the whole value. */
  path: string
  message: string
}

export interface ValidateModuleOptions {
  /** Names of every module definition in the project; enables the unknown-ref check. */
  modules?: string[]
  /** Extra reserved field names (from presets). */
  reserved?: string[]
}

export const FIELD_TYPES: readonly ModuleFieldType[] = ['text', 'date', 'datetime', 'boolean', 'int', 'decimal', 'money', 'coordinate', 'enum', 'json', 'ref']
export const RESERVED_FIELDS: readonly string[] = ['id', 'createdAt', 'updatedAt']

const COMMON_KEYS = ['type', 'label', 'optional', 'description', 'hidden']
// `placeholder` on every type but boolean (a switch has no placeholder)
const TYPE_KEYS: Record<ModuleFieldType, string[]> = {
  text: ['pattern', 'maxLength', 'transform', 'default', 'placeholder'],
  date: ['default', 'placeholder'],
  datetime: ['placeholder'],
  boolean: ['default'],
  int: ['min', 'max', 'default', 'placeholder'],
  decimal: ['precision', 'scale', 'min', 'max', 'default', 'placeholder'],
  money: ['currency', 'min', 'max', 'default', 'placeholder'],
  coordinate: ['axis', 'placeholder'],
  enum: ['values', 'multiple', 'default', 'open', 'placeholder'],
  json: ['placeholder'],
  ref: ['module', 'model', 'client', 'display', 'placeholder'],
}
const TOP_KEYS = ['name', 'model', 'label', 'description', 'display', 'fields', 'server', 'unique', 'index', 'list', 'detail', 'parent', 'permissions', 'menu', 'color', 'view', 'insertOnly', 'readOnly', 'form', 'spec', 'own', 'meta']
/** `ModuleColor`: the ui's `ColorPreset`. */
export const COLORS: readonly ModuleColor[] = ['blue', 'indigo', 'purple', 'violet', 'green', 'emerald', 'teal', 'cyan', 'orange', 'amber', 'red', 'rose', 'pink', 'gray', 'slate']

const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const PASCAL = /^[A-Z][A-Za-z0-9]*$/
const CAMEL = /^[a-z][A-Za-z0-9]*$/
// Enum values become message keys (`<ns>.options.<field>.<value>`): no dots.
const ENUM_VALUE = /^[A-Za-z0-9_-]+$/
const INT4 = 2 ** 31
const isInt4 = (v: unknown): v is number => Number.isInteger(v) && Math.abs(v as number) < INT4
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isPosInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0

function isRegExpSource(v: unknown): boolean {
  if (typeof v !== 'string') return false
  try {
    new RegExp(v)
    return true
  } catch {
    return false
  }
}

function isCalendarDate(v: unknown): boolean {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

/** Every problem in `input`, in definition order; `[]` when it is valid. */
export function validateModule(input: unknown, options: ValidateModuleOptions = {}): ModuleIssue[] {
  const issues: ModuleIssue[] = []
  const add = (path: string, message: string) => issues.push({ path, message })
  if (!isObj(input)) {
    add('', 'a module definition must be an object (export default defineModule({ … }))')
    return issues
  }
  const d = input

  for (const key of Object.keys(d)) {
    if (!TOP_KEYS.includes(key)) add(key, `unknown key "${key}" (expected one of: ${TOP_KEYS.join(', ')})`)
  }
  if (d.name === undefined) add('name', 'is required (kebab-case, e.g. "communities")')
  else if (typeof d.name !== 'string' || !KEBAB.test(d.name)) add('name', `must be kebab-case, e.g. "communities" (got ${JSON.stringify(d.name)})`)
  if (typeof d.model !== 'string' || !PASCAL.test(d.model)) add('model', `must be a PascalCase Prisma model name, e.g. "Community" (got ${JSON.stringify(d.model)})`)
  if (!isObj(d.label)) add('label', 'must be { one, other }: the singular and plural labels')
  else {
    for (const k of ['one', 'other']) if (!isText(d.label[k])) add(`label.${k}`, 'must be a non-empty string')
    if (d.label.new !== undefined && !isText(d.label.new)) add('label.new', 'must be a non-empty string (the create title, e.g. "New order")')
    const c = d.label.counter
    if (c !== undefined && !(isObj(c) && isText(c.one) && isText(c.other) && Object.keys(c).length === 2)) {
      add('label.counter', 'must be { one, other }: the noun after the count, e.g. { one: "item", other: "items" }')
    }
    for (const k of Object.keys(d.label)) if (!['one', 'other', 'new', 'counter'].includes(k)) add(`label.${k}`, `unknown key "${k}" (expected one of: one, other, new, counter)`)
  }

  // ── fields ────────────────────────────────────────────────────────────────
  const fields: Record<string, Obj> = {}
  const reserved = new Set([...RESERVED_FIELDS, ...(options.reserved ?? [])])
  if (!isObj(d.fields) || Object.keys(d.fields).length === 0) {
    add('fields', 'must declare at least one field')
  } else {
    const names = Object.keys(d.fields)
    for (const [name, raw] of Object.entries(d.fields)) {
      const at = `fields.${name}`
      if (!CAMEL.test(name)) add(at, `field names must be camelCase identifiers (got "${name}")`)
      if (reserved.has(name)) add(at, `"${name}" is reserved (${[...reserved].join(', ')})`)
      if (!isObj(raw)) {
        add(at, 'must be an object with a type and a label')
        continue
      }
      fields[name] = raw
      const type = raw.type as ModuleFieldType
      if (!FIELD_TYPES.includes(type)) {
        add(`${at}.type`, `unknown type ${JSON.stringify(raw.type)} (expected one of: ${FIELD_TYPES.join(', ')})`)
        continue
      }
      for (const key of Object.keys(raw)) {
        if (!COMMON_KEYS.includes(key) && !TYPE_KEYS[type].includes(key)) add(at, `unknown key "${key}" for a ${type} field`)
      }
      if (!isText(raw.label)) add(`${at}.label`, 'must be a non-empty string')
      if (raw.optional !== undefined && typeof raw.optional !== 'boolean') add(`${at}.optional`, 'must be a boolean')
      if (raw.description !== undefined && typeof raw.description !== 'string') add(`${at}.description`, 'must be a string')
      if (raw.placeholder !== undefined && !isText(raw.placeholder)) add(`${at}.placeholder`, 'must be a non-empty string, e.g. "00000-000"')
      if (raw.hidden !== undefined && !(Array.isArray(raw.hidden) && raw.hidden.every(h => h === 'list' || h === 'form'))) {
        add(`${at}.hidden`, "must be an array of 'list' | 'form'")
      }
      checkField(name, type, raw, d.name, names, reserved, options, add)
    }
  }
  const known = Object.keys(fields)
  const typeOf = (name: string) => fields[name]?.type as ModuleFieldType | undefined
  /** Why a field cannot name a row, be part of a unique or sort the list: a JSON value or a list has no order. */
  const unordered = (name: string): string | undefined =>
    typeOf(name) === 'json' ? `"${name}" is a json field` : fields[name]?.multiple === true ? `"${name}" is a multiple enum` : undefined

  // ── server ────────────────────────────────────────────────────────────────
  const server: string[] = []
  if (d.server !== undefined) {
    if (!isObj(d.server) || (d.server.fields !== undefined && !Array.isArray(d.server.fields))) {
      add('server', 'must be { fields: [{ name, type, attributes? }] }: Prisma columns only the server writes')
    } else {
      const columns = new Map(known.filter(n => typeOf(n) === 'ref').map(n => [`${n}Id`, n]))
      ;((d.server.fields ?? []) as unknown[]).forEach((f, i) => {
        const at = `server.fields[${i}]`
        if (!isObj(f)) return add(at, 'must be { name, type, attributes? }')
        for (const key of Object.keys(f)) if (!['name', 'type', 'attributes'].includes(key)) add(at, `unknown key "${key}" (expected one of: name, type, attributes)`)
        const name = f.name
        if (typeof name !== 'string' || !CAMEL.test(name)) add(`${at}.name`, `must be a camelCase column name (got ${JSON.stringify(name)})`)
        else if (known.includes(name)) add(`${at}.name`, `"${name}" is already a field`)
        else if (columns.has(name)) add(`${at}.name`, `"${name}" is the column of ref "${columns.get(name)}"`)
        else if (reserved.has(name)) add(`${at}.name`, `"${name}" is reserved (${[...reserved].join(', ')})`)
        else if (server.includes(name)) add(`${at}.name`, `repeats "${name}"`)
        else server.push(name)
        if (!isText(f.type)) add(`${at}.type`, 'must be a Prisma type, e.g. "String" or "String?"')
        if (f.attributes !== undefined && typeof f.attributes !== 'string') add(`${at}.attributes`, 'must be a string, e.g. "@db.Char(64)"')
      })
    }
  }

  /** Checks a list of field names; `accept` returns an error message for a field it refuses. `extra`: other accepted names. */
  const fieldList = (path: string, value: unknown, accept?: (name: string, type: ModuleFieldType) => string | undefined, extra: string[] = []) => {
    if (!Array.isArray(value)) return add(path, 'must be an array of field names')
    const seen = new Set<unknown>()
    for (const name of value) {
      if (seen.has(name)) add(path, `repeats ${JSON.stringify(name)}`)
      seen.add(name)
      if (typeof name !== 'string' || !(known.includes(name) || extra.includes(name))) {
        add(path, `${JSON.stringify(name)} is not a field (fields: ${[...known, ...extra].join(', ')})`)
        continue
      }
      const type = typeOf(name)
      const refusal = type && accept?.(name, type)
      if (refusal) add(path, refusal)
    }
  }

  if (d.display !== undefined) {
    if (typeof d.display !== 'string' || !known.includes(d.display)) add('display', `${JSON.stringify(d.display)} is not a field`)
    else if (typeOf(d.display) === 'ref' && fields[d.display].optional === true) add('display', `"${d.display}" must be required: a ref names the row with its parent`)
    else if (unordered(d.display)) add('display', `${unordered(d.display)}: display names a row with a single value`)
  }

  // ── unique ────────────────────────────────────────────────────────────────
  if (d.unique !== undefined) {
    if (!Array.isArray(d.unique)) add('unique', 'must be an array of { fields, message }')
    else
      d.unique.forEach((u: unknown, i) => {
        const at = `unique[${i}]`
        if (!isObj(u)) return add(at, 'must be { fields, message }')
        if (!Array.isArray(u.fields) || u.fields.length === 0) add(`${at}.fields`, 'must be a non-empty array of field names')
        else fieldList(`${at}.fields`, u.fields, (n) => (unordered(n) ? `${unordered(n)}; a unique compares single values` : undefined), server)
        if (!isText(u.message)) add(`${at}.message`, 'must be a non-empty string (answered with 409 Conflict)')
        if (u.where !== undefined) {
          if (!isObj(u.where) || Object.keys(u.where).length === 0) add(`${at}.where`, 'must map at least one field to a value, e.g. { status: "active" }')
          else
            for (const [name, value] of Object.entries(u.where)) {
              if (!known.includes(name) && !server.includes(name)) add(`${at}.where`, `"${name}" is not a field (fields: ${[...known, ...server].join(', ')})`)
              else if (unordered(name)) add(`${at}.where`, `${unordered(name)}; a partial unique compares single values`)
              else if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) add(`${at}.where.${name}`, 'must be a string, number, boolean or null')
              else if (typeOf(name) === 'enum' && isObj(fields[name].values) && !(fields[name].open && isText(value)) && !Object.keys(fields[name].values as Obj).includes(value as string)) {
                add(`${at}.where.${name}`, `must be one of: ${Object.keys(fields[name].values as Obj).join(', ')}`)
              }
            }
        }
      })
  }

  // ── index ─────────────────────────────────────────────────────────────────
  if (d.index !== undefined) {
    if (!Array.isArray(d.index)) add('index', 'must be an array of field-name lists, e.g. [["status", "createdAt"]]')
    else
      d.index.forEach((cols: unknown, i) => {
        if (Array.isArray(cols) && cols.length === 0) add(`index[${i}]`, 'must be a non-empty array of field names')
        else fieldList(`index[${i}]`, cols, (n) => (unordered(n) ? `${unordered(n)}; an index of the generator orders single values` : undefined), [...server, 'createdAt', 'updatedAt'])
      })
  }

  // ── list ──────────────────────────────────────────────────────────────────
  const filters: unknown[] = isObj(d.list) && Array.isArray(d.list.filters) ? d.list.filters : []
  for (const [n, f] of Object.entries(fields)) {
    if (isObj(f) && isObj(f.open) && f.open.filterOptions !== undefined && !filters.includes(n)) add(`fields.${n}.open.filterOptions`, `"${n}" is not in list.filters`)
  }
  if (d.list !== undefined) {
    if (!isObj(d.list)) add('list', 'must be an object { columns, search, sort, filters, toolbarFilters, extraFilters, status, empty, footer }')
    else {
      const l = d.list
      for (const key of Object.keys(l)) if (!['columns', 'search', 'sort', 'filters', 'toolbarFilters', 'extraFilters', 'status', 'empty', 'footer', 'reorder', 'rowHref'].includes(key)) add('list', `unknown key "${key}"`)
      if (l.reorder !== undefined) validateReorder(l.reorder, d, filters, fields, add)
      if (l.footer !== undefined && !isText(l.footer)) add('list.footer', 'must be a non-empty string')
      if (l.empty !== undefined) {
        if (!isObj(l.empty)) add('list.empty', 'must be { title, description?, icon? }')
        else {
          for (const key of Object.keys(l.empty)) if (!['title', 'description', 'icon'].includes(key)) add('list.empty', `unknown key "${key}"`)
          if (!isText(l.empty.title)) add('list.empty.title', 'must be a non-empty string')
          for (const key of ['description', 'icon']) if (l.empty[key] !== undefined && !isText(l.empty[key])) add(`list.empty.${key}`, 'must be a non-empty string')
        }
      }
      if (l.columns !== undefined) fieldList('list.columns', l.columns)
      if (l.search !== undefined) fieldList('list.search', l.search, (n, t) => (t === 'text' ? undefined : `"${n}" is a ${t} field; search accepts text fields only`))
      if (l.filters !== undefined) {
        fieldList(
          'list.filters',
          l.filters,
          (n, t) =>
            t === 'ref' || t === 'enum' || t === 'boolean' || t === 'date' || t === 'datetime'
              ? undefined
              : `"${n}" is a ${t} field; filters accept ref, enum, boolean, date or datetime fields and createdAt`,
          ['createdAt']
        )
        validateDateFilters(filters, isObj(l.extraFilters) ? Object.keys(l.extraFilters) : [], typeOf, add)
      }
      if (l.toolbarFilters !== undefined) validateToolbarFilters(l.toolbarFilters, filters, isObj(l.status) ? l.status.field : undefined, typeOf, add)
      if (l.status !== undefined) validateStatus(l.status, filters, fields, add)
      if (l.rowHref !== undefined && typeof l.rowHref !== 'boolean') add('list.rowHref', 'must be a boolean: the row links to the detail page')
      else if (l.rowHref && d.detail === undefined) add('list.rowHref', "needs detail: { tabs: [{ id: 'data', label: '…', order: 10 }] }, the page the row opens")
      if (l.extraFilters !== undefined) validateExtraFilters(l.extraFilters, fields, server, reserved, add)
      if (l.sort !== undefined) {
        if (!isObj(l.sort)) add('list.sort', "must be { by, order: 'asc' | 'desc' }")
        else {
          const by = l.sort.by
          const sortable = by === 'createdAt' || by === 'updatedAt' || (typeof by === 'string' && known.includes(by) && typeOf(by) !== 'ref' && !unordered(by))
          if (!sortable) add('list.sort.by', `${JSON.stringify(by)} is not sortable (a field other than ref, json or multiple enum; createdAt or updatedAt)`)
          if (l.sort.order !== 'asc' && l.sort.order !== 'desc') add('list.sort.order', "must be 'asc' | 'desc'")
        }
      }
    }
  }

  if (d.description !== undefined && !isText(d.description)) add('description', 'must be a non-empty string')

  // ── detail ────────────────────────────────────────────────────────────────
  if (d.detail !== undefined) {
    if (!isObj(d.detail) || !Array.isArray(d.detail.tabs)) add('detail', 'must be { tabs: [{ id, label, order }] }')
    else if (!d.detail.tabs.length) add('detail.tabs', "must list at least one tab, e.g. { id: 'data', label: 'Dados', order: 10 }")
    else {
      const ids = new Set<unknown>()
      d.detail.tabs.forEach((t: unknown, i) => {
        const at = `detail.tabs[${i}]`
        if (!isObj(t)) return add(at, 'must be { id, label, order }')
        if (typeof t.id !== 'string' || !CAMEL.test(t.id)) add(`${at}.id`, `must be a camelCase identifier (got ${JSON.stringify(t.id)})`)
        else if (ids.has(t.id)) add(`${at}.id`, `repeats "${t.id}"`)
        ids.add(t.id)
        if (!isText(t.label)) add(`${at}.label`, 'must be a non-empty string')
        if (typeof t.order !== 'number') add(`${at}.order`, 'must be a number')
      })
    }
    if (isObj(d.detail)) {
      for (const key of Object.keys(d.detail)) if (!['tabs', 'layout', 'defaultTab'].includes(key)) add('detail', `unknown key "${key}" (expected one of: tabs, layout, defaultTab)`)
      if (d.detail.layout !== undefined && d.detail.layout !== 'tabs' && d.detail.layout !== 'rail') add('detail.layout', "must be 'tabs' | 'rail'")
      // with tabs the lowest order already opens first; the rail's default is the launcher
      if (d.detail.defaultTab !== undefined) {
        if (d.detail.layout !== 'rail') add('detail.defaultTab', "only with layout: 'rail' (with tabs, the tab with the lowest order opens first)")
        else if (typeof d.detail.defaultTab !== 'string' || !d.detail.defaultTab) add('detail.defaultTab', "must be a tab id, e.g. 'data'")
      }
    }
  }

  // ── parent ────────────────────────────────────────────────────────────────
  if (d.parent !== undefined) {
    const many = Array.isArray(d.parent)
    if (many && (d.parent as unknown[]).length === 0) add('parent', 'must list at least one parent')
    const seen = new Set<unknown>()
    ;(many ? (d.parent as unknown[]) : [d.parent]).forEach((p, i) => {
      const at = many ? `parent[${i}]` : 'parent'
      if (!isObj(p)) return add(at, 'must be { field, tab?, standalone? }')
      if (typeof p.field !== 'string' || typeOf(p.field) !== 'ref') add(`${at}.field`, `must name a ref field (got ${JSON.stringify(p.field)})`)
      else if (seen.has(p.field)) add(`${at}.field`, `repeats "${p.field}"`)
      else if (!filters.includes(p.field)) add(`${at}.field`, `add "${p.field}" to list.filters: a sub-resource is listed through ?${p.field}Id=`)
      seen.add(p.field)
      if (p.tab !== undefined) {
        if (!isObj(p.tab)) add(`${at}.tab`, 'must be { label, order }')
        else {
          if (!isText(p.tab.label)) add(`${at}.tab.label`, 'must be a non-empty string')
          if (typeof p.tab.order !== 'number') add(`${at}.tab.order`, 'must be a number')
        }
      }
      if (p.standalone !== undefined && typeof p.standalone !== 'boolean') add(`${at}.standalone`, 'must be a boolean')
    })
  }

  // ── permissions, menu, own, meta ──────────────────────────────────────────
  if (d.permissions !== undefined) {
    if (!isObj(d.permissions)) add('permissions', 'must be { read?, write?, extra? }')
    else {
      for (const k of ['read', 'write']) if (d.permissions[k] !== undefined && !isText(d.permissions[k])) add(`permissions.${k}`, 'must be a non-empty string')
      const extra = d.permissions.extra
      if (extra !== undefined) {
        if (!Array.isArray(extra)) add('permissions.extra', 'must be an array of { code, description }')
        else extra.forEach((p, i) => {
          if (!isObj(p) || !isText(p.code) || !isText(p.description)) add(`permissions.extra[${i}]`, 'must be { code, description } with non-empty strings')
        })
      }
    }
  }
  if (d.menu !== undefined) {
    if (!isObj(d.menu)) add('menu', 'must be { icon?, group?, order?, entry? }')
    else {
      for (const k of ['icon', 'group']) if (d.menu[k] !== undefined && !isText(d.menu[k])) add(`menu.${k}`, 'must be a non-empty string')
      if (d.menu.order !== undefined && typeof d.menu.order !== 'number') add('menu.order', 'must be a number')
      if (d.menu.entry !== undefined && typeof d.menu.entry !== 'boolean') add('menu.entry', 'must be a boolean (false: no menu entry)')
    }
  }
  if (d.color !== undefined && !(COLORS as readonly unknown[]).includes(d.color)) add('color', `must be one of: ${COLORS.join(', ')}`)
  if (d.view !== undefined) {
    if (!isObj(d.view)) add('view', 'must be { stats? }')
    else {
      for (const key of Object.keys(d.view)) if (key !== 'stats') add('view', `unknown key "${key}" (expected: stats)`)
      if (d.view.stats !== undefined) {
        // a stat card shows one plain value: an instant needs the app's time zone (a hook), a list or JSON has no single value
        fieldList('view.stats', d.view.stats, (n, t) => unordered(n) ?? (t === 'datetime' ? `"${n}" is a datetime field; a stat card shows a single plain value` : undefined))
        if (Array.isArray(d.view.stats) && d.view.stats.length > 4) add('view.stats', 'lists at most 4 fields (the header has room for 4 cards)')
      }
    }
  }
  if (d.insertOnly !== undefined && typeof d.insertOnly !== 'boolean') add('insertOnly', 'must be a boolean')
  if (d.readOnly !== undefined && typeof d.readOnly !== 'boolean') add('readOnly', 'must be a boolean')
  if (d.readOnly === true && d.insertOnly === true) add('readOnly', 'cannot be combined with insertOnly: a read-only module has no create either (drop insertOnly, or readOnly)')
  if (d.form !== undefined) validateForm(d.form, d.readOnly === true, reorderField(d), fields, fieldList, add)
  if (d.spec !== undefined) {
    if (!isObj(d.spec)) add('spec', 'must be { body?, change?, together?, remove? }: JS expression sources and field groups for the generated spec')
    else
      for (const [k, v] of Object.entries(d.spec)) {
        if (k === 'together') {
          if (!Array.isArray(v)) add('spec.together', "must be an array of field groups, e.g. [['operator', 'product']]")
          else v.forEach((g: unknown, i) => fieldList(`spec.together[${i}]`, g))
        } else if (k !== 'body' && k !== 'change' && k !== 'remove') add('spec', `unknown key "${k}" (expected one of: body, change, together, remove)`)
        else if (!isText(v)) add(`spec.${k}`, 'must be the source of a JS expression, e.g. "{ weekday: 3 }"')
      }
  }
  if (d.own !== undefined && !(Array.isArray(d.own) && d.own.every(isText))) add('own', "must be an array of file names, e.g. ['page.tsx']")
  if (d.meta !== undefined && !isObj(d.meta)) add('meta', 'must be an object')

  return issues
}

/**
 * `form`: titled sections that place every form field (not hidden from the
 * form) exactly once — a field missing from every section is refused, so a new
 * field never lands in a section nobody chose — and `tabs`.
 */
function validateForm(
  form: unknown,
  readOnly: boolean,
  /** `list.reorder.field`: out of the form, the server writes it. */
  position: string | undefined,
  fields: Record<string, Obj>,
  fieldList: (path: string, value: unknown, accept?: (name: string, type: ModuleFieldType) => string | undefined) => void,
  add: (path: string, message: string) => void,
): void {
  if (!isObj(form)) return add('form', 'must be { sections?, tabs? }')
  if (readOnly) add('form', 'a readOnly module has no form (drop form, or readOnly)')
  for (const key of Object.keys(form)) if (key !== 'sections' && key !== 'tabs') add('form', `unknown key "${key}" (expected one of: sections, tabs)`)
  if (form.tabs !== undefined && typeof form.tabs !== 'boolean') add('form.tabs', 'must be a boolean')
  else if (form.tabs !== undefined && !(Array.isArray(form.sections) && form.sections.length > 1)) add('form.tabs', 'needs two or more form.sections (a tab per section)')
  if (form.tabs === true && Array.isArray(form.sections) && form.sections.some(s => isObj(s) && s.column !== undefined)) {
    add('form.tabs', 'a tab shows one section: drop tabs, or the column of the sections')
  }
  if (form.sections === undefined) return
  if (!Array.isArray(form.sections) || form.sections.length === 0) return add('form.sections', 'must list at least one section { label, description?, icon?, column?, fields }')
  const hiddenFromForm = (name: string) => {
    const hidden = fields[name].hidden
    return Array.isArray(hidden) && hidden.includes('form')
  }
  const placed = new Map<string, number>()
  form.sections.forEach((section: unknown, i) => {
    const at = `form.sections[${i}]`
    if (!isObj(section)) return add(at, 'must be { label, description?, icon?, column?, fields }')
    for (const key of Object.keys(section)) if (!['label', 'description', 'icon', 'column', 'fields'].includes(key)) add(at, `unknown key "${key}" (expected one of: label, description, icon, column, fields)`)
    if (!isText(section.label)) add(`${at}.label`, 'must be a non-empty string')
    for (const key of ['description', 'icon']) if (section[key] !== undefined && !isText(section[key])) add(`${at}.${key}`, 'must be a non-empty string')
    if (section.column !== undefined && section.column !== 1 && section.column !== 2) add(`${at}.column`, 'must be 1 (left) or 2 (right)')
    if (!Array.isArray(section.fields) || section.fields.length === 0) return add(`${at}.fields`, 'must be a non-empty array of field names')
    fieldList(`${at}.fields`, section.fields, name => {
      if (name === position) return `"${name}" is out of the form (list.reorder.field: the server writes the position)`
      if (hiddenFromForm(name)) return `"${name}" is hidden from the form`
      if (placed.has(name)) return `"${name}" is already in form.sections[${placed.get(name)}]: a field goes in one section`
      placed.set(name, i)
      return undefined
    })
  })
  const missing = Object.keys(fields).filter(name => !placed.has(name) && !hiddenFromForm(name) && name !== position)
  if (missing.length) add('form.sections', `misses ${missing.map(n => `"${n}"`).join(', ')}: every form field goes in one section`)
}

function checkField(
  name: string,
  type: ModuleFieldType,
  f: Obj,
  moduleName: unknown,
  names: string[],
  reserved: Set<string>,
  options: ValidateModuleOptions,
  add: (path: string, message: string) => void,
): void {
  const at = `fields.${name}`
  const def = f.default
  switch (type) {
    case 'text':
      if (f.pattern !== undefined && !isRegExpSource(f.pattern)) add(`${at}.pattern`, `${JSON.stringify(f.pattern)} is not a valid regular expression`)
      if (f.maxLength !== undefined && !isPosInt(f.maxLength)) add(`${at}.maxLength`, 'must be a positive integer')
      if (f.transform !== undefined && f.transform !== 'upper' && f.transform !== 'lower') add(`${at}.transform`, "must be 'upper' | 'lower'")
      if (def !== undefined && typeof def !== 'string') add(`${at}.default`, 'must be a string')
      break
    case 'date':
      if (def !== undefined && !isCalendarDate(def)) add(`${at}.default`, `must be a real day as 'YYYY-MM-DD' (got ${JSON.stringify(def)})`)
      break
    case 'boolean':
      if (def !== undefined && typeof def !== 'boolean') add(`${at}.default`, 'must be a boolean')
      break
    case 'int':
    case 'money':
      if (type === 'money' && f.currency !== undefined && !(typeof f.currency === 'string' && /^[A-Z]{3}$/.test(f.currency))) {
        add(`${at}.currency`, 'must be an ISO 4217 code, e.g. "EUR"')
      }
      checkRange(at, f, isInt4, 'an integer in the int4 range', add)
      break
    case 'decimal': {
      if (f.precision !== undefined && !isPosInt(f.precision)) add(`${at}.precision`, 'must be a positive integer')
      const precision = isPosInt(f.precision) ? f.precision : 14
      if (f.scale !== undefined && !(Number.isInteger(f.scale) && (f.scale as number) >= 0 && (f.scale as number) <= precision)) {
        add(`${at}.scale`, `must be an integer between 0 and precision (${precision})`)
      }
      checkRange(at, f, isNumber, 'a number', add)
      break
    }
    case 'coordinate':
      if (f.axis !== 'lat' && f.axis !== 'lng') add(`${at}.axis`, "is required: 'lat' | 'lng'")
      break
    case 'enum':
      if (f.multiple !== undefined && typeof f.multiple !== 'boolean') add(`${at}.multiple`, 'must be a boolean')
      if (!isObj(f.values)) add(`${at}.values`, 'must be an object of value → label, e.g. { active: "Ativo" }')
      else if (Object.keys(f.values).length === 0) add(`${at}.values`, 'must declare at least one value')
      else {
        for (const [value, label] of Object.entries(f.values)) {
          if (!ENUM_VALUE.test(value)) add(`${at}.values.${value}`, 'values may only use letters, digits, "_" and "-"')
          if (!isText(label)) add(`${at}.values.${value}`, 'the label must be a non-empty string')
        }
        const values = Object.keys(f.values)
        if (f.multiple === true) {
          if (def !== undefined && !(Array.isArray(def) && def.every((v) => values.includes(v)))) add(`${at}.default`, `must be an array of: ${values.join(', ')}`)
        } else if (def !== undefined && !values.includes(def as string)) add(`${at}.default`, `must be one of: ${values.join(', ')}`)
      }
      if (f.open !== undefined) checkOpen(`${at}.open`, f.open, add)
      break
    case 'ref': {
      const column = `${name}Id`
      if (names.includes(column)) add(`fields.${column}`, `duplicates the column of ref "${name}" (${column})`)
      if (reserved.has(column)) add(at, `its column "${column}" is reserved`)
      const explicit = ['model', 'client', 'display'].filter(k => f[k] !== undefined)
      if (explicit.length > 0 && explicit.length < 3) add(at, 'a hand-written parent needs all three of model, client and display')
      if (typeof f.module !== 'string' || !KEBAB.test(f.module)) add(`${at}.module`, 'must be the parent module name in kebab-case')
      else if (f.module === moduleName) {
        if (f.optional !== true) add(`${at}.optional`, `"${f.module}" refers to the module itself: it must be optional (the first row has no parent)`)
      } else if (options.modules && !options.modules.includes(f.module) && explicit.length === 0) {
        add(`${at}.module`, `unknown module "${f.module}": add its definition, or name the hand-written parent's model, client and display`)
      }
      break
    }
  }
}

/** `open` of an enum: the app's validator and options loaders, each with its import line. */
function checkOpen(at: string, open: unknown, add: (path: string, message: string) => void): void {
  if (!isObj(open)) return add(at, 'must be { validator, options, filterOptions? }')
  const keys = ['validator', 'options', 'filterOptions']
  for (const key of Object.keys(open)) if (!keys.includes(key)) add(at, `unknown key "${key}" (expected one of: ${keys.join(', ')})`)
  for (const key of keys) {
    const value = open[key]
    if (key === 'filterOptions' && value === undefined) continue
    const code = key === 'validator' ? 'decorator' : 'loader'
    if (!isObj(value) || !isText(value.import) || !isText(value[code]) || Object.keys(value).length !== 2) add(`${at}.${key}`, `must be { import, ${code} }, both non-empty strings`)
    else if (!value.import.startsWith('import ')) add(`${at}.${key}`, `import must be the whole line, e.g. "import { x } from '...'"`)
    else if (code === 'decorator' && !(value.decorator as string).startsWith('@')) add(`${at}.${key}`, 'decorator must start with "@", e.g. "@IsColor()"')
  }
}

/** `min`, `max` and `default` of a numeric field: each `is` a value, `min ≤ max`, the default between them. */
function checkRange(at: string, f: Obj, is: (v: unknown) => v is number, what: string, add: (path: string, message: string) => void): void {
  for (const key of ['min', 'max', 'default']) if (f[key] !== undefined && !is(f[key])) add(`${at}.${key}`, `must be ${what}`)
  const [min, max, def] = [f.min, f.max, f.default].map((v) => (is(v) ? v : undefined))
  if (min !== undefined && max !== undefined && min > max) add(`${at}.min`, `must not be greater than max (${max})`)
  else if (def !== undefined && ((min !== undefined && def < min) || (max !== undefined && def > max))) add(`${at}.default`, 'must be between min and max')
}

/** Returns `input` when valid; otherwise throws one error listing every issue, prefixed with `file`. */
export function assertValidModule(input: unknown, options: ValidateModuleOptions & { file?: string } = {}): ModuleDefinition {
  const issues = validateModule(input, options)
  if (issues.length === 0) return input as ModuleDefinition
  const head = `${options.file ? `${options.file}: ` : ''}invalid module definition (${issues.length} issue${issues.length === 1 ? '' : 's'})`
  throw new Error([head, ...issues.map(i => `  - ${i.path || '(definition)'}: ${i.message}`)].join('\n'))
}

/** `list.reorder.field` of a raw definition, when it names one. */
const reorderField = (d: Obj): string | undefined => {
  const r = isObj(d.list) && isObj(d.list.reorder) ? d.list.reorder.field : undefined
  return typeof r === 'string' ? r : undefined
}

/**
 * `list.reorder`: a required int the server writes (the position, 0..n-1) and,
 * optionally, the required ref of list.filters the order lives inside. The API
 * rewrites every position of a group: a unique on it would refuse the swaps.
 */
function validateReorder(reorder: unknown, d: Obj, filters: unknown[], fields: Record<string, Obj>, add: (key: string, message: string) => void): void {
  if (!isObj(reorder)) return add('list.reorder', 'must be { field, within? }')
  for (const key of Object.keys(reorder)) if (key !== 'field' && key !== 'within') add('list.reorder', `unknown key "${key}" (expected one of: field, within)`)
  if (d.readOnly === true) add('list.reorder', 'a readOnly module has no write route to save an order (drop list.reorder, or readOnly)')
  if (d.insertOnly === true) add('list.reorder', 'an insertOnly module never updates a row, and an order rewrites the positions (drop list.reorder, or insertOnly)')
  const { field, within } = reorder
  const f = typeof field === 'string' ? fields[field] : undefined
  if (!f) add('list.reorder.field', `${JSON.stringify(field)} is not a field (fields: ${Object.keys(fields).join(', ')})`)
  else if (f.type !== 'int') add('list.reorder.field', `"${String(field)}" is a ${String(f.type)} field; the position is an int field`)
  else if (f.optional === true) add('list.reorder.field', `"${String(field)}" must be required: every row has a position (drop optional)`)
  if (f && Array.isArray(d.unique)) {
    d.unique.forEach((u, i) => {
      if (isObj(u) && Array.isArray(u.fields) && u.fields.includes(field)) add('list.reorder.field', `"${String(field)}" is in unique[${i}]: saving an order swaps positions, which a unique refuses`)
    })
  }
  if (within === undefined) return
  const w = typeof within === 'string' ? fields[within] : undefined
  if (!w) add('list.reorder.within', `${JSON.stringify(within)} is not a field (fields: ${Object.keys(fields).join(', ')})`)
  else if (w.type !== 'ref') add('list.reorder.within', `"${String(within)}" is a ${String(w.type)} field; within names a ref (the parent the order lives inside)`)
  else if (w.optional === true) add('list.reorder.within', `"${String(within)}" must be required: every row belongs to the group of one parent`)
  else if (!filters.includes(within)) add('list.reorder.within', `add "${String(within)}" to list.filters: the list is reordered filtered by it`)
}

const TONES = ['neutral', 'info', 'success', 'warning', 'danger', 'purple']

/** Query parameters of the list and URL parameters of its page (the dialogs): an extra filter cannot take one. */
const LIST_PARAMS = ['page', 'pageSize', 'search', 'sortBy', 'sortOrder', 'create', 'view', 'edit']

/** `list.extraFilters`: free parameter names, each a boolean or a list of options. */
function validateExtraFilters(extra: unknown, fields: Record<string, Obj>, server: string[], reserved: Set<string>, add: (key: string, message: string) => void): void {
  if (!isObj(extra)) return add('list.extraFilters', "must be an object of name → { label, type: 'boolean' } or { label, options }")
  const refColumns = new Map(Object.keys(fields).filter((n) => fields[n].type === 'ref').map((n) => [`${n}Id`, n]))
  for (const [name, filter] of Object.entries(extra)) {
    const at = `list.extraFilters.${name}`
    if (!CAMEL.test(name)) add(at, `must be a camelCase identifier: it is the query parameter (got "${name}")`)
    else if (fields[name]) add(at, `"${name}" is already a field: filter by it in list.filters, or use another name`)
    else if (refColumns.has(name)) add(at, `"${name}" is the column of ref "${refColumns.get(name)}": add the ref to list.filters, or use another name`)
    else if (server.includes(name)) add(at, `"${name}" is a server column; use another name`)
    else if (LIST_PARAMS.includes(name)) add(at, `"${name}" is already a parameter of the list (${LIST_PARAMS.join(', ')})`)
    else if (reserved.has(name)) add(at, `"${name}" is reserved (${[...reserved].join(', ')})`)
    if (!isObj(filter)) {
      add(at, "must be { label, type: 'boolean' } or { label, options }")
      continue
    }
    for (const key of Object.keys(filter)) if (!['label', 'type', 'options'].includes(key)) add(at, `unknown key "${key}" (expected one of: label, type, options)`)
    if (!isText(filter.label)) add(`${at}.label`, 'must be a non-empty string')
    const { options } = filter
    if (options === undefined ? filter.type !== 'boolean' : filter.type !== undefined) add(at, "takes either type: 'boolean' or options (value → label)")
    if (options === undefined) continue
    if (!isObj(options) || Object.keys(options).length === 0) add(`${at}.options`, "must declare at least one value → label, e.g. { '7': 'Last 7 days' }")
    else
      for (const [value, label] of Object.entries(options)) {
        if (!ENUM_VALUE.test(value)) add(`${at}.options.${value}`, 'values may only use letters, digits, "_" and "-"')
        if (!isText(label)) add(`${at}.options.${value}`, 'the label must be a non-empty string')
      }
  }
}

/** `list.toolbarFilters`: names of `list.filters` a select can draw, but the status, whose buttons are there already. */
function validateToolbarFilters(names: unknown, filters: unknown[], statusField: unknown, typeOf: (name: string) => ModuleFieldType | undefined, add: (key: string, message: string) => void): void {
  if (!Array.isArray(names)) return add('list.toolbarFilters', 'must be an array of names of list.filters')
  names.forEach((name: unknown, i) => {
    const type = name === 'createdAt' ? 'datetime' : typeOf(String(name))
    const refusal =
      names.indexOf(name) !== i
        ? `repeats ${JSON.stringify(name)}`
        : !filters.includes(name)
          ? `${JSON.stringify(name)} is not in list.filters (${filters.join(', ')})`
          : name === statusField
            ? `"${String(name)}" is list.status.field: its buttons are in the toolbar already`
            : type === 'date' || type === 'datetime'
              ? `"${String(name)}" is a date range: it stays in the Filters panel`
              : undefined
    if (refusal) add('list.toolbarFilters', refusal)
  })
}

/** A date range sends `<param>From` and `<param>To`, and `<param>` keys its chip: no other filter may use one of them. */
function validateDateFilters(filters: unknown[], extra: string[], typeOf: (name: string) => ModuleFieldType | undefined, add: (key: string, message: string) => void): void {
  const used = (name: string) => {
    const type = name === 'createdAt' ? 'datetime' : typeOf(name)
    const param = name === 'createdAt' ? 'created' : type === 'ref' ? `${name}Id` : name
    return { range: type === 'date' || type === 'datetime', params: type === 'date' || type === 'datetime' ? [param, `${param}From`, `${param}To`] : [param] }
  }
  const names = filters.filter((n): n is string => typeof n === 'string')
  names.forEach((name, i) => {
    const own = used(name)
    if (!own.range) return
    const clash = (key: string, other: string) => add('list.filters', `"${name}" is sent as ${own.params[1]} and ${own.params[2]}: it clashes with "${other}" of ${key}; rename one of them`)
    // two ranges that clash are reported once, by the second
    names.forEach((other, j) => {
      const { range, params } = used(other)
      if (other !== name && (!range || j < i) && params.some((p) => own.params.includes(p))) clash('list.filters', other)
    })
    for (const other of extra) if (own.params.includes(other)) clash('list.extraFilters', other)
  })
}

/** `list.status`: one single enum (or a boolean) of `list.filters`, groups over its values, a default, `more` and `tones`. */
function validateStatus(status: unknown, filters: unknown[], fields: Obj, add: (key: string, message: string) => void): void {
  if (!isObj(status)) return add('list.status', 'must be { field, groups?, default?, more?, tones?, labels?, allLabel? }')
  for (const key of Object.keys(status)) if (!['field', 'groups', 'default', 'more', 'tones', 'labels', 'allLabel'].includes(key)) add('list.status', `unknown key "${key}"`)
  if (status.allLabel !== undefined && !isText(status.allLabel)) add('list.status.allLabel', 'must be a non-empty string')
  const field = isObj(fields[String(status.field)]) ? (fields[String(status.field)] as Obj) : undefined
  const flag = field?.type === 'boolean'
  if (!field || (!flag && (field.type !== 'enum' || field.multiple === true || !isObj(field.values)))) {
    return add('list.status.field', `${JSON.stringify(status.field)} must be a single (not multiple) enum field or a boolean`)
  }
  if (field.open) add('list.status.field', `"${String(status.field)}" is an open enum: the buttons and their counts need every value in the definition`)
  if (!filters.includes(status.field)) add('list.status.field', `add "${String(status.field)}" to list.filters: the buttons filter through it`)
  // a boolean's buttons are its two values, named by `labels` (the enum's come from its values)
  if (flag) {
    const l = status.labels
    if (!isObj(l) || !isText(l.true) || !isText(l.false) || Object.keys(l).length !== 2) add('list.status.labels', 'a boolean needs { true: label, false: label }')
    if (status.groups !== undefined) add('list.status.groups', 'a boolean has two values: no groups')
    if (status.more !== undefined) add('list.status.more', 'a boolean has two values: no more')
  } else if (status.labels !== undefined) add('list.status.labels', 'only for a boolean: an enum names its values in the field')
  const values = flag ? ['true', 'false'] : Object.keys(field.values as Obj)
  const grouped = new Set<string>()
  const ids: string[] = []
  if (status.groups !== undefined && !flag) {
    if (!isObj(status.groups)) add('list.status.groups', 'must be { id: { label, values } }')
    else {
      for (const [id, g] of Object.entries(status.groups)) {
        const at = `list.status.groups.${id}`
        ids.push(id)
        if (!ENUM_VALUE.test(id) || id === 'all' || values.includes(id)) add(at, 'the id is sent in the URL and the API: letters, digits, _ or -, not "all" nor a value of the enum')
        if (!isObj(g) || !isText(g.label) || !Array.isArray(g.values) || g.values.length === 0) {
          add(at, 'must be { label, values: [at least one value] }')
          continue
        }
        for (const v of g.values) {
          if (typeof v !== 'string' || !values.includes(v)) add(`${at}.values`, `${JSON.stringify(v)} is not a value of ${String(status.field)} (${values.join(', ')})`)
          else if (grouped.has(v)) add(`${at}.values`, `"${v}" is already in another group`)
          else grouped.add(v)
        }
      }
    }
  }
  const more = !flag && Array.isArray(status.more) ? (status.more as unknown[]) : []
  if (!flag && status.more !== undefined && !Array.isArray(status.more)) add('list.status.more', 'must be an array of values')
  for (const v of more) {
    if (typeof v !== 'string' || !values.includes(v)) add('list.status.more', `${JSON.stringify(v)} is not a value of ${String(status.field)}`)
    else if (grouped.has(v)) add('list.status.more', `"${v}" is in a group: a group is always a button`)
  }
  if (status.default !== undefined && (typeof status.default !== 'string' || ![...ids, ...values].includes(status.default) || more.includes(status.default))) {
    add('list.status.default', `must be a group id or a value that is a button, got ${JSON.stringify(status.default)}`)
  }
  if (status.tones !== undefined) {
    if (!isObj(status.tones)) add('list.status.tones', `must be { value: ${TONES.map((t) => `'${t}'`).join(' | ')} }`)
    else {
      for (const [k, t] of Object.entries(status.tones)) {
        if (![...ids, ...values].includes(k)) add('list.status.tones', `"${k}" is neither a group id nor a value`)
        if (typeof t !== 'string' || !TONES.includes(t)) add(`list.status.tones.${k}`, `must be one of: ${TONES.join(', ')}`)
      }
    }
  }
}
