/**
 * `list.filters` with a `date`, a `datetime` and `createdAt`: the generated
 * service run against a fake client, and the cases of the integration spec.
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

const DEFINITION = `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'invoices',
  model: 'Invoice',
  label: { one: 'Invoice', other: 'Invoices' },
  fields: {
    number: { type: 'text', label: 'Number' },
    status: { type: 'enum', label: 'Status', values: { open: 'Open', paid: 'Paid' } },
    dueOn: { type: 'date', label: 'Due on' },
    paidAt: { type: 'datetime', label: 'Paid at', optional: true },
  },
  list: { filters: ['status', 'dueOn', 'paidAt', 'createdAt'], status: { field: 'status' } },
})
`

let root: string
const read = (file: string) => readFileSync(join(root, 'apps/api/src/modules/invoices/generated', file), 'utf-8')

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-dates-'))
  makeMonorepo(root)
  writeFileSync(join(root, 'telamonjs/modules/invoices.ts'), DEFINITION)
  const run = await generateModule(['invoices'], { cwd: root })
  expect([run.exitCode, run.warnings, run.refused]).toEqual([0, [], []])
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

/** The service over a client that records the `where` of each query. */
function service() {
  const load = (source: string): Record<string, unknown> => {
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, experimentalDecorators: true },
    })
    const module = { exports: {} as Record<string, unknown> }
    const require = (id: string): unknown => {
      if (id === '@prisma/client') return { Prisma: {} }
      if (id.startsWith('@acme/shared/domain/')) return load(readFileSync(join(root, 'packages/shared/src/domain/invoices.ts'), 'utf-8'))
      return id.startsWith('.') ? {} : requireReal(id)
    }
    new Function('require', 'module', 'exports', outputText)(require, module, module.exports)
    return module.exports
  }
  const wheres: Array<Record<string, unknown>> = []
  const query = (result: unknown) => async ({ where }: { where: Record<string, unknown> }) => (wheres.push(where), result)
  const Base = Object.values(load(read('invoices.service.base.ts'))).find((v) => typeof v === 'function') as new (prisma: unknown) => Record<
    'list' | 'statusCounts',
    (query: Record<string, unknown>) => Promise<unknown>
  >
  return { wheres, svc: new Base({ client: { invoice: { findMany: query([]), count: async () => 0, groupBy: query([]) } } }) }
}

describe('service', () => {
  it.each(['list', 'statusCounts'] as const)('%s: both ends inclusive, a day as midnight UTC, an instant as it came', async (method) => {
    const { svc, wheres } = service()
    await svc[method]({
      dueOnFrom: '2026-03-01',
      dueOnTo: '2026-03-31',
      paidAtFrom: '2026-03-01T03:00:00.000Z',
      createdTo: '2026-04-01T02:59:59.999Z',
    })
    expect(wheres).toHaveLength(1)
    expect(wheres[0]).toMatchObject({
      dueOn: { gte: new Date('2026-03-01T00:00:00.000Z'), lte: new Date('2026-03-31T00:00:00.000Z') },
      paidAt: { gte: new Date('2026-03-01T03:00:00.000Z') },
      createdAt: { lte: new Date('2026-04-01T02:59:59.999Z') },
    })
  })

  it('no end given, or an empty one: no condition', async () => {
    const { svc, wheres } = service()
    await svc.list({ dueOnFrom: '', createdFrom: undefined })
    expect(Object.keys(wheres[0])).toEqual(['AND'])
  })

  it.each([
    ['a word', { dueOnFrom: 'yesterday' }, /^dueOnFrom must be a date/],
    ['a day that does not exist', { dueOnTo: '2026-02-30' }, /^dueOnTo must be a date/],
    ['an instant for a day', { dueOnTo: '2026-02-01T00:00:00Z' }, /^dueOnTo/],
    ['a day for an instant', { createdFrom: '2026-02-01' }, /^createdFrom must be an ISO 8601 date-time/],
    ['an instant that does not exist', { paidAtTo: '2026-02-30T00:00:00Z' }, /^paidAtTo/],
    ['the parameter twice', { createdFrom: ['2026-02-01T00:00:00Z', '2026-02-02T00:00:00Z'] }, /^createdFrom/],
    ['a list of one', { dueOnFrom: ['2026-02-01'] }, /^dueOnFrom/],
    ['an operator', { dueOnFrom: { not: '2026-02-01' } }, /^dueOnFrom/],
  ])('%s answers 400, in the list and in the counts', async (_, query, message) => {
    const { svc, wheres } = service()
    for (const method of ['list', 'statusCounts'] as const) {
      await expect(svc[method](query)).rejects.toMatchObject({ status: 400, message: expect.stringMatching(message) })
    }
    expect(wheres).toEqual([])
  })
})

it('the query type names both ends', () => {
  const dto = read('invoices.dto.ts')
  for (const name of ['dueOnFrom', 'dueOnTo', 'paidAtFrom', 'paidAtTo', 'createdFrom', 'createdTo']) expect(dto).toContain(`  ${name}?: string\n`)
  expect(dto).not.toMatch(/dueOn\?: string\n {2}(status|paidAt)/)
})

it('the integration spec covers in range, out of range and invalid', () => {
  const spec = read('invoices.int.spec.ts')
  for (const [param, column] of [['dueOn', 'dueOn'], ['paidAt', 'paidAt'], ['created', 'createdAt']]) {
    expect(spec).toContain(`it('filters by ${column}: ${param}From and ${param}To, both inclusive', async () => {`)
    expect(spec).toContain(`it('a ${param}From or ${param}To that is not a date answers 400', async () => {`)
  }
  expect(spec).toContain("for (const value of ['not-a-date', '2026-02-30'])")
  expect(spec).toContain("for (const value of ['2026-01-15', '2026-02-30T12:00:00Z'])")
})
