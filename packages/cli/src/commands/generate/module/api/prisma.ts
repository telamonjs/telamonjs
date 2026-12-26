/**
 * The Prisma model of a module (design §2.3), written the way `prisma format`
 * lays it out, so formatting the schema does not make it look hand-edited.
 */
import { INVERSE_END, INVERSE_START } from '../engine.js'
import type { NormalizedField, NormalizedModule } from '../load.js'
import { camelCase, capitalize } from '../../utils/formatters.js'
import { NO_PRESET, type ComposedPreset } from '../presets.js'
import { snakeTable } from './names.js'

/** A multiple enum: a scalar list, which Prisma never makes optional. */
const isList = (f: NormalizedField) => f.type === 'enum' && f.multiple === true

function attrs(f: NormalizedField, mysql: boolean): string {
  const out: string[] = []
  if ('default' in f && f.default !== undefined) {
    const value =
      f.type === 'date'
        ? JSON.stringify(`${f.default}T00:00:00.000Z`)
        : Array.isArray(f.default)
          ? `[${f.default.map((v) => JSON.stringify(v)).join(', ')}]`
          : typeof f.default === 'string'
            ? JSON.stringify(f.default)
            : String(f.default)
    out.push(`@default(${value})`)
  } else if (isList(f) && f.optional) out.push('@default([])')
  if (f.type === 'date') out.push('@db.Date')
  // MySQL has no such type: its DateTime is already DATETIME(3), in UTC
  if (f.type === 'datetime' && !mysql) out.push('@db.Timestamptz(3)')
  if (f.type === 'decimal') out.push(`@db.Decimal(${f.precision}, ${f.scale})`)
  if (f.type === 'coordinate') out.push('@db.Decimal(9, 6)')
  return out.join(' ')
}

const SCALAR: Record<string, string> = {
  text: 'String',
  enum: 'String',
  date: 'DateTime',
  datetime: 'DateTime',
  boolean: 'Boolean',
  int: 'Int',
  decimal: 'Decimal',
  money: 'Int',
  coordinate: 'Decimal',
  json: 'Json',
}

/** `[name, type, attributes]` rows of the model's fields, in definition order. */
function fieldRows(mod: NormalizedModule, preset: ComposedPreset, mysql: boolean): string[][] {
  const opt = (f: NormalizedField) => (f.optional ? '?' : '')
  return mod.fields.flatMap((f): string[][] => {
    if (f.type !== 'ref') return [[f.name, isList(f) ? 'String[]' : SCALAR[f.type] + opt(f), attrs(f, mysql)]]
    const name = f.ref.relationName ? `${JSON.stringify(f.ref.relationName)}, ` : ''
    const relation = preset.relation(f, mod) ?? `@relation(${name}fields: [${f.column}], references: [id], onDelete: Restrict)`
    return [
      [f.name, f.ref.model + opt(f), relation],
      [f.column, `String${opt(f)}`, ''],
    ]
  })
}

/** Aligns each run of rows in columns, as `prisma format` does (a blank line starts a new run). */
function align(rows: string[][]): string[] {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)))
  return rows.map((r) => `  ${r.map((cell, i) => (i < r.length - 1 ? cell.padEnd(widths[i]) : cell)).join(' ')}`.trimEnd())
}

export function prismaModel(mod: NormalizedModule, preset: ComposedPreset = NO_PRESET, mysql = false): string {
  const fields = align([
    ['id', 'String', '@id @default(uuid())'],
    ...preset.modelFields(mod).map((f) => [f.name, f.type, f.attributes ?? '']),
    ...fieldRows(mod, preset, mysql),
    ...mod.server.fields.map((f) => [f.name, f.type, f.attributes ?? '']),
    ['createdAt', 'DateTime', '@default(now())'],
    ['updatedAt', 'DateTime', '@updatedAt'],
  ])
  const inverse = mod.inverse.length
    ? align(mod.inverse.map((i) => [i.name, `${i.model}[]`, i.relationName ? `@relation(${JSON.stringify(i.relationName)})` : '']))
    : []

  const refColumns = mod.fields.filter((f) => f.type === 'ref').map((f) => f.column)
  const blockAttrs = [
    ...mod.unique.map((u) => `@@unique([${u.columns.join(', ')}]${u.where ? `, where: ${whereLiteral(u.where)}` : ''})`),
    // a unique or an index that starts with the column already indexes it (a partial unique only some rows)
    ...refColumns
      .filter((c) => !mod.unique.some((u) => !u.where && u.columns[0] === c) && !mod.index.some((cols) => cols[0] === c))
      .map((c) => `@@index([${c}])`),
    ...mod.index.map((cols) => `@@index([${cols.join(', ')}])`),
    ...preset.modelAttributes(mod),
    `@@map(${JSON.stringify(snakeTable(mod.name))})`,
  ]

  const sections = [
    fields,
    inverse,
    [`  ${INVERSE_START}: one line per relation of a hand-written child model, kept on regeneration`, `  ${INVERSE_END}`],
    blockAttrs.map((a) => `  ${a}`),
  ].filter((s) => s.length)
  const docs = preset.docComments(mod).map((line) => `/// ${line}\n`).join('')
  return `${docs}model ${mod.model} {\n${sections.map((s) => s.join('\n')).join('\n\n')}\n}\n`
}

/** `{ status: "active", deletedAt: null }`: the object form of a partial index's `where`. */
const whereLiteral = (where: Record<string, string | number | boolean | null>) =>
  `{ ${Object.entries(where)
    .map(([column, value]) => `${column}: ${JSON.stringify(value)}`)
    .join(', ')} }`

/** The line a hand-written parent model needs for a generated child's ref (its inverse side). */
export function inverseLineFor(mod: NormalizedModule, f: Extract<NormalizedField, { type: 'ref' }>): string {
  // the same name load.ts gives a generated parent's inverse relation
  return inverseLine(mod, camelCase(mod.name) + (f.ref.relationName ? capitalize(f.name) : ''), f.ref.relationName)
}

/** `<name> <Model>[]`, with the relation's name when there is one. */
export function inverseLine(mod: NormalizedModule, name: string, relationName?: string): string {
  return `${name} ${mod.model}[]${relationName ? ` @relation(${JSON.stringify(relationName)})` : ''}`
}
