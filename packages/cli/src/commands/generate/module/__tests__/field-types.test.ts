/**
 * The field types beyond the scalars of the fixture (datetime, json, multiple
 * enum, money, min/max), end to end on the API side: the Prisma rows, the
 * domain wire type, the DTO run through class-validator, the service base run
 * against a fake client, and the values and cases of the integration spec.
 */
import 'reflect-metadata'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { generateModule } from '../command.js'
import { makeMonorepo } from '../__fixtures__/monorepo/make.js'

const requireReal = createRequire(import.meta.url)
const { plainToInstance } = requireReal('class-transformer') as typeof import('class-transformer')
const { validate } = requireReal('class-validator') as typeof import('class-validator')

const DEFINITION = `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'readings',
  model: 'Reading',
  label: { one: 'Leitura', other: 'Leituras' },
  fields: {
    title: { type: 'text', label: 'Título' },
    takenAt: { type: 'datetime', label: 'Coletada em' },
    endsAt: { type: 'datetime', label: 'Fim', optional: true },
    payload: { type: 'json', label: 'Dados' },
    extra: { type: 'json', label: 'Extra', optional: true },
    tags: { type: 'enum', multiple: true, label: 'Marcadores', values: { hot: 'Quente', cold: 'Frio' } },
    flags: { type: 'enum', multiple: true, label: 'Sinais', optional: true, values: { a: 'A', b: 'B' } },
    cost: { type: 'money', label: 'Custo', min: 100, max: 50000 },
    tip: { type: 'money', label: 'Gorjeta', optional: true, currency: 'EUR' },
    count: { type: 'int', label: 'Contagem', min: 1, max: 10 },
    ratio: { type: 'decimal', label: 'Razão', precision: 5, scale: 2, min: 0, max: 1 },
  },
  list: { filters: ['tags'] },
})
`

let root: string
const read = (rel: string) => readFileSync(join(root, rel), 'utf-8')
const DB_NULL = Symbol('DbNull')

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-types-'))
  makeMonorepo(root)
  writeFileSync(join(root, 'telamonjs/modules/readings.ts'), DEFINITION)
  const run = await generateModule(['readings'], { cwd: root })
  expect([run.exitCode, run.warnings, run.refused]).toEqual([0, [], []])
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

/** Runs a generated TS file as CommonJS (decorators and their metadata on), the app's imports stubbed. */
function load(path: string, stubs: Record<string, unknown> = {}): Record<string, unknown> {
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf-8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, experimentalDecorators: true, emitDecoratorMetadata: true },
  })
  const module = { exports: {} as Record<string, unknown> }
  const require = (id: string): unknown => {
    if (id in stubs) return stubs[id]
    const domain = id.match(/^@acme\/shared\/domain\/([\w-]+)$/)
    if (domain) return load(join(root, `packages/shared/src/domain/${domain[1]}.ts`))
    if (id.startsWith('.')) return {}
    return requireReal(id)
  }
  new Function('require', 'module', 'exports', outputText)(require, module, module.exports)
  return module.exports
}

describe('Prisma model', () => {
  it('maps each type to its column', () => {
    const model = read('packages/shared/prisma/schema.prisma')
    const rows = (model.match(/model Reading \{([\s\S]*?)\n\}/)?.[1] ?? '').split('\n').map((l) => l.trim().split(/\s+/).join(' '))
    expect(rows).toEqual(
      expect.arrayContaining([
        'takenAt DateTime @db.Timestamptz(3)',
        'endsAt DateTime? @db.Timestamptz(3)',
        'payload Json',
        'extra Json?',
        'tags String[]',
        // a list column is never null: optional means it may be empty
        'flags String[] @default([])',
        'cost Int',
        'tip Int?',
        'count Int',
        'ratio Decimal @db.Decimal(5, 2)',
      ])
    )
  })
})

describe('domain file', () => {
  it('types the wire: ISO strings, unknown JSON, arrays of values, cents as numbers; limits with min/max', () => {
    const domain = read('packages/shared/src/domain/readings.ts')
    for (const line of [
      '  takenAt: string\n',
      '  endsAt: string | null\n',
      '  payload: unknown\n',
      '  extra: unknown\n',
      '  tags: ReadingTags[]\n',
      '  flags: ReadingFlags[]\n',
      '  cost: number\n',
      '  tip: number | null\n',
      '  count: { min: 1, max: 10 },\n',
      '  ratio: { precision: 5, scale: 2, min: 0, max: 1 },\n',
      '  cost: { min: 100, max: 50000 },\n',
    ]) {
      expect(domain).toContain(line)
    }
  })
})

describe('DTOs (class-validator, as the ValidationPipe runs them)', () => {
  const dtos = () => load(join(root, 'apps/api/src/modules/readings/generated/readings.dto.ts'))
  const valid = { title: 'x', takenAt: '2026-01-15T12:00:00.000Z', payload: { a: 1 }, tags: ['hot'], cost: 1250, count: 5, ratio: 0.5 }

  async function failing(dto: string, body: Record<string, unknown>): Promise<string[]> {
    const Dto = dtos()[dto] as new () => object
    const errors = await validate(plainToInstance(Dto, body), { whitelist: true, forbidNonWhitelisted: true })
    return errors.map((e) => e.property)
  }

  it('accepts a valid body, nulls on the optional fields and any JSON value', async () => {
    expect(await failing('CreateReadingDto', valid)).toEqual([])
    expect(await failing('CreateReadingDto', { ...valid, endsAt: null, extra: null, flags: null, tip: null })).toEqual([])
    expect(await failing('CreateReadingDto', { ...valid, payload: [1, 'two'], extra: 'text' })).toEqual([])
    expect(await failing('CreateReadingDto', { ...valid, endsAt: '2026-01-15T09:00:00-03:00', flags: ['a', 'b'], tip: 0 })).toEqual([])
  })

  it.each([
    ['a datetime without its time', { takenAt: '2026-01-15' }],
    ['a datetime without an offset', { takenAt: '2026-01-15T12:00:00' }],
    ['a datetime that does not exist', { takenAt: '2026-02-30T12:00:00Z' }],
    ['a required JSON missing', { payload: undefined }],
    ['a required JSON null', { payload: null }],
    ['a required multiple enum empty', { tags: [] }],
    ['a value outside the list', { tags: ['warm'] }],
    ['a repeated value', { tags: ['hot', 'hot'] }],
    ['a single value, not an array', { tags: 'hot' }],
    ['money that is not integer cents', { cost: 12.5 }],
    ['money below min', { cost: 99 }],
    ['money above max', { cost: 50001 }],
    ['an int below min', { count: 0 }],
    ['an int above max', { count: 11 }],
    ['a decimal above max', { ratio: 1.01 }],
    ['a decimal below min', { ratio: -0.01 }],
  ])('refuses %s', async (_, patch) => {
    expect(await failing('CreateReadingDto', { ...valid, ...patch })).toHaveLength(1)
  })

  it('an optional multiple enum set to null becomes an empty list; update refuses a required JSON set to null', async () => {
    const Dto = dtos().CreateReadingDto as new () => { flags?: unknown }
    expect(plainToInstance(Dto, { ...valid, flags: null }).flags).toEqual([])
    expect(await failing('UpdateReadingDto', { payload: null })).toEqual(['payload'])
    expect(await failing('UpdateReadingDto', {})).toEqual([])
  })
})

describe('service base (fake client)', () => {
  function service() {
    const calls: Array<{ op: string; args: Record<string, unknown> }> = []
    const row = (data: Record<string, unknown>) => ({ id: 'r1', createdAt: new Date(), updatedAt: new Date(), ratio: { toNumber: () => 0.5 }, ...data })
    const client = {
      reading: {
        create: async (args: { data: Record<string, unknown> }) => (calls.push({ op: 'create', args }), row(args.data)),
        findMany: async (args: Record<string, unknown>) => (calls.push({ op: 'findMany', args }), []),
        count: async () => 0,
      },
    }
    const exports = load(join(root, 'apps/api/src/modules/readings/generated/readings.service.base.ts'), { '@prisma/client': { Prisma: { DbNull: DB_NULL } } })
    const Base = Object.values(exports).find((v) => typeof v === 'function') as new (prisma: unknown) => Record<string, (...args: unknown[]) => Promise<unknown>>
    return { calls, svc: new Base({ client }) }
  }

  it('stores datetimes as Dates and an optional JSON null as DbNull; answers ISO strings', async () => {
    const { calls, svc } = service()
    const out = (await svc.create({ takenAt: '2026-01-15T09:00:00-03:00', endsAt: null, extra: null, payload: { a: 1 } })) as Record<string, unknown>
    const data = calls[0].args.data as Record<string, unknown>
    expect(data.takenAt).toEqual(new Date('2026-01-15T12:00:00.000Z'))
    expect(data.endsAt).toBeNull()
    expect(data.extra).toBe(DB_NULL)
    expect(data.payload).toEqual({ a: 1 })
    expect([out.takenAt, out.endsAt, out.ratio]).toEqual(['2026-01-15T12:00:00.000Z', null, 0.5])
  })

  it('filters a multiple enum with has, refuses a value outside its list, and never sorts by JSON or a list', async () => {
    const { calls, svc } = service()
    await svc.list({ tags: 'hot', sortBy: 'payload' })
    await svc.list({ sortBy: 'tags', sortOrder: 'asc' })
    const [first, second] = calls.map((c) => c.args as { where: Record<string, unknown>; orderBy: Record<string, string> })
    expect(first.where.tags).toEqual({ has: 'hot' })
    expect(first.orderBy).toEqual({ createdAt: 'desc' })
    expect(second.orderBy).toEqual({ createdAt: 'asc' })
    await expect(svc.list({ tags: 'warm' })).rejects.toMatchObject({ status: 400 })
  })
})

describe('integration spec', () => {
  it('builds bodies inside the ranges and one bad value per rule', () => {
    const spec = read('apps/api/src/modules/readings/generated/readings.int.spec.ts')
    for (const prop of [
      "takenAt: '2026-01-15T12:00:00.000Z',",
      "payload: { key: 'value' },",
      'tags: [READING_TAGS[0]],',
      'cost: 1250,',
      'count: 1 + Math.floor(Math.random() * 10),',
      'ratio: 1,',
    ]) {
      expect(spec).toContain(prop)
    }
    for (const c of [
      "['takenAt: without an offset', { takenAt: '2026-01-15T12:00:00' }],",
      "['tags: empty', { tags: [] }],",
      "['tags: outside the list', { tags: ['not-an-option'] }],",
      "['cost: not integer cents', { cost: 1.5 }],",
      "['cost: below 100', { cost: 99 }],",
      "['cost: above 50000', { cost: 50001 }],",
      "['count: below 1', { count: 0 }],",
      "['ratio: above 1', { ratio: 1.01 }],",
    ]) {
      expect(spec).toContain(c)
    }
    // a list filter on a multiple enum: one of the row's values, rows that have it
    expect(spec).toContain('tags=${encodeURIComponent(rows[0].tags[0])}')
    expect(spec).toContain('r.tags.includes(rows[0].tags[0])')
  })
})
