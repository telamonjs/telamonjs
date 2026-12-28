/**
 * The NestJS side of a module in a monorepo (`apps/api/src/modules/<name>/`):
 * generated DTOs, controller, service base and `generated/index.ts`, plus the
 * owned service subclass and Nest module created once (design §3.3).
 */
import type { NormalizedField, NormalizedModule } from '../load.js'
import { NO_PRESET, slot, type ComposedPreset } from '../presets.js'
import { closedEnums, domainImport } from '../domain.js'
import { classPrefix, delegate, enumConst, snakeTable } from './names.js'

type RefField = Extract<NormalizedField, { type: 'ref' }>

export const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

/** Names shared by every file of a module. */
export function nestNames(mod: NormalizedModule) {
  const prefix = classPrefix(mod.name)
  return {
    prefix,
    controller: `${prefix}Controller`,
    service: `${prefix}Service`,
    base: `${prefix}ServiceBase`,
    module: `${prefix}Module`,
    create: `Create${mod.model}Dto`,
    update: `Update${mod.model}Dto`,
    reorder: `Reorder${prefix}Dto`,
    query: `${prefix}ListQuery`,
    delegate: delegate(mod.model),
  }
}

/** A parent with a definition has a generated uuid id; a hand-written one may not (cuid). */
const uuidRef = (f: RefField) => f.ref.generated

/** The largest absolute value of `Decimal(p, s)`, as a literal: `(5, 2)` → `999.99`. */
const decimalMax = (p: number, s: number) => '9'.repeat(p - s) + (s ? `.${'9'.repeat(s)}` : '')

/** The int4 range of `Int` columns (int and money). */
export const INT4_MIN = -2147483648
export const INT4_MAX = 2147483647

/** A multiple enum: a `String[]` column, an array on the wire. */
export const isList = (f: NormalizedField) => f.type === 'enum' && f.multiple === true

/** An ISO 8601 date-time with an offset (`Z` or `±hh:mm`): without one the server's time zone would decide the instant. */
export const DATETIME = '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(:\\d{2}(\\.\\d+)?)?(Z|[+-]\\d{2}:\\d{2})$'

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

function tsType(f: NormalizedField, mod: NormalizedModule): string {
  switch (f.type) {
    case 'text':
    case 'date':
    case 'datetime':
    case 'ref':
      return 'string'
    case 'boolean':
      return 'boolean'
    case 'enum':
      return `${f.open ? 'string' : `(typeof ${enumConst(mod.model, f.name)})[number]`}${f.multiple ? '[]' : ''}`
    case 'json':
      return 'Prisma.InputJsonValue'
    default:
      return 'number'
  }
}

/** The decorators of one DTO property; `imports` collects what they use. */
function validators(f: NormalizedField, mod: NormalizedModule, imports: Set<string>): string[] {
  const need = (name: string, call: string) => (imports.add(name), call)
  const out: string[] = []
  switch (f.type) {
    case 'text': {
      const steps = ['value.trim()']
      if (f.transform === 'upper') steps.push('.toUpperCase()')
      if (f.transform === 'lower') steps.push('.toLowerCase()')
      const text = steps.join('')
      out.push(
        need('Transform', `@Transform(({ value }) => (typeof value === 'string' ? ${f.optional ? `${text} || null` : text} : value))`),
        need('IsString', '@IsString()')
      )
      if (!f.optional) out.push(need('IsNotEmpty', '@IsNotEmpty()'))
      if (f.maxLength !== undefined) out.push(need('MaxLength', `@MaxLength(${f.maxLength})`))
      if (f.pattern !== undefined) out.push(need('Matches', `@Matches(new RegExp(${q(f.pattern)}))`))
      break
    }
    case 'date':
      // the shape first, then a date that exists in the calendar (2026-02-30 is refused)
      out.push(
        need('Matches', `@Matches(/^\\d{4}-\\d{2}-\\d{2}$/, { message: '${f.name} must be a date (YYYY-MM-DD)' })`),
        need('IsISO8601', `@IsISO8601({ strict: true }, { message: '${f.name} must be a date that exists' })`)
      )
      break
    case 'datetime':
      // the shape with an offset first, then an instant that exists in the calendar
      out.push(
        need('Matches', `@Matches(/${DATETIME}/, { message: '${f.name} must be an ISO 8601 date-time with an offset' })`),
        need('IsISO8601', `@IsISO8601({ strict: true }, { message: '${f.name} must be a date-time that exists' })`)
      )
      break
    case 'boolean':
      out.push(need('IsBoolean', '@IsBoolean()'))
      break
    case 'int':
    case 'money':
      out.push(need('IsInt', '@IsInt()'), need('Min', `@Min(${f.min ?? INT4_MIN})`), need('Max', `@Max(${f.max ?? INT4_MAX})`))
      break
    case 'decimal': {
      const max = decimalMax(f.precision, f.scale)
      out.push(
        need('IsNumber', `@IsNumber({ maxDecimalPlaces: ${f.scale} })`),
        need('Min', `@Min(${f.min ?? `-${max}`})`),
        need('Max', `@Max(${f.max ?? max})`)
      )
      break
    }
    case 'coordinate': {
      const max = f.axis === 'lat' ? 90 : 180
      out.push(need('IsNumber', '@IsNumber({ maxDecimalPlaces: 6 })'), need('Min', `@Min(-${max})`), need('Max', `@Max(${max})`))
      break
    }
    case 'enum': {
      // an open enum: any text here, its values are checked by the app's validator (f.validator, below)
      const value = (each: string) => (f.open ? need('IsString', `@IsString(${each})`) : need('IsIn', `@IsIn(${enumConst(mod.model, f.name)}${each && `, ${each}`})`))
      if (!f.multiple) {
        out.push(value(''))
        break
      }
      out.push(need('IsArray', '@IsArray()'), value('{ each: true }'), need('ArrayUnique', '@ArrayUnique()'))
      if (!f.optional) out.push(need('ArrayMinSize', '@ArrayMinSize(1)'))
      break
    }
    case 'json':
      // any JSON value the body parsed; null only where optional (a required one is refused)
      out.push(need('IsDefined', '@IsDefined()'))
      break
    case 'ref':
      out.push(uuidRef(f) ? need('IsUUID', '@IsUUID()') : need('IsString', '@IsString()'))
      if (!uuidRef(f)) out.push(need('IsNotEmpty', '@IsNotEmpty()'))
      break
  }
  // the check of a preset field kind or of an open enum, after the type's
  if (f.validator) out.push(f.validator.decorator)
  // an optional field accepts null, and an empty string means null (text already maps it); a list is empty instead
  if (isList(f) && f.optional) out.unshift(need('Transform', "@Transform(({ value }) => (value === '' || value === null ? [] : value))"))
  else if (f.optional && f.type !== 'text') out.unshift(need('Transform', "@Transform(({ value }) => (value === '' ? null : value))"))
  return out
}

/** The fields a create or update body carries: all but the position of `list.reorder`, which the server writes. */
export const writable = (mod: NormalizedModule) => mod.fields.filter((f) => f.name !== mod.list.reorder?.field)

/** Required on create unless optional or defaulted (the database fills the default). */
export const requiredOnCreate = (f: NormalizedField) => !f.optional && !('default' in f && f.default !== undefined)

function dtoProperty(f: NormalizedField, mod: NormalizedModule, mode: 'create' | 'update', imports: Set<string>): string {
  const lines = validators(f, mod, imports)
  const type = tsType(f, mod) + (f.optional && !isList(f) ? ' | null' : '')
  let declaration: string
  if (mode === 'create' && requiredOnCreate(f)) declaration = `${f.column}!: ${type}`
  else {
    declaration = `${f.column}?: ${type}`
    if (f.optional && !isList(f)) {
      imports.add('IsOptional')
      lines.unshift('@IsOptional()')
    } else {
      // absent is fine, null is not: the column is required (a list is never null, its Transform maps null to [])
      imports.add('ValidateIf')
      lines.unshift('@ValidateIf((_, value) => value !== undefined)')
    }
  }
  return [...lines, declaration].map((l) => `  ${l}`).join('\n')
}

/** `list.extraFilters`: the list's filters whose rule the app writes. */
const extraFilters = (mod: NormalizedModule) => mod.list.extraFilters ?? []

/** The date ranges of `list.filters`: `<param>From` and `<param>To`. */
const dateFilters = (mod: NormalizedModule) => mod.list.dateFilters ?? []

/** Import lines of `slot` plus `extra`, each once, in order. */
const importLines = (preset: ComposedPreset, name: 'dto.imports' | 'controller.imports' | 'service.imports', mod: NormalizedModule, extra: string[] = []) =>
  [...new Set([...extra, ...preset.fragments(name, mod).flatMap((t) => t.split('\n'))])].map((l) => `${l}\n`).join('')

export function dtoFile(mod: NormalizedModule, sharedPackage: string, preset: ComposedPreset = NO_PRESET): string {
  const n = nestNames(mod)
  const validatorImports = new Set<string>()
  const create = writable(mod).map((f) => dtoProperty(f, mod, 'create', validatorImports)).join('\n\n')
  const update = writable(mod).map((f) => dtoProperty(f, mod, 'update', validatorImports)).join('\n\n')
  if (mod.list.reorder) for (const name of ['IsArray', 'ArrayMinSize', 'ArrayUnique', 'IsUUID']) validatorImports.add(name)
  const transform = validatorImports.delete('Transform')
  const json = mod.fields.some((f) => f.type === 'json')
  const extraImports = importLines(preset, 'dto.imports', mod, mod.fields.flatMap((f) => (f.validator ? [f.validator.import] : [])))
  const createExtra = slot(preset, 'dto.createFields', mod, '  ')

  // the value lists live in the client-safe domain file (design §5)
  const lists = closedEnums(mod.fields).map((f) => enumConst(mod.model, f.name))
  const domain = lists.length ? `import { ${lists.join(', ')} } from ${q(domainImport(sharedPackage, mod))}\n` : ''
  const filters = mod.list.filters.map((name) => mod.fields.find((f) => f.name === name)!).map((f) => `  ${f.column}?: string\n`)
  const ranges = dateFilters(mod).map((f) => `  /** ${f.type === 'date' ? 'YYYY-MM-DD' : 'An ISO 8601 instant'}, inclusive. */\n  ${f.param}From?: string\n  ${f.param}To?: string\n`)
  const extras = extraFilters(mod).map((f) => `  /** ${f.values.map(q).join(' | ')}: its rule is in listWhere of the service. */\n  ${f.name}?: string\n`)

  const query = `/** Query string of the list (not validated by the pipe: unknown keys are ignored). */
export interface ${n.query} {
  page?: string
  pageSize?: string
  search?: string
  sortBy?: string
  sortOrder?: string
${filters.join('')}${ranges.join('')}${extras.join('')}}
`
  // read-only: nothing is written through the API, so there is no body to validate
  if (mod.readOnly) return query

  return `${json ? "import type { Prisma } from '@prisma/client'\n" : ''}${transform ? "import { Transform } from 'class-transformer'\n" : ''}import { ${[...validatorImports].sort().join(', ')} } from 'class-validator'
${domain}${extraImports}
export class ${n.create} {
${create}
${createExtra ? `\n${createExtra}` : ''}}

/** Every field optional; a required field may be left out but not set to null. */
export class ${n.update} {
${update}
}
${
    mod.list.reorder
      ? `
/** The new order of one group: every id of it, each once. */
export class ${n.reorder} {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  ids!: string[]
}
`
      : ''
  }
${query}`
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

export function controllerFile(mod: NormalizedModule, preset: ComposedPreset = NO_PRESET): string {
  const n = nestNames(mod)
  const { read, write } = mod.permissions
  // insert-only (and read-only): no PATCH nor DELETE route, so Nest answers 404
  const changes = mod.insertOnly || mod.readOnly
    ? ''
    : `${
        mod.list.reorder
          ? `
  // before PATCH /:id, or the route would read 'reorder' as an id
  @Permissions(${q(write)})
  @Patch('reorder')
  @HttpCode(204)
  async reorder(@Body() dto: ${n.reorder}): Promise<void> {
    await this.service.reorder(dto)
  }
`
          : ''
      }
  @Permissions(${q(write)})
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ${n.update}) {
    return this.service.update(id, dto)
  }

  @Permissions(${q(write)})
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.service.remove(id)
  }
`
  const nest = mod.readOnly
    ? 'Controller, Get, Param, ParseUUIDPipe, Query'
    : mod.insertOnly ? 'Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query' : 'Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query'
  return `import { ${nest} } from '@nestjs/common'
import { Permissions } from '@telamonjs/permissions/nest'
${importLines(preset, 'controller.imports', mod)}import { ${n.service} } from '../${mod.name}.service'
import { ${mod.readOnly ? `type ${n.query}` : `${n.create}, type ${n.query}${mod.list.reorder ? `, ${n.reorder}` : ''}${mod.insertOnly ? '' : `, ${n.update}`}`} } from './${mod.name}.dto'

${slot(preset, 'controller.decorators', mod)}@Controller(${q(mod.name)})
export class ${n.controller} {
  constructor(private readonly service: ${n.service}) {}

  @Permissions(${q(read)})
  @Get()
  list(@Query() query: ${n.query}) {
    return this.service.list(query)
  }

${
    mod.list.status
      ? `  @Permissions(${q(read)})
  @Get(${q(`${mod.list.status.column}-counts`)})
  ${mod.list.status.column}Counts(@Query() query: ${n.query}) {
    return this.service.${mod.list.status.column}Counts(query)
  }

`
      : ''
  }  @Permissions(${q(read)})
  @Get(':id')
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getById(id)
  }
${mod.readOnly ? '' : `
  @Permissions(${q(write)})
  @Post()
  @HttpCode(201)
  create(@Body() dto: ${n.create}) {
    return this.service.create(dto)
  }
`}${changes}}
`
}

// ---------------------------------------------------------------------------
// Service base
// ---------------------------------------------------------------------------

export function serviceBaseFile(mod: NormalizedModule, sharedPackage: string, preset: ComposedPreset = NO_PRESET): string {
  const n = nestNames(mod)
  const M = mod.model
  const refs = mod.fields.filter((f): f is RefField => f.type === 'ref')
  const selfRefs = refs.filter((f) => f.ref.module === mod.name)
  const filters = mod.list.filters.map((name) => mod.fields.find((f) => f.name === name)!)
  const refFilters = filters.filter((f): f is RefField => f.type === 'ref')
  const enumFilters = filters.filter((f) => f.type === 'enum')
  const dates = mod.fields.filter((f) => f.type === 'date')
  const datetimes = mod.fields.filter((f) => f.type === 'datetime')
  const decimals = mod.fields.filter((f) => f.type === 'decimal' || f.type === 'coordinate')
  // Prisma writes a JSON null as Prisma.DbNull, never null
  const jsonNulls = mod.fields.filter((f) => f.type === 'json' && f.optional)

  // a JSON value or a list has no order
  const sortable = [...mod.fields.filter((f) => f.type !== 'ref' && f.type !== 'json' && !isList(f)).map((f) => f.column), 'createdAt', 'updatedAt']
  // a parent named by a ref (a join module) is shown through that ref
  const shown = (f: RefField) => (f.ref.displayField ? `{ select: { ${f.ref.displayField}: true } }` : 'true')
  // server columns never leave the database through the generated queries
  const omit = mod.server.fields.length
    ? `export const ${n.delegate}Omit = {\n${mod.server.fields.map((f) => `  ${f.name}: true,`).join('\n')}\n} satisfies Prisma.${M}Omit\n\n`
    : ''
  const payload = [...(refs.length ? [`include: typeof ${n.delegate}Include`] : []), ...(omit ? [`omit: typeof ${n.delegate}Omit`] : [])]
  const include = `${
    refs.length
      ? `export const ${n.delegate}Include = {\n${refs
          .map((f) => `  ${f.name}: { select: { id: true, ${f.ref.display}: ${shown(f)} } },`)
          .join('\n')}\n} satisfies Prisma.${M}Include\n\n`
      : ''
  }${omit}export type ${M}Row = ${payload.length ? `Prisma.${M}GetPayload<{ ${payload.join('; ')} }>` : M}`
  const includeArg = `${refs.length ? `, include: ${n.delegate}Include` : ''}${omit ? `, omit: ${n.delegate}Omit` : ''}`

  const uniques = mod.unique.length && !mod.readOnly
    ? `[\n${mod.unique
        // `index`: the name Prisma gives the constraint, what a driver adapter reports.
        // Postgres cuts identifiers at 63 bytes (NAMEDATALEN - 1), so a long name arrives cut.
        // ponytail: model and column names are ASCII, so 63 chars = 63 bytes
        .map((u) => `  { columns: [${u.columns.map(q).join(', ')}], index: ${q(`${`${snakeTable(mod.name)}_${u.columns.join('_')}`.slice(0, 63 - '_key'.length)}_key`)}, message: ${q(u.message)} },`)
        .join('\n')}\n]`
    : '[]'

  // status buttons: the status enum also answers its group ids (`?status=active` → `in: [...]`)
  const status = mod.list.status
  const groupsConst = status && status.groups.length ? enumConst(M, `${status.field}Groups`) : undefined
  const refLine = (f: RefField) => `    if (query.${f.column}) {
      await this.assertParentVisible(${q(f.name)}, query.${f.column})
      where.${f.column} = query.${f.column}
    }`
  const enumLine = (f: NormalizedField) =>
    groupsConst && f.name === status?.field
      ? `    if (query.${f.column}) {
      const groups = ${groupsConst} as Record<string, readonly string[]>
      const values = Object.keys(groups).includes(query.${f.column}) ? [...groups[query.${f.column}]] : [query.${f.column}]
      if (!values.every((value) => (${enumConst(M, f.name)} as readonly string[]).includes(value))) {
        throw new BadRequestException(\`${f.column} must be one of: \${[...Object.keys(groups), ...${enumConst(M, f.name)}].join(', ')}\`)
      }
      where.${f.column} = { in: values }
    }`
      : f.type === 'enum' && f.open
        ? `    // values are created in the app: one it does not know finds nothing
    if (query.${f.column}) where.${f.column} = ${isList(f) ? `{ has: String(query.${f.column}) }` : `String(query.${f.column})`}`
        : `    if (query.${f.column}) {
      if (!(${enumConst(M, f.name)} as readonly string[]).includes(query.${f.column})) {
        throw new BadRequestException(\`${f.column} must be one of: \${${enumConst(M, f.name)}.join(', ')}\`)
      }
      where.${f.column} = ${isList(f) ? `{ has: query.${f.column} }` : `query.${f.column}`}
    }`
  const searchLine = mod.list.search.length
    ? `    if (query.search) {
      where.OR = [
${mod.list.search.map((name) => mod.fields.find((f) => f.name === name)!.column).map((c) => `        { ${c}: { contains: query.search, mode: 'insensitive' } },`).join('\n')}
      ]
    }`
    : undefined
  // ?active=true|false
  const flags = filters.filter((f) => f.type === 'boolean')
  const flagLine = (f: NormalizedField) => `    if (query.${f.column}) {
      if (query.${f.column} !== 'true' && query.${f.column} !== 'false') throw new BadRequestException('${f.column} must be one of: true, false')
      where.${f.column} = query.${f.column} === 'true'
    }`
  const ranges = dateFilters(mod)
  const rangeLines = ranges.map(({ param, column, type }) => {
    const end = (name: string, op: 'gte' | 'lte') => `        ...(query.${name} && { ${op}: dateParam('${name}', query.${name}, ${type === 'date' ? 'DAY' : 'INSTANT'}) }),`
    return `    if (query.${param}From || query.${param}To) {
      where.${column} = {
${end(`${param}From`, 'gte')}
${end(`${param}To`, 'lte')}
      }
    }`
  })
  const listWhere = [...refFilters.map(refLine), ...enumFilters.map(enumLine), ...flags.map(flagLine), ...rangeLines, ...(searchLine ? [searchLine] : [])]
  // the counts of the status buttons: the list's conditions but its own status filter
  const others = (f: NormalizedField) => f.name !== status?.field
  const countWhere = [...refFilters.map(refLine), ...enumFilters.filter(others).map(enumLine), ...flags.filter(others).map(flagLine), ...rangeLines, ...(searchLine ? [searchLine] : [])]

  // dates travel as 'YYYY-MM-DD' strings, date-times as ISO strings, decimals as numbers
  const toDate = [
    ...dates.map((f) =>
      f.optional
        ? `    if (dto.${f.column} !== undefined) data.${f.column} = dto.${f.column} === null ? null : new Date(\`\${dto.${f.column}}T00:00:00.000Z\`)`
        : `    if (dto.${f.column} !== undefined) data.${f.column} = new Date(\`\${dto.${f.column}}T00:00:00.000Z\`)`
    ),
    ...datetimes.map((f) =>
      f.optional
        ? `    if (dto.${f.column} !== undefined) data.${f.column} = dto.${f.column} === null ? null : new Date(dto.${f.column})`
        : `    if (dto.${f.column} !== undefined) data.${f.column} = new Date(dto.${f.column})`
    ),
  ]
  const outputs = [
    ...dates.map((f) =>
      f.optional
        ? `      ${f.column}: row.${f.column} === null ? null : row.${f.column}.toISOString().slice(0, 10),`
        : `      ${f.column}: row.${f.column}.toISOString().slice(0, 10),`
    ),
    ...datetimes.map((f) =>
      f.optional ? `      ${f.column}: row.${f.column} === null ? null : row.${f.column}.toISOString(),` : `      ${f.column}: row.${f.column}.toISOString(),`
    ),
    ...decimals.map((f) =>
      f.optional ? `      ${f.column}: row.${f.column} === null ? null : row.${f.column}.toNumber(),` : `      ${f.column}: row.${f.column}.toNumber(),`
    ),
  ]

  // every ref's parent is looked up through findParent: the list filter (404), create and update (400)
  const parentWhere = (f: RefField) =>
    preset
      .parentWhere(f, mod)
      .map((t) => `, ${t.trim().replace(/,$/, '')}`)
      .join('')
  const visibleCheck = refFilters.length
    ? `
  /** A parent the caller cannot see answers 404, never an empty list. */
  protected async assertParentVisible(field: ${refFilters.map((f) => q(f.name)).join(' | ')}, id: string): Promise<void> {
    if (!(await this.findParent(field, id))) throw new NotFoundException(\`\${field} \${id} not found\`)
  }
`
    : ''
  const assertParents = mod.readOnly
    ? ''
    : `
  /** The parents a create or update points at must be visible to the caller: 400 otherwise. */
  protected async assertParents(dto: ${n.create} | ${n.update}): Promise<void> {
${refs
  .map((f) => `    if (dto.${f.column} && !(await this.findParent(${q(f.name)}, dto.${f.column}))) throw new BadRequestException(${q(`${f.column}: unknown ${f.ref.model}`)})`)
  .join('\n')}
  }`
  const parentCheck = refs.length
    ? `${visibleCheck}${assertParents}

  /**
   * The parent row of a ref, when the caller can see it. The lookup goes
   * through the app's Prisma client, so its scoping applies; override it
   * for a stricter rule.
   */
  protected findParent(field: ${refs.map((f) => q(f.name)).join(' | ')}, id: string): Promise<{ id: string } | null> {
    const lookups = {
${refs.map((f) => `      ${f.name}: () => this.prisma.client.${delegate(f.ref.model)}.findFirst({ where: { id${parentWhere(f)} }, select: { id: true } }),`).join('\n')}
    }
    return lookups[field]()
  }
`
    : ''

  const extras = extraFilters(mod)
  // the app's conditions: with extra filters, their values are checked and their rules asked for
  const appWhere = extras.length ? 'this.extraWhere(query)' : 'this.listWhere(query)'
  const extraWhere = extras.length
    ? `  /**
   * \`listWhere\`, asked for the rule of each extra filter of the request
   * (\`list.extraFilters\`): 400 for a value outside its list, 501 for one that
   * \`listWhere\` never read. It is not a column, and it must not look applied.
   */
  private async extraWhere(query: ${n.query}): Promise<Prisma.${M}WhereInput> {
    const sent = (Object.keys(EXTRA_FILTERS) as Array<keyof typeof EXTRA_FILTERS>).filter((name) => query[name])
    for (const name of sent) {
      const values: readonly string[] = EXTRA_FILTERS[name]
      if (!values.includes(query[name] as string)) throw new BadRequestException(\`\${name} must be one of: \${values.join(', ')}\`)
    }
    const read = new Set<string | symbol>()
    const where = await this.listWhere(new Proxy(query, { get: (target, name) => (read.add(name), Reflect.get(target, name)) }))
    const missing = sent.find((name) => !read.has(name))
    if (missing) throw new NotImplementedException(\`\${missing}: write its condition in listWhere of ${mod.name}.service.ts\`)
    return where
  }

`
    : ''

  const enumImports = [...closedEnums(filters).map((f) => enumConst(M, f.name)), ...(groupsConst ? [groupsConst] : [])]
  const nestImports = mod.readOnly
    ? ['Injectable', 'NotFoundException', ...(refFilters.length || closedEnums(filters).length || flags.length || ranges.length || extras.length ? ['BadRequestException'] : []), ...(extras.length ? ['NotImplementedException'] : [])].sort()
    : ['BadRequestException', 'ConflictException', 'Injectable', 'NotFoundException', ...(extras.length ? ['NotImplementedException'] : [])]
  const [sortBy, sortOrder] = [mod.list.sort.by, mod.list.sort.order]
  const extraData = slot(preset, 'service.createData', mod, '      ')
  // list.reorder: a new row goes last (of its parent's group)
  const reorder = mod.list.reorder
  const within = reorder?.within && (mod.fields.find((f) => f.name === reorder.within?.field) as RefField)
  const position = reorder ? `      ${reorder.column}: await this.nextPosition(${within ? `dto.${within.column}` : ''}),\n` : ''
  const createData = extraData || position
    ? `{\n      ...(this.toData(dto) as Prisma.${M}UncheckedCreateInput),\n${position}${extraData}    }`
    : `this.toData(dto) as Prisma.${M}UncheckedCreateInput`
  // the rows of one group: the scope, and the parent's rows with `within`
  const groupWhere = within ? `{ AND: [this.scope(), { ${within.column} }] }` : 'this.scope()'
  const reorderMethods = reorder
    ? `
  /**
   * Saves the order of ${within ? `one ${within.name}'s rows` : 'the rows'}: \`ids\` is the rows on screen in their new
   * order (a filter or a search may hide others). They take the places they held, in that
   * order; the rows left out keep theirs. The group is renumbered 0..n-1 (ties of two creates
   * at once go too), writing only the rows whose ${reorder.column} changes.
   */
  async reorder(dto: ${n.reorder}): Promise<void> {
    if (!dto.ids.length || new Set(dto.ids).size !== dto.ids.length) throw new BadRequestException('ids: at least one id, each once')
    await this.prisma.client.$transaction(async (tx) => {
      const rows = await tx.${n.delegate}.findMany({ where: { id: { in: dto.ids }, AND: this.scope() }, select: { id: true${within ? `, ${within.column}: true` : ''} } })
      if (rows.length !== dto.ids.length) throw new BadRequestException(${q(`ids: unknown ${mod.name}`)})
${
  within
    ? `      const groups = [...new Set(rows.map((row) => row.${within.column}))]
      if (groups.length > 1) throw new BadRequestException(${q(`ids: the rows of one ${within.name} only`)})
      const ${within.column} = groups[0]
      if (!(await this.findParent(${q(within.name)}, ${within.column}))) throw new BadRequestException(${q(`${within.column}: unknown ${within.ref.model}`)})
`
    : ''
}      // the whole group in its saved order (id breaks a tie); the ids sent fill the places they held
      const group = await tx.${n.delegate}.findMany({ where: ${groupWhere}, select: { id: true, ${reorder.column}: true }, orderBy: [{ ${reorder.column}: 'asc' }, { id: 'asc' }] })
      const sent = new Set(dto.ids)
      let next = 0
      const order = group.map((row) => (sent.has(row.id) ? dto.ids[next++] : row.id))
      const held = new Map(group.map((row) => [row.id, row.${reorder.column}]))
      // ponytail: one UPDATE per moved row; a single UPDATE ... FROM (VALUES ...) if a group grows to thousands
      for (const [index, id] of order.entries()) {
        if (held.get(id) !== index) await tx.${n.delegate}.update({ where: { id }, data: { ${reorder.column}: index } })
      }
    })
  }

  /** The ${reorder.column} of a new row: after the last one${within ? ` of its ${within.name}` : ''}, 0 for the first. */
  protected async nextPosition(${within ? `${within.column}: string` : ''}): Promise<number> {
    // ponytail: two creates at once may share a position; the next reorder sets them apart
    const { _max } = await this.prisma.client.${n.delegate}.aggregate({ where: ${groupWhere}, _max: { ${reorder.column}: true } })
    return (_max.${reorder.column} ?? -1) + 1
  }
`
    : ''
  const hooks = slot(preset, 'service.hooks', mod, '  ')
  const scope = slot(preset, 'service.where', mod, '      ')
  const sortColumn = mod.fields.find((f) => f.name === sortBy)?.column ?? sortBy

  // the formats of the ranges, each with what its 400 says
  const formats = [
    ...(ranges.some((f) => f.type === 'date') ? ["const DAY = { shape: /^\\d{4}-\\d{2}-\\d{2}$/, is: 'a date that exists (YYYY-MM-DD)' }"] : []),
    ...(ranges.some((f) => f.type === 'datetime') ? [`const INSTANT = { shape: /${DATETIME}/, is: 'an ISO 8601 date-time that exists, with an offset' }`] : []),
  ]
  const dateParam = ranges.length
    ? `
${formats.join('\n')}

/** An end of a date range of the list as a \`Date\` (a day is midnight UTC, as its column): 400 for anything else. */
function dateParam(name: string, value: string, format: { shape: RegExp; is: string }): Date {
  if (!format.shape.test(value) || !isISO8601(value, { strict: true })) throw new BadRequestException(\`\${name} must be \${format.is}\`)
  return new Date(value)
}
`
    : ''

  return `import { ${nestImports.join(', ')} } from '@nestjs/common'
import { Prisma${refs.length || omit ? '' : `, type ${M}`} } from '@prisma/client'
import { createPaginatedResponse, sanitizePaginationParams } from '@telamonjs/data'
${mod.readOnly ? '' : "import { isPrismaKnownRequestError } from '@telamonjs/data/nest'\n"}${ranges.length ? "import { isISO8601 } from 'class-validator'\n" : ''}${enumImports.length ? `import { ${enumImports.join(', ')} } from ${q(domainImport(sharedPackage, mod))}\n` : ''}import { PrismaService } from '../../../common/prisma/prisma.service'
${importLines(preset, 'service.imports', mod)}import { ${(mod.readOnly ? [`type ${n.query}`] : [n.create, `type ${n.query}`, ...(reorder ? [n.reorder] : []), n.update]).join(', ')} } from './${mod.name}.dto'

const SORTABLE = new Set([${sortable.map(q).join(', ')}])
${extras.length ? `\n/** The values each filter that is not a field takes (\`list.extraFilters\`). */\nconst EXTRA_FILTERS = {\n${extras.map((f) => `  ${f.name}: [${f.values.map(q).join(', ')}],\n`).join('')}} as const\n` : ''}${dateParam}
${mod.readOnly ? '' : `/** Unique constraints of the definition: a violation answers 409 with its message. */
const UNIQUES: Array<{ columns: string[]; index: string; message: string }> = ${uniques}

`}${include}

/**
 * ${mod.readOnly ? 'List and read' : 'List, read, create, update and delete'} of ${mod.name}. Business rules go in
 * the owned subclass (../${mod.name}.service.ts): override a hook or any
 * public method there, never edit this file.
 */
@Injectable()
export class ${n.base} {
  constructor(protected readonly prisma: PrismaService) {}

  async list(query: ${n.query}) {
    const { page, pageSize } = sanitizePaginationParams({
      page: Number(query.page) || undefined,
      pageSize: Number(query.pageSize) || undefined,
    })
    const sortBy = query.sortBy && SORTABLE.has(query.sortBy) ? query.sortBy : ${q(sortColumn)}
    const sortOrder = query.sortOrder === 'asc' || query.sortOrder === 'desc' ? query.sortOrder : ${q(sortOrder)}

    const where: Prisma.${M}WhereInput = { AND: [this.scope(), await ${appWhere}] }
${listWhere.join('\n')}
${slot(preset, 'service.listWhere', mod, '    ')}    const [rows, total] = await Promise.all([
      this.prisma.client.${n.delegate}.findMany({
        where,${refs.length ? `\n        include: ${n.delegate}Include,` : ''}${omit ? `\n        omit: ${n.delegate}Omit,` : ''}
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.client.${n.delegate}.count({ where }),
    ])
    return createPaginatedResponse(rows.map((row) => this.toOutput(row)), total, page, pageSize)
  }

  async getById(id: string) {
    return this.toOutput(await this.find(id))
  }
${
  status
    ? `
  /** Rows per ${status.column}, under the conditions of the list but its own ${status.column} filter: the counts of the status buttons. */
  async ${status.column}Counts(query: ${n.query}): Promise<Record<string, number>> {
    const where: Prisma.${M}WhereInput = { AND: [this.scope(), await ${appWhere}] }
${countWhere.join('\n')}
${slot(preset, 'service.listWhere', mod, '    ')}    const rows = await this.prisma.client.${n.delegate}.groupBy({ by: [${q(status.column)}], where, _count: { _all: true } })
    return Object.fromEntries(rows.map((row) => [${status.labels ? `String(row.${status.column})` : `row.${status.column}`}, row._count._all]))
  }
`
    : ''
}
${mod.readOnly ? '' : `  async create(dto: ${n.create}) {
${refs.length ? '    await this.assertParents(dto)\n' : ''}    const data = await this.beforeCreate(${createData})
    try {
      return this.toOutput(await this.prisma.client.${n.delegate}.create({ data${includeArg} }))
    } catch (error) {
      this.rethrow(error)
    }
  }
${mod.insertOnly ? '' : `
  async update(id: string, dto: ${n.update}) {
    await this.find(id)
${selfRefs.map((f) => `    if (dto.${f.column} === id) throw new BadRequestException(${q(`${f.column}: a row cannot be its own parent`)})\n`).join('')}${refs.length ? '    await this.assertParents(dto)\n' : ''}    const data = await this.beforeUpdate(id, this.toData(dto))
    try {
      return this.toOutput(await this.prisma.client.${n.delegate}.update({ where: { id, AND: this.scope() }, data${includeArg} }))
    } catch (error) {
      this.rethrow(error)
    }
  }

  async remove(id: string): Promise<void> {
    await this.find(id)
    await this.beforeDelete(id)
    try {
      await this.prisma.client.${n.delegate}.delete({ where: { id, AND: this.scope() } })
    } catch (error) {
      // onDelete: Restrict (children still point at the row)
      if (isPrismaKnownRequestError(error) && error.code === 'P2003') {
        throw new BadRequestException('${mod.name}: the row has dependent records and cannot be deleted')
      }
      throw error
    }
  }
${reorderMethods}`}
  /** Hook: the data of a new row, after the DTO was mapped to columns. */
  protected async beforeCreate(data: Prisma.${M}UncheckedCreateInput): Promise<Prisma.${M}UncheckedCreateInput> {
    return data
  }
${mod.insertOnly ? '' : `
  /** Hook: the changes to an existing row, after the DTO was mapped to columns. */
  protected async beforeUpdate(_id: string, data: Prisma.${M}UncheckedUpdateInput): Promise<Prisma.${M}UncheckedUpdateInput> {
    return data
  }

  /** Hook: runs before a row is deleted; throw to refuse. */
  protected async beforeDelete(_id: string): Promise<void> {}
`}
`}${extraWhere}  /**
   * Hook: conditions of the list only, from its query string, ANDed with
   * \`scope()\` and the filters. A query parameter the definition cannot declare
   * arrives here (the query is not whitelisted): type it in the subclass as
   * \`${n.query} & { overdue?: string }\`.
   * Who asks: \`currentUser()\` of \`@telamonjs/auth/nest\`.
   */
  protected async listWhere(_query: ${n.query}): Promise<Prisma.${M}WhereInput> {
    return {}
  }

  /** Hook: conditions every query adds to its \`where\` (list, read, update, delete), e.g. a tenant column. */
  protected scope(): Prisma.${M}WhereInput {
    return {${scope ? `\n${scope}    ` : ''}}
  }

  /** Hook: what the API answers for a row. Who asks: \`currentUser()\` of \`@telamonjs/auth/nest\`. */
  protected toOutput(row: ${M}Row) {
    return {
      ...row,
${outputs.join('\n')}
    }
  }

  /** The row, or 404. */
  protected async find(id: string): Promise<${M}Row> {
    const row = await this.prisma.client.${n.delegate}.findUnique({ where: { id, AND: this.scope() }${includeArg} })
    if (!row) throw new NotFoundException(\`${mod.name} \${id} not found\`)
    return row
  }

${mod.readOnly ? '' : `  /** DTO → columns: dates become \`Date\`s at midnight UTC${datetimes.length ? ', date-times `Date`s' : ''}${jsonNulls.length ? ', a JSON null `Prisma.DbNull`' : ''}, the rest passes as is. */
  protected toData(dto: ${n.create} | ${n.update}): Prisma.${M}UncheckedUpdateInput {
    const data: Prisma.${M}UncheckedUpdateInput = { ...dto${jsonNulls.map((f) => `, ${f.column}: dto.${f.column} === null ? Prisma.DbNull : dto.${f.column}`).join('')} }
${toDate.map((l) => `${l}\n`).join('')}    return data
  }

  /** A unique of the definition → 409 with its message; anything else is left to the app's exception filter. */
  protected rethrow(error: unknown): never {
    if (isPrismaKnownRequestError(error) && error.code === 'P2002') {
      // a driver adapter (@prisma/adapter-pg) sets no meta.target: the constraint is in its cause
      const adapter = error.meta?.driverAdapterError as { cause?: { constraint?: { fields?: unknown; index?: unknown } } } | undefined
      const target = error.meta?.target ?? adapter?.cause?.constraint?.fields ?? adapter?.cause?.constraint?.index
      const hit =
        UNIQUES.find((u) => u.index === target) ??
        UNIQUES.find((u) =>
          Array.isArray(target)
            ? target.length === u.columns.length && u.columns.every((c) => target.includes(c))
            : typeof target === 'string' && u.columns.every((c) => target.includes(c))
        )
      if (hit) throw new ConflictException(hit.message)
    }
    throw error
  }
`}${parentCheck}${hooks ? `\n${hooks}` : ''}}
`
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

export function indexFile(mod: NormalizedModule): string {
  const n = nestNames(mod)
  return `import { ${n.service} } from '../${mod.name}.service'
import { ${n.controller} } from './${mod.name}.controller'

export const CONTROLLERS = [${n.controller}]
export const PROVIDERS = [${n.service}]
`
}

export function ownedServiceFile(mod: NormalizedModule): string {
  const n = nestNames(mod)
  const findParent = mod.fields.some((f) => f.type === 'ref') ? ', findParent' : ''
  const extras = extraFilters(mod)
  return `import { Injectable } from '@nestjs/common'
import { ${n.base} } from './generated/${mod.name}.service.base'

/**
 * Business rules of ${mod.name}. Created once by \`telamonjs generate module\`
 * and never rewritten: override the hooks of ${n.base} (${mod.readOnly ? '' : 'beforeCreate,'}
 * ${mod.insertOnly || mod.readOnly ? '' : 'beforeUpdate, beforeDelete, '}scope, listWhere, toOutput${findParent}) or any public method.
${extras.length ? ` * The rule of ${extras.map((f) => `query.${f.name}`).join(', ')} (list.extraFilters) goes in listWhere: the list answers 501 until it reads it.\n` : ''} */
@Injectable()
export class ${n.service} extends ${n.base} {}
`
}

export function ownedModuleFile(mod: NormalizedModule): string {
  const n = nestNames(mod)
  return `import { Module } from '@nestjs/common'
import { CONTROLLERS, PROVIDERS } from './generated'
import { ${n.service} } from './${mod.name}.service'

/** Created once by \`telamonjs generate module\`: add hand-written controllers and providers here. */
@Module({ controllers: [...CONTROLLERS], providers: [...PROVIDERS], exports: [${n.service}] })
export class ${n.module} {}
`
}
