/**
 * The integration spec of a module in a monorepo (design §3.3): a generated
 * `generated/<name>.int.spec.ts` with the HTTP contract the definition
 * implies (CRUD, validation, uniques, permissions, parent filters, children,
 * list), an owned `<name>.spec.ts` for business rules, and the owned
 * `apps/api/test/int-harness.ts` they share, created once per app.
 *
 * The specs run against a real database and are skipped unless
 * `TEST_INTEGRATION=1`, so the app's `pnpm test` stays unit-only.
 */
import { domainImport } from '../domain.js'
import { catalogCodes, type NormalizedField, type NormalizedModule } from '../load.js'
import { NO_PRESET, slot, type ComposedPreset } from '../presets.js'
import { delegate, enumConst } from './names.js'
import { INT4_MAX, INT4_MIN, isList, nestNames, q, requiredOnCreate, writable } from './nest.js'

const DIGITS = '0123456789'
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const WORD = `${UPPER}${LOWER}${DIGITS}_`
/** A valid uuid no row has: an unknown parent. */
const UNKNOWN_UUID = '00000000-0000-4000-8000-000000000000'
/** The rows a list test just created come first. */
const NEWEST = 'sortBy=createdAt&sortOrder=desc&pageSize=100'

/** The characters of a `[...]` class body: ranges, `\d`, `\w`, literals. */
function expandClass(body: string): string {
  let out = ''
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (c === '\\') {
      const e = body[++i]
      out += e === 'd' ? DIGITS : e === 'w' ? WORD : e
    } else if (body[i + 1] === '-' && i + 2 < body.length) {
      for (let k = c.charCodeAt(0); k <= body.charCodeAt(i + 2); k++) out += String.fromCharCode(k)
      i += 2
    } else out += c
  }
  return out
}

/**
 * A JS expression that builds a random value matching `pattern`, or undefined.
 * ponytail: literals, `\d`, `\w`, `[...]` classes and quantifiers only; groups,
 * alternation, `.` and negated classes give up (the spec then asks the app to
 * replace the module's entry of `bodies` in `spec.setup`).
 */
export function patternSample(pattern: string): string | undefined {
  const src = pattern.replace(/^\^/, '').replace(/(?<!\\)\$$/, '')
  const parts: Array<{ chars: string; n: number }> = []
  let i = 0
  while (i < src.length) {
    let chars: string
    const c = src[i]
    if (c === '\\') {
      const e = src[i + 1]
      if (e === 'd') chars = DIGITS
      else if (e === 'w') chars = WORD
      else if (/[a-zA-Z0-9]/.test(e ?? '')) return undefined
      else chars = e
      i += 2
    } else if (c === '[') {
      const end = src.indexOf(']', i + 2)
      if (end === -1 || src[i + 1] === '^') return undefined
      chars = expandClass(src.slice(i + 1, end))
      i = end + 1
    } else if ('()|.*+?{}^$'.includes(c)) return undefined
    else {
      chars = c
      i++
    }
    let n = 1
    const m = /^\{(\d+)(?:,(\d*))?\}/.exec(src.slice(i))
    if (m) {
      n = m[2] ? Number(m[2]) : Number(m[1])
      i += m[0].length
    } else if (src[i] === '+' || src[i] === '*') {
      n = 8
      i++
    } else if (src[i] === '?') i++
    if (!chars) return undefined
    parts.push({ chars, n })
  }
  // the first character of every class must match too, or the parser misread the pattern
  if (!parts.length || !new RegExp(pattern).test(parts.map((p) => p.chars[0].repeat(p.n)).join(''))) return undefined
  return parts.map((p) => (p.chars.length === 1 ? q(p.chars.repeat(p.n)) : `pick(${q(p.chars)}, ${p.n})`)).join(' + ')
}

type TextField = Extract<NormalizedField, { type: 'text' }>

const transformed = (f: TextField, value: string) =>
  f.transform === 'upper' ? value.toUpperCase() : f.transform === 'lower' ? value.toLowerCase() : value

/** A value the pattern refuses even after trimming and `transform`, or undefined. */
function patternMiss(f: TextField): string | undefined {
  const re = new RegExp(f.pattern!)
  return ['!', '#%&', '~', '0', 'a', 'Z', 'a-0', '00000000000000000000'].find((v) => !re.test(transformed(f, v.trim())))
}

/** `value` moved inside the `min`/`max` of the definition. */
const clamp = (value: number, f: { min?: number; max?: number }) => Math.min(Math.max(value, f.min ?? value), f.max ?? value)

/** A JS expression for a valid value of `f` (not for refs). */
function valueOf(f: NormalizedField, mod: NormalizedModule): string {
  switch (f.type) {
    case 'text': {
      let expr = f.pattern ? patternSample(f.pattern) : `\`${f.name}-\${uniq()}\``
      if (!expr) return `fail(${q(`${mod.name}.${f.name}: no value derived from the pattern ${f.pattern}; replace bodies[${q(mod.name)}] in spec.setup`)})`
      if (f.maxLength !== undefined && !f.pattern) expr = `${expr}.slice(0, ${f.maxLength})`
      if (f.transform) expr = `(${expr}).${f.transform === 'upper' ? 'toUpperCase' : 'toLowerCase'}()`
      return expr
    }
    case 'date':
      // a fixed day would collide under a unique with it when a case adds a sibling
      return 'day()'
    case 'datetime':
      return '`${day()}T12:00:00.000Z`'
    case 'boolean':
      return 'true'
    case 'int': {
      if (f.min === undefined && f.max === undefined) return 'Math.floor(Math.random() * 1000)'
      // up to 1000 distinct values from min (or from 0, or below max)
      const low = f.min ?? Math.min(0, f.max ?? 0)
      return `${low} + Math.floor(Math.random() * ${Math.min(1000, (f.max ?? low + 999) - low + 1)})`
    }
    case 'decimal': {
      if (f.min !== undefined || f.max !== undefined) return String(clamp(f.scale ? 1.5 : 1, f))
      // below 10^(precision - scale), at most `scale` places; ponytail: capped at 10^6 steps, plenty to stay distinct
      const n = `Math.floor(Math.random() * ${Math.min(10 ** f.precision, 1e6)})`
      return f.scale ? `${n} / ${10 ** f.scale}` : n
    }
    case 'money':
      return String(clamp(1250, f))
    case 'coordinate':
      return f.axis === 'lat' ? 'Math.round(Math.random() * 180e6 - 90e6) / 1e6' : 'Math.round(Math.random() * 360e6 - 180e6) / 1e6'
    case 'enum':
      // the list lives in the module's domain file (design §5)
      return f.multiple ? `[${enumConst(mod.model, f.name)}[0]]` : `${enumConst(mod.model, f.name)}[0]`
    case 'json':
      return "{ key: 'value' }"
    case 'ref':
      throw new Error('refs are resolved by the body builder')
  }
}

/** The `bodies` entry of a module: its parents first, then the body, then the definition's `spec.body` over it. */
function bodyBuilder(mod: NormalizedModule, preset: ComposedPreset): string {
  const lines: string[] = []
  /** Values the generator cannot give: checked after `spec.body`, which may provide them. */
  const missing: Array<[string, string]> = []
  // a ref to the module itself is optional: left out, or each body would create its own parent forever
  const props = writable(mod).filter((f) => !(f.type === 'ref' && f.ref.module === mod.name)).flatMap((f) => {
    if (f.type !== 'ref') {
      const value = valueOf(f, mod)
      if (mod.spec?.body && value.startsWith('fail(')) {
        missing.push([f.column, value])
        return []
      }
      return `${f.column}: ${value},`
    }
    if (f.ref.generated) lines.push(`const ${f.column} = await parent(${q(f.ref.module)})`)
    else {
      const what = `${mod.name}.${f.name}: no ${f.ref.model} row to point at; seed one, or replace bodies[${q(mod.name)}] in spec.setup`
      const conditions = preset.specParentWhere(f, mod).map((t) => t.trim().replace(/,$/, ''))
      const where = conditions.length ? `where: { ${conditions.join(', ')} }, ` : ''
      lines.push(`const ${f.column} = (await api.prisma.${delegate(f.ref.model)}.findFirst({ ${where}select: { id: true } }))?.id ?? fail(${q(what)})`)
    }
    return `${f.column},`
  })
  const name = q(mod.name)
  if (mod.spec?.body) {
    const b = `const b: Body = {\n${props.map((p) => `        ${p}\n`).join('')}      }\n      `
    const merged = `{ ...b, ...(${mod.spec.body}) }`
    const checks = missing.map(([column, fail]) => `      if (out.${column} === undefined) ${fail}\n`).join('')
    const body = missing.length ? `${b}const out: Body = ${merged}\n${checks}      return out` : `${b}return ${merged}`
    return `    ${name}: async () => {\n${lines.map((l) => `      ${l}\n`).join('')}      ${body}\n    },`
  }
  if (!lines.length) return `    ${name}: async () => ({\n${props.map((p) => `      ${p}\n`).join('')}    }),`
  return `    ${name}: async () => {\n${lines.map((l) => `      ${l}\n`).join('')}      return {\n${props.map((p) => `        ${p}\n`).join('')}      }\n    },`
}

/** The module, its children, and every generated parent of them, by name: the modules its spec builds rows of. */
export function closure(mod: NormalizedModule, modules: NormalizedModule[]): NormalizedModule[] {
  const byName = new Map(modules.map((m) => [m.name, m]))
  const seen = new Map<string, NormalizedModule>()
  const visit = (m: NormalizedModule | undefined) => {
    if (!m || seen.has(m.name)) return
    seen.set(m.name, m)
    for (const f of m.fields) if (f.type === 'ref' && f.ref.generated) visit(byName.get(f.ref.module))
  }
  visit(mod)
  // a read-only module's spec never creates a child
  if (!mod.readOnly) for (const child of mod.inverse) visit(byName.get(child.module))
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function specFile(
  mod: NormalizedModule,
  modules: NormalizedModule[],
  sharedPackage: string,
  preset: ComposedPreset = NO_PRESET
): string {
  const { service } = nestNames(mod)
  const { read, write } = mod.permissions
  const involved = closure(mod, modules.some((m) => m.name === mod.name) ? modules : [...modules, mod])
  const ro = mod.readOnly
  const all = [...new Set(involved.flatMap(catalogCodes))].sort()
  const bodies = involved.map((m) => bodyBuilder(m, preset)).join('\n')
  const field = (name: string) => mod.fields.find((f) => f.name === name)!

  // validation: one bad value per rule of the DTO, each on top of a valid body
  const cases: Array<[string, string]> = []
  for (const f of writable(mod)) {
    const c = f.column
    if (requiredOnCreate(f)) cases.push([`${c}: missing`, `{ ${c}: undefined }`])
    switch (f.type) {
      case 'text': {
        if (!f.optional) cases.push([`${c}: blank`, `{ ${c}: '   ' }`])
        if (f.maxLength !== undefined) cases.push([`${c}: longer than ${f.maxLength}`, `{ ${c}: 'x'.repeat(${f.maxLength + 1}) }`])
        const miss = f.pattern ? patternMiss(f) : undefined
        if (miss !== undefined) cases.push([`${c}: outside the pattern`, `{ ${c}: ${q(miss)} }`])
        break
      }
      case 'date':
        cases.push([`${c}: a day that does not exist`, `{ ${c}: '2026-02-30' }`], [`${c}: not YYYY-MM-DD`, `{ ${c}: '15/01/2026' }`])
        break
      case 'datetime':
        cases.push([`${c}: without an offset`, `{ ${c}: '2026-01-15T12:00:00' }`], [`${c}: a day that does not exist`, `{ ${c}: '2026-02-30T12:00:00Z' }`])
        break
      case 'boolean':
        cases.push([`${c}: not a boolean`, `{ ${c}: 'yes' }`])
        break
      case 'int':
      case 'money':
        cases.push(f.type === 'int' ? [`${c}: not an integer`, `{ ${c}: 1.5 }`] : [`${c}: not integer cents`, `{ ${c}: 1.5 }`])
        if (f.min !== undefined && f.min > INT4_MIN) cases.push([`${c}: below ${f.min}`, `{ ${c}: ${f.min - 1} }`])
        if (f.max !== undefined && f.max < INT4_MAX) cases.push([`${c}: above ${f.max}`, `{ ${c}: ${f.max + 1} }`])
        break
      case 'decimal': {
        cases.push([`${c}: more than ${f.scale} decimal places`, `{ ${c}: 1.${'0'.repeat(f.scale)}1 }`])
        // one step of the scale outside the bound
        const step = (value: number, sign: number) => Number((value + sign / 10 ** f.scale).toFixed(f.scale))
        if (f.min !== undefined) cases.push([`${c}: below ${f.min}`, `{ ${c}: ${step(f.min, -1)} }`])
        if (f.max !== undefined) cases.push([`${c}: above ${f.max}`, `{ ${c}: ${step(f.max, 1)} }`])
        break
      }
      case 'coordinate':
        cases.push([`${c}: out of range`, `{ ${c}: ${f.axis === 'lat' ? 91 : 181} }`])
        break
      case 'enum': {
        const [rule, value] = f.open ? ['refused by its validator', "' '"] : ['outside the list', "'not-an-option'"]
        if (!f.multiple) cases.push([`${c}: ${rule}`, `{ ${c}: ${value} }`])
        else {
          if (!f.optional) cases.push([`${c}: empty`, `{ ${c}: [] }`])
          cases.push([`${c}: ${rule}`, `{ ${c}: [${value}] }`], [`${c}: not a list`, `{ ${c}: ${enumConst(mod.model, f.name)}[0] }`])
        }
        break
      }
      case 'ref':
        if (f.ref.generated) cases.push([`${c}: not a uuid`, `{ ${c}: 'not-a-uuid' }`])
        cases.push([`${c}: unknown ${f.ref.model}`, `{ ${c}: ${q(f.ref.generated ? UNKNOWN_UUID : 'unknown-id')} }`])
        break
    }
  }
  cases.push(['a property the DTO does not declare', '{ notAField: 1 }'])
  const required = mod.insertOnly ? undefined : writable(mod).find((f) => !f.optional)

  const editable = writable(mod).find((f) => f.name === mod.display && f.type !== 'ref') ?? writable(mod).find((f) => f.type !== 'ref')
  const change = ro ? '' : mod.spec?.change ?? (editable ? `{ ${editable.column}: ${valueOf(editable, mod)} }` : '{}')
  const uses = (helper: string) => new RegExp(`\\b${helper}\\(`).test(bodies + change)

  const uniques = (ro ? [] : mod.unique).map((u) => {
    const name = `answers 409 with the message of unique [${u.fields.join(', ')}]`
    // a server column is not in the API's answer: the owned service that writes it tests it
    if (u.fields.some((f) => !mod.fields.some((x) => x.name === f))) return `\n  it.todo(${q(`${name} (a server column: test it in ../${mod.name}.spec.ts)`)})\n`
    // a partial unique holds for the rows its where selects: both rows meet it
    const where = Object.entries(u.where ?? {})
      .filter(([column]) => mod.fields.some((f) => f.column === column))
      .map(([column, value]) => `${column}: ${typeof value === 'string' ? q(value) : String(value)}`)
    const meet = where.map((w) => `, ${w}`).join('')
    // fields the definition ties together (spec.together) are copied with the unique's, or the API refuses the mix
    const copied = [...new Set([...u.fields, ...(mod.spec?.together ?? []).filter((g) => g.some((f) => u.fields.includes(f))).flat()])]
    return `
  it(${q(name)}, async () => {
    const first = await create(MODULE, ${meet ? `{ ...(await bodies[MODULE]())${meet} }` : 'await bodies[MODULE]()'})
    const res = await api.request('POST', \`/\${MODULE}\`, {
      token: tokens.writer,
      body: { ...(await bodies[MODULE]())${meet}, ${copied.map((name) => `${field(name).column}: first.${field(name).column}`).join(', ')} },
    })
    expect(res.status).toBe(409)
    expect(res.body.message).toBe(${q(u.message)})
  })
`
  })

  const extraFilters = (mod.list.extraFilters ?? []).map(
    (f) => `
    it(${q(`answers every value of ${f.name} (its rule is in listWhere of ${mod.name}.service.ts)`)}, async () => {
      for (const value of [${f.values.map(q).join(', ')}]) expect((await list(\`${f.name}=\${value}\`)).status).toBe(200)
    })

    it(${q(`${f.name} outside the list answers 400`)}, async () => {
      expect((await list('${f.name}=not-an-option')).status).toBe(400)
    })
`
  )

  const byName = new Map(modules.map((m) => [m.name, m]))
  // with spec.remove, what DELETE answers is a rule of the owned service (refused, or only in some state)
  const ownDelete = !!mod.spec?.remove && !mod.insertOnly && !ro
  // an insert-only row is never deleted: nothing to refuse
  const children = (mod.insertOnly || ro || ownDelete ? [] : mod.inverse)
    .map((i) => ({ i, column: byName.get(i.module)?.fields.find((f) => f.name === i.field)?.column }))
    .filter((c): c is { i: (typeof mod.inverse)[number]; column: string } => !!c.column)
    .map(
      ({ i, column }) =>
        // the child's own body (spec.body included) points at a row of this module it created, so refs tied
        // to it stay consistent; a ref to the module itself is left out of the bodies, so it is set here
        i.module === mod.name
          ? `
  it(${q(`refuses to delete a row that has ${i.module} (400)`)}, async () => {
    const row = await create(MODULE, await bodies[MODULE]())
    await create(${q(i.module)}, { ...(await bodies[${q(i.module)}]()), ${column}: row.id })
    expect((await api.request('DELETE', \`/\${MODULE}/\${row.id}\`, { token: tokens.writer })).status).toBe(400)
  })
`
          : `
  it(${q(`refuses to delete a row that has ${i.module} (400)`)}, async () => {
    const child = await create(${q(i.module)}, await bodies[${q(i.module)}]())
    expect(child.${column}).toEqual(expect.any(String))
    expect((await api.request('DELETE', \`/\${MODULE}/\${child.${column}}\`, { token: tokens.writer })).status).toBe(400)
  })
`
    )

  // ponytail: a textual match; spec.body may leave an optional field empty (two refs that never come together)
  const maybeEmpty = (f: NormalizedField) => f.optional && !!mod.spec?.body && new RegExp(`\\b${f.column}\\b`).test(mod.spec.body)
  const filters = mod.list.filters.map((name) => {
    const f = field(name)
    const c = f.column
    const bad = f.type === 'ref' ? [`a ${c} the caller cannot see answers 404`, UNKNOWN_UUID, 404] : [`a ${c} outside the list answers 400`, 'not-an-option', 400]
    // a ref to the module itself: the bodies leave it out, so a child of a listed row is created
    if (f.type === 'ref' && f.ref.module === mod.name) {
      return `
    it(${q(`filters by ${c}`)}, async () => {
      const child = await create(MODULE, { ...(await bodies[MODULE]()), ${c}: rows[0].id })
      const res = await list(\`${c}=\${rows[0].id}&${NEWEST}\`)
      expect(res.body.data.map((r: Row) => r.id)).toEqual([child.id])
    })

    it(${q(bad[0] as string)}, async () => {
      expect((await list('${c}=${bad[1]}')).status).toBe(${bad[2]})
    })
`
    }
    // a multiple enum: the rows that have the first value of the first row
    const value = isList(f) ? `rows[0].${c}[0]` : `rows[0].${c}`
    const match = isList(f) ? `r.${c}.includes(${value})` : `r.${c} === ${value}`
    return `
    ${maybeEmpty(f) ? `it.todo(${q(`filters by ${c} (spec.body sets it, so a row may leave it empty: test it in ../${mod.name}.spec.ts)`)})` : `it(${q(`filters by ${c}`)}, async () => {
      const res = await list(\`${c}=\${encodeURIComponent(${value})}&${NEWEST}\`)
      expect(res.body.data.map((r: Row) => r.id)).toContain(rows[0].id)
      expect(res.body.data.every((r: Row) => ${match})).toBe(true)
    })`}

    ${f.type === 'enum' && f.open ? `it(${q(`a ${c} no row has finds nothing`)}, async () => {
      const res = await list('${c}=not-an-option')
      expect([res.status, res.body.data]).toEqual([200, []])
    })` : `it(${q(bad[0] as string)}, async () => {
      expect((await list('${c}=${bad[1]}')).status).toBe(${bad[2]})
    })`}
`
  })
  const ranges = (mod.list.dateFilters ?? []).map(({ param, column, type }) => {
    const [step, cut, bad] = type === 'date' ? ['86_400_000', '.slice(0, 10)', ['not-a-date', '2026-02-30']] : ['1', '', ['2026-01-15', '2026-02-30T12:00:00Z']]
    const name = `filters by ${column}: ${param}From and ${param}To, both inclusive`
    const f = mod.fields.find((x) => x.name === column)
    return `
    ${f && maybeEmpty(f) ? `it.todo(${q(`${name} (spec.body sets it, so a row may leave it empty: test it in ../${mod.name}.spec.ts)`)})` : `it(${q(name)}, async () => {
      const at = (ms: number) => new Date(new Date(rows[0].${column}).getTime() + ms).toISOString()${cut}
      const ids = async (query: string) => (await list(\`\${query}&${NEWEST}\`)).body.data.map((r: Row) => r.id)
      expect(await ids(\`${param}From=\${at(0)}&${param}To=\${at(0)}\`)).toContain(rows[0].id)
      expect(await ids(\`${param}From=\${at(${step})}\`)).not.toContain(rows[0].id)
      expect(await ids(\`${param}To=\${at(-${step})}\`)).not.toContain(rows[0].id)
    })`}

    it(${q(`a ${param}From or ${param}To that is not a date answers 400`)}, async () => {
      for (const value of [${(bad as string[]).map(q).join(', ')}]) {
        expect((await list(\`${param}From=\${value}\`)).status).toBe(400)
        expect((await list(\`${param}To=\${value}\`)).status).toBe(400)
      }
    })
`
  })
  // a sub-resource's tab lists the rows of one parent through ?<parent>Id= (design §2.5)
  const subResource = mod.parents
    .map((p) => field(p.field))
    .filter((f): f is Extract<NormalizedField, { type: 'ref' }> => f.type === 'ref' && f.ref.generated && f.ref.module !== mod.name)
    .map(
      (parentField) => `
    it(${q(`lists only the rows of one ${parentField.name} (its tab in ${parentField.ref.module})`)}, async () => {
      const sibling = await create(MODULE, { ...(await bodies[MODULE]()), ${parentField.column}: rows[0].${parentField.column} })
      const res = await list(\`${parentField.column}=\${rows[0].${parentField.column}}&${NEWEST}\`)
      const ids = res.body.data.map((r: Row) => r.id)
      expect(ids).toEqual(expect.arrayContaining([rows[0].id, sibling.id]))
      expect(ids).not.toContain(rows[1].id)
    })
`
    )
    .join('')
  const searchColumns = mod.list.search.map((name) => field(name).column)
  const search = searchColumns.length
    ? `
    it(${q(`searches ${searchColumns.join(', ')}`)}, async () => {
      const term = String(rows[0].${searchColumns[0]})
      const res = await list(\`search=\${encodeURIComponent(term)}&${NEWEST}\`)
      expect(res.body.data.map((r: Row) => r.id)).toContain(rows[0].id)
      const hit = (r: Row) => [${searchColumns.map((c) => `r.${c}`).join(', ')}].some((v) => typeof v === 'string' && v.toLowerCase().includes(term.toLowerCase()))
      expect(res.body.data.every(hit)).toBe(true)
    })
`
    : ''

  const readerCase =
    read === write || ro
      ? ''
      : mod.insertOnly
        ? `
    it(${q(`with only ${read}: create answers 403`)}, async () => {
      expect((await api.request('POST', \`/\${MODULE}\`, { token: tokens.reader, body: {} })).status).toBe(403)
    })
`
        : `
    it(${q(`with only ${read}: create, update and delete answer 403`)}, async () => {
      const as = { token: tokens.reader, body: {} }
      expect((await api.request('POST', \`/\${MODULE}\`, as)).status).toBe(403)
      expect((await api.request('PATCH', \`/\${MODULE}/\${id}\`, as)).status).toBe(403)
      expect((await api.request('DELETE', \`/\${MODULE}/\${id}\`, { token: tokens.reader })).status).toBe(403)
    })
`

  // the enum lists the bodies use, from each module's domain file
  const domainImports = involved
    .map((m) => {
      const used = m.fields
        .filter((f) => f.type === 'enum')
        .map((f) => enumConst(m.model, f.name))
        .filter((c) => new RegExp(`\\b${c}\\b`).test(bodies + change))
      return used.length ? `import { ${used.join(', ')} } from ${q(domainImport(sharedPackage, m))}\n` : ''
    })
    .join('')
  const roEnd = `    // no write route: 404, whatever the token holds
    expect((await api.request('POST', \`/\${MODULE}\`, { token: tokens.writer, body })).status).toBe(404)
    expect((await api.request('PATCH', \`/\${MODULE}/\${row.id}\`, { token: tokens.writer, body: {} })).status).toBe(404)
    expect((await api.request('DELETE', \`/\${MODULE}/\${row.id}\`, { token: tokens.writer })).status).toBe(404)
    expect((await api.request('GET', \`/\${MODULE}/\${row.id}\`, { token: tokens.reader })).status).toBe(200)
  })`
  const crudEnd = mod.insertOnly
    ? `    // no PATCH nor DELETE route: 404, and the row is still there
    expect((await api.request('PATCH', \`/\${MODULE}/\${row.id}\`, { token: tokens.writer, body: change })).status).toBe(404)
    expect((await api.request('DELETE', \`/\${MODULE}/\${row.id}\`, { token: tokens.writer })).status).toBe(404)
    const after = await api.request('GET', \`/\${MODULE}/\${row.id}\`, { token: tokens.reader })
    expect(after.status).toBe(200)
    expect(after.body).toMatchObject(body)
  })`
    : `    const updated = await api.request('PATCH', \`/\${MODULE}/\${row.id}\`, { token: tokens.writer, body: change })
    expect(updated.status).toBe(200)
    expect(updated.body).toMatchObject(change)
${ownDelete ? `  })

  it.todo(${q(`deletes a row, or refuses to (spec.remove: DELETE has a rule of its own, test it in ../${mod.name}.spec.ts)`)})` : `
    expect((await api.request('DELETE', \`/\${MODULE}/\${row.id}\`, { token: tokens.writer })).status).toBe(204)
    expect((await api.request('GET', \`/\${MODULE}/\${row.id}\`, { token: tokens.reader })).status).toBe(404)
  })`}`

  // a read-only module has no POST: its rows are written through Prisma (dates and date-times as `Date`s)
  const seedable = involved.filter((m) => m.readOnly)
  const seedEntry = (m: NormalizedModule) => {
    const dates = m.fields.flatMap((f) =>
      f.type === 'date' || f.type === 'datetime'
        ? [`${f.column}: typeof body.${f.column} === 'string' ? new Date(${f.type === 'date' ? `\`\${body.${f.column}}T00:00:00.000Z\`` : `body.${f.column}`}) : body.${f.column}`]
        : []
    )
    const data = dates.length ? `{ ...body, ${dates.join(', ')} }` : 'body'
    return `    ${q(m.name)}: (body) => api.prisma.${delegate(m.model)}.create({ data: ${data} as never }),\n`
  }
  const seed = seedable.length
    ? `  /** Read-only modules have no POST: their rows are written through Prisma, from the same bodies. */
  const seeds: Record<string, (body: Body) => Promise<Row>> = {
${seedable.map(seedEntry).join('')}  }

`
    : ''
  // a read-only module's seeded body may carry server columns, which the API never answers
  const serverColumns = mod.server.fields.map((f) => q(f.name))
  const shown = serverColumns.length ? `Object.fromEntries(Object.entries(body).filter(([k]) => ![${serverColumns.join(', ')}].includes(k)))` : 'body'

  const imports = [...new Set(preset.fragments('spec.imports', mod).flatMap((t) => t.split('\n')))].map((l) => `${l}\n`).join('')
  const setup = slot(preset, 'spec.setup', mod, '  ')
  const extra = slot(preset, 'spec.cases', mod, '  ')

  return `import { describeIntegration, startApi, type Api, type Body, type Row } from '../../../../test/int-harness'
${domainImports}${imports}
/**
 * The HTTP contract of ${mod.name}, derived from its definition: ${ro ? 'read, no write routes (404), ' : 'CRUD,\n * validation, uniques (409), '}permissions (403), parent filters (404),
 * ${ro ? '' : 'children (400), '}pagination, search and sort. Runs against a real database
 * with TEST_INTEGRATION=1 (see test/int-harness.ts). Tests of the business
 * rules of ${service} go in ../${mod.name}.spec.ts, never here.
 */
describeIntegration(${q(`${mod.name} (generated contract)`)}, () => {
  const MODULE = ${q(mod.name)}
  /** \`all\`: what the writer holds, this module's codes and those of the modules its bodies create. */
  const PERMISSIONS = { read: ${q(read)}, ${ro ? '' : `write: ${q(write)}, `}all: [${all.map(q).join(', ')}] }

  let api: Api
  const tokens = { writer: '', reader: '', nobody: '' }
  const created: Array<{ module: string; id: string }> = []
  const uniq = () => Math.random().toString(36).slice(2, 10)
${uses('day') ? '  const day = () => new Date(Date.UTC(2000, 0, 1) + Math.floor(Math.random() * 36500) * 86_400_000).toISOString().slice(0, 10)\n' : ''}${uses('pick') ? '  const pick = (chars: string, n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join(\'\')\n' : ''}${uses('fail') ? '  const fail = (message: string): never => {\n    throw new Error(message)\n  }\n' : ''}
  /** A valid create body per module, its parents created on the way. */
  const bodies: Record<string, () => Promise<Body>> = {
${bodies}
  }

  /** POSTs \`body\` (201 expected) and returns the row; every row is deleted after the suite, newest first. */
  async function create(module: string, body: Body, token = tokens.writer): Promise<Row> {
    ${seedable.length ? `if (module in seeds) {
      const row = await seeds[module](body)
      created.push({ module, id: row.id })
      return row
    }
    ` : ''}const res = await api.request('POST', \`/\${module}\`, { token, body })
    if (res.status !== 201) throw new Error(\`POST /\${module} answered \${res.status}: \${JSON.stringify(res.body)}\`)
    created.push({ module, id: res.body.id })
    return res.body
  }

  const parent = async (module: string): Promise<string> => (await create(module, await bodies[module]())).id

${seed}  beforeAll(async () => {
    api = await startApi()
    tokens.writer = await api.token(PERMISSIONS.all)
    tokens.reader = await api.token([PERMISSIONS.read])
    tokens.nobody = await api.token([])
  })

  /** Deletes a row through Prisma: no rule of its service, nor a module without DELETE, keeps it.${involved.some((m) => m.spec?.remove) ? ' A definition says otherwise in `spec.remove`.' : ''} */
  const removers: Record<string, (id: string) => Promise<unknown>> = {
${involved.map((m) => `    ${q(m.name)}: ${m.spec?.remove ? `async (id) => (${m.spec.remove})` : `(id) => api.prisma.${delegate(m.model)}.deleteMany({ where: { id } })`},\n`).join('')}  }

  afterAll(async () => {
    if (!api) return
    const left: string[] = []
    // the reason is the last line of a Prisma message
    const reason = (error: unknown) => String(error).trim().split('\\n').pop()
    for (const { module, id } of created.reverse()) {
      try {
        await removers[module](id)
      } catch (error) {
        left.push(\`\${module} \${id}: \${reason(error)}\`)
      }
    }
    await api.close().catch((error: unknown) => left.push(\`api.close(): \${reason(error)}\`))
    if (left.length) throw new Error(\`rows of this suite are still in the database:\\n\${left.join('\\n')}\`)
  })
${setup ? `\n${setup}` : ''}
  it(${q(ro ? 'lists and reads a seeded row; create, update and delete are refused (read-only)' : mod.insertOnly ? 'creates and reads a row; update and delete are refused (insert-only)' : ownDelete ? 'creates, reads and updates a row' : 'creates, reads, updates and deletes a row')}, async () => {
    const body = await bodies[MODULE]()
    const row = await create(MODULE, body)
${ro ? '' : '    expect(row).toMatchObject(body)\n'}
    const read = await api.request('GET', \`/\${MODULE}/\${row.id}\`, { token: tokens.reader })
    expect(read.status).toBe(200)
    expect(read.body).toMatchObject(${shown})
${ro ? `
    const listed = await api.request('GET', \`/\${MODULE}?${NEWEST}\`, { token: tokens.reader })
    expect(listed.status).toBe(200)
    expect(listed.body.data.map((r: Row) => r.id)).toContain(row.id)

${roEnd}` : `
    const change: Body = ${change}
${crudEnd}`}

  it('answers 404 for an unknown id and 400 for an id that is not a uuid', async () => {
    expect((await api.request('GET', \`/\${MODULE}/${UNKNOWN_UUID}\`, { token: tokens.reader })).status).toBe(404)
    expect((await api.request('GET', \`/\${MODULE}/not-a-uuid\`, { token: tokens.reader })).status).toBe(400)
  })

${ro ? '' : `  describe('validation (400)', () => {
    const cases: Array<[string, Body]> = [
${cases.map(([name, patch]) => `      [${q(name)}, ${patch}],`).join('\n')}
    ]

    it.each(cases)('create: %s', async (_, patch) => {
      const res = await api.request('POST', \`/\${MODULE}\`, { token: tokens.writer, body: { ...(await bodies[MODULE]()), ...patch } })
      expect(res.status).toBe(400)
    })
${
  required
    ? `
    it(${q(`update: ${required.column} set to null`)}, async () => {
      const row = await create(MODULE, await bodies[MODULE]())
      const res = await api.request('PATCH', \`/\${MODULE}/\${row.id}\`, { token: tokens.writer, body: { ${required.column}: null } })
      expect(res.status).toBe(400)
    })
`
    : ''
}  })
`}${uniques.join('')}${children.join('')}
  describe('permissions', () => {
    let id = ''
    beforeAll(async () => {
      id = (await create(MODULE, await bodies[MODULE]())).id
    })

    it('without a session: 401', async () => {
      expect((await api.request('GET', \`/\${MODULE}\`)).status).toBe(401)
    })

    it(${q(`without ${read}: list and read answer 403`)}, async () => {
      expect((await api.request('GET', \`/\${MODULE}\`, { token: tokens.nobody })).status).toBe(403)
      expect((await api.request('GET', \`/\${MODULE}/\${id}\`, { token: tokens.nobody })).status).toBe(403)
    })
${readerCase}  })

  describe('list', () => {
    const rows: Row[] = []
    const list = (query: string) => api.request('GET', \`/\${MODULE}?\${query}\`, { token: tokens.reader })
    beforeAll(async () => {
      for (let i = 0; i < 3; i++) rows.push(await create(MODULE, await bodies[MODULE]()))
    })

    it('paginates', async () => {
      const res = await list('page=1&pageSize=2')
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ page: 1, pageSize: 2 })
      expect(res.body.data.length).toBeLessThanOrEqual(2)
      expect(res.body.total).toBeGreaterThanOrEqual(3)
    })

    it('sorts by createdAt', async () => {
      const res = await list('sortBy=createdAt&sortOrder=asc&pageSize=100')
      const dates = res.body.data.map((r: Row) => r.createdAt)
      expect(dates).toEqual([...dates].sort())
    })
${search}${filters.join('')}${ranges.join('')}${extraFilters.join('')}${subResource}  })
${reorderCases(mod)}${extra ? `\n${extra}` : ''}})
`
}

/**
 * \`list.reorder\`: each case builds a whole group (three new rows under a new
 * parent with \`within\`; every row without it) and reads its order back
 * through the list, all pages.
 */
function reorderCases(mod: NormalizedModule): string {
  const reorder = mod.list.reorder
  if (!reorder) return ''
  const within = reorder.within && (mod.fields.find((f) => f.name === reorder.within?.field) as Extract<NormalizedField, { type: 'ref' }>)
  const c = within ? within.column : ''
  const into = !within
    ? '{}'
    : within.ref.generated
      ? `{ ${c}: await parent(${q(within.ref.module)}) }`
      : // a hand-written parent: the one the bodies pick
        `{ ${c}: (await create(MODULE, await bodies[MODULE]())).${c} }`
  const two = `refuses the rows of two ${within ? within.ref.module : ''} (400)`
  const twoGroups = !within
    ? ''
    : within.ref.generated
      ? `
    it(${q(two)}, async () => {
      const [a, b] = [await group(), await group()]
      expect((await reorder([...a.ids, ...b.ids])).status).toBe(400)
    })
`
      : `
    it.todo(${q(`${two}: needs two ${within.ref.model} rows, test it in ../${mod.name}.spec.ts`)})
`
  const { read, write } = mod.permissions
  const reader =
    read === write
      ? ''
      : `
    it(${q(`with only ${read}: 403`)}, async () => {
      const { ids } = await group()
      expect((await reorder(ids, tokens.reader)).status).toBe(403)
    })
`
  return `
  describe('reorder', () => {
    const reorder = (ids: unknown, token = tokens.writer) => api.request('PATCH', \`/\${MODULE}/reorder\`, { token, body: { ids } })
    /** Every id of a group, in its saved order (all pages). */
    const order = async (query: string): Promise<string[]> => {
      const ids: string[] = []
      for (let page = 1; ; page++) {
        const res = await api.request('GET', \`/\${MODULE}?\${query}sortBy=${reorder.column}&sortOrder=asc&pageSize=100&page=\${page}\`, { token: tokens.reader })
        ids.push(...res.body.data.map((r: Row) => r.id))
        if (page >= res.body.totalPages) return ids
      }
    }
    /** ${within ? `Three new rows under one ${within.name}: the whole group of it` : 'Three new rows, and every row: the whole group'}. */
    const group = async () => {
      const into = ${into}
      for (let i = 0; i < 3; i++) await create(MODULE, { ...(await bodies[MODULE]()), ...into })
      const query = ${within ? `\`${c}=\${into.${c}}&\`` : "''"}
      return { into, query, ids: await order(query) }
    }

    it('saves a new order: the list comes back in it', async () => {
      const { query, ids } = await group()
      const reversed = [...ids].reverse()
      expect((await reorder(reversed)).status).toBe(204)
      expect(await order(query)).toEqual(reversed)
    })

    it('a new row lands last', async () => {
      const { into, query } = await group()
      const row = await create(MODULE, { ...(await bodies[MODULE]()), ...into })
      const ids = await order(query)
      expect(ids[ids.length - 1]).toBe(row.id)
    })

    it('refuses an id the caller cannot see (400)', async () => {
      const { ids } = await group()
      expect((await reorder([...ids, ${q(UNKNOWN_UUID)}])).status).toBe(400)
    })

    it('a subset takes the places it held; the rows it leaves out keep theirs', async () => {
      const { query, ids } = await group()
      // the second row hidden (a filter): the first and the third swap places, the rest stay
      // (without a parent the group is every row of the suite, more than the three made here)
      expect((await reorder([ids[2], ids[0]])).status).toBe(204)
      expect(await order(query)).toEqual([ids[2], ids[1], ids[0], ...ids.slice(3)])
    })
${twoGroups}
    it('validates the body: a non-empty list of distinct uuids (400)', async () => {
      const { ids } = await group()
      for (const bad of [[], ['not-a-uuid'], [ids[0], ...ids], ids[0]]) expect((await reorder(bad)).status).toBe(400)
    })
${reader}  })
`
}

/** The owned starter of the hand-written spec: business rules. */
export function ownedSpecFile(mod: NormalizedModule): string {
  const { service } = nestNames(mod)
  return `import { describeIntegration } from '../../../test/int-harness'

/**
 * Business rules of ${service}. Created once by \`telamonjs generate module\`
 * and never rewritten; the generated contract is generated/${mod.name}.int.spec.ts.
 * Use describeIntegration (and startApi) for tests that need the database,
 * a plain describe for unit tests.
 */
describeIntegration(${q(`${mod.name} (business rules)`)}, () => {
  it.todo('the rules of ${service}')
})
`
}

/** `apps/api/test/int-harness.ts`, owned: created once per app, then the app's. */
export function harnessFile(): string {
  return `/**
 * Integration harness of the generated \`*.int.spec.ts\` (telamonjs generate
 * module). Created once and never rewritten: adapt it to the app (extra
 * middleware, tenant claims, a test database per worker).
 *
 * Run (needs a migrated database, DATABASE_URL in the root .env or the
 * environment; rows are created and deleted, use a test database):
 *
 *   TEST_INTEGRATION=1 pnpm --filter <api package> test -- --runInBand int.spec
 *
 * Without TEST_INTEGRATION=1 every integration suite is skipped, so the
 * app's \`pnpm test\` stays unit-only.
 */
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { ValidationPipe, type INestApplication } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { ThrottlerGuard } from '@nestjs/throttler'
import { encodeSessionToken } from '@telamonjs/auth'
import { PrismaExceptionFilter } from '@telamonjs/data/nest'
import { config } from 'dotenv'
import type { PrismaService } from '../src/common/prisma/prisma.service'

/** A request or response body. */
export type Body = Record<string, unknown>
/** A row as the API answers it (plain JSON). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>

export interface Api {
  /** The app's Prisma client, for fixtures the API cannot create. */
  prisma: PrismaService['client']
  /** A session token of a new active user holding \`permissions\`; \`claims\` are merged into it. */
  token(permissions: string[], claims?: Body): Promise<string>
  /** \`path\` is under the global prefix (\`/communities\` → \`/v1/communities\`). */
  request(method: string, path: string, options?: { token?: string; body?: unknown }): Promise<{ status: number; body: Row }>
  close(): Promise<void>
}

/** \`describe\` with TEST_INTEGRATION=1, \`describe.skip\` otherwise. */
export const describeIntegration = process.env.TEST_INTEGRATION === '1' ? describe : describe.skip

// the root .env, into the process.env Jest gives each test file (process.loadEnvFile
// writes the real environment, which Jest does not pass on); a variable already set wins
config({ path: resolve(__dirname, '../../../.env'), quiet: true })
process.env.NEXTAUTH_SECRET ||= 'integration-test-secret'
jest.setTimeout(30_000)

/** Boots AppModule as main.ts does (pipe, filter, prefix), on a random port. */
export async function startApi(): Promise<Api> {
  // the throttler would answer 429 halfway through a suite
  jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true)
  // loaded here, not at the top: a skipped suite never boots the app, and the
  // Prisma client is built after the env above (imports run before any statement)
  const { AppModule } = await import('../src/app.module')
  const { PrismaService } = await import('../src/common/prisma/prisma.service')
  const app: INestApplication = await NestFactory.create(AppModule, { logger: false })
  app.useGlobalFilters(new PrismaExceptionFilter())
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  app.setGlobalPrefix('v1')
  await app.listen(0)
  const base = \`\${(await app.getUrl()).replace('[::1]', 'localhost')}/v1\`
  const prisma = app.get(PrismaService).client
  const users: string[] = []

  return {
    prisma,
    async token(permissions, claims = {}) {
      const user = await prisma.user.create({
        data: { email: \`int-\${randomUUID()}@example.test\`, name: 'Integration test', password: '!' },
      })
      users.push(user.id)
      const role = { id: 'integration', name: 'Integration', code: 'integration' }
      return encodeSessionToken({ id: user.id, email: user.email, role, roles: [role], permissions, ...claims })
    },
    async request(method, path, { token, body } = {}) {
      const res = await fetch(\`\${base}\${path}\`, {
        method,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: \`Bearer \${token}\` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const text = await res.text()
      return { status: res.status, body: text ? JSON.parse(text) : {} }
    },
    async close() {
      try {
        await prisma.user.deleteMany({ where: { id: { in: users } } })
      } catch (error) {
        // a row your code wrote points at one of them; the reason is the last line of a Prisma message
        throw new Error(\`\${users.length} test user(s) still in the database: \${String(error).trim().split('\\n').pop()}\`)
      } finally {
        await app.close()
        // the shared package's client, not Nest's: left connected, Jest would not exit
        await prisma.$disconnect()
      }
    },
  }
}
`
}
