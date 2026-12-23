/**
 * An `open` enum: `values` are the factory ones, the app creates others at
 * runtime. The DTO run through class-validator, the service against a fake
 * client, the domain file and the cases of the integration spec.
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
const { Matches, validate } = requireReal('class-validator') as typeof import('class-validator')

const open = (decorator: string) => `open: {
        validator: { import: "import { IsColor } from '../../../common/is-color'", decorator: ${JSON.stringify(decorator)} },
        options: { import: "import { colorOptions } from '@/components/colors'", loader: 'colorOptions' },
      }`
const DEFINITION = `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'items',
  model: 'Item',
  label: { one: 'Item', other: 'Items' },
  fields: {
    title: { type: 'text', label: 'Title' },
    size: { type: 'enum', label: 'Size', values: { s: 'S', m: 'M' } },
    color: { type: 'enum', label: 'Color', values: { red: 'Red', blue: 'Blue' }, ${open('@IsColor()')} },
    accents: { type: 'enum', multiple: true, label: 'Accents', values: { red: 'Red', blue: 'Blue' }, ${open('@IsColor({ each: true })')} },
  },
  list: { filters: ['size', 'color', 'accents'] },
})
`

let root: string
const read = (path: string) => readFileSync(join(root, path), 'utf-8')
const api = (file: string) => read(`apps/api/src/modules/items/generated/${file}`)

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-open-'))
  makeMonorepo(root)
  writeFileSync(join(root, 'telamonjs/modules/items.ts'), DEFINITION)
  const run = await generateModule(['items'], { cwd: root })
  expect([run.exitCode, run.warnings, run.refused]).toEqual([0, [], []])
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

function load(source: string): Record<string, unknown> {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, experimentalDecorators: true },
  })
  const module = { exports: {} as Record<string, unknown> }
  const require = (id: string): unknown => {
    if (id === '@prisma/client') return { Prisma: {} }
    // the app's own check
    if (id === '../../../common/is-color') return { IsColor: (options?: object) => Matches(/^[a-z]+$/, { ...options, message: 'unknown color' }) }
    if (id.startsWith('@acme/shared/domain/')) return load(read('packages/shared/src/domain/items.ts'))
    return id.startsWith('.') ? {} : requireReal(id)
  }
  new Function('require', 'module', 'exports', outputText)(require, module, module.exports)
  return module.exports
}

it('domain: the factory values as a plain list, the type is not closed', () => {
  const domain = read('packages/shared/src/domain/items.ts')
  expect(domain).toMatch(/created in the app[^\n]*\n(?: \*\/\n)?export const ITEM_COLOR: readonly string\[\] = \['red', 'blue'\]\nexport type ItemColor = string\n/)
  expect(domain).toContain("export const ITEM_SIZE = ['s', 'm'] as const")
  expect(domain).toContain('  accents: ItemAccents[]\n')
})

describe('DTO', () => {
  const messages = async (dto: string, body: object) => {
    const Dto = load(api('items.dto.ts'))[dto] as new () => object
    return (await validate(plainToInstance(Dto, body))).map((e) => e.property)
  }
  const body = { title: 'A', size: 's', color: 'teal', accents: ['red', 'teal'] }

  it("the app's validator replaces the closed list; the type and the array checks stay", async () => {
    expect(await messages('CreateItemDto', body)).toEqual([])
    expect(await messages('UpdateItemDto', { color: 'teal' })).toEqual([])
    expect(await messages('CreateItemDto', { ...body, size: 'xl' })).toEqual(['size'])
    for (const color of ['NOPE', ' ', '', undefined, null, 1, ['teal'], { not: 'red' }]) expect(await messages('CreateItemDto', { ...body, color }), String(color)).toEqual(['color'])
    for (const accents of [['NOPE'], [' '], [], ['teal', 'teal'], 'teal', [1]]) expect(await messages('CreateItemDto', { ...body, accents }), String(accents)).toEqual(['accents'])
  })

  it('imports the validator once, and not the list it no longer reads', () => {
    const dto = api('items.dto.ts')
    expect(dto.match(/is-color/g)).toHaveLength(1)
    expect(dto).toContain("import { ITEM_SIZE } from '@acme/shared/domain/items'")
    expect(dto).toContain('  color!: string\n')
    expect(dto).toContain('  accents!: string[]\n')
  })
})

describe('service', () => {
  const list = async (query: Record<string, unknown>) => {
    const wheres: Array<Record<string, unknown>> = []
    const item = { findMany: async ({ where }: { where: Record<string, unknown> }) => (wheres.push(where), []), count: async () => 0 }
    const Base = Object.values(load(api('items.service.base.ts'))).find((v) => typeof v === 'function') as new (prisma: unknown) => { list(query: object): Promise<{ data: unknown[] }> }
    const { data } = await new Base({ client: { item } }).list(query)
    return { data, where: wheres[0] }
  }

  it('a value it does not know is a filter like any other: it finds nothing', async () => {
    expect(await list({ color: 'teal', accents: 'gold' })).toMatchObject({ data: [], where: { color: 'teal', accents: { has: 'gold' } } })
    await expect(list({ size: 'xl' })).rejects.toMatchObject({ status: 400 })
  })

  it('a repeated or nested parameter never reaches Prisma as an operator', async () => {
    expect((await list({ color: { not: 'red' }, accents: ['red', 'blue'] })).where).toMatchObject({ color: '[object Object]', accents: { has: 'red,blue' } })
  })

  it('does not import the list', () => {
    expect(api('items.service.base.ts')).toContain("import { ITEM_SIZE } from '@acme/shared/domain/items'")
  })
})

it('the integration spec: a blank value is refused, an unknown filter value answers an empty list', () => {
  const spec = api('items.int.spec.ts')
  expect(spec).toContain("['color: refused by its validator', { color: ' ' }]")
  expect(spec).toContain("['accents: refused by its validator', { accents: [' '] }]")
  expect(spec).toContain("['accents: not a list', { accents: ITEM_ACCENTS[0] }]")
  expect(spec).not.toContain("{ color: 'not-an-option' }")
  expect(spec).toMatch(/it\('a color no row has finds nothing', async \(\) => \{\s*const res = await list\('color=not-an-option'\)\s*expect\(\[res\.status, res\.body\.data\]\)\.toEqual\(\[200, \[\]\]\)/)
  expect(spec).toContain("it('a size outside the list answers 400'")
})
