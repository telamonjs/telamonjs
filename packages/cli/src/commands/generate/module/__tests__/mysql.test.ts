/**
 * `generate module` in an app on MySQL: what Prisma does not have there is
 * refused before anything is written (a list column, a partial unique) or left
 * out of the output (`mode` of a string filter, `@db.Timestamptz`).
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { generateModule } from '../command.js'
import { makeMonorepo } from '../__fixtures__/monorepo/make.js'

const SCHEMA = 'packages/shared/prisma/schema.prisma'
let root: string
const read = (rel: string) => readFileSync(join(root, rel), 'utf-8')
const edit = (rel: string, change: (text: string) => string) => writeFileSync(join(root, rel), change(read(rel)))
/** Adds a field to the communities definition. */
const addField = (source: string) => edit('telamonjs/modules/communities.ts', (t) => t.replace('  fields: {\n', `  fields: {\n    ${source},\n`))

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-mysql-'))
  makeMonorepo(root)
  edit(SCHEMA, (t) => t.replace('provider = "postgresql"', 'provider = "mysql"'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('generate module — MySQL', () => {
  it('refuses a multiple enum and a partial unique by name, and writes nothing', async () => {
    addField("tags: { type: 'enum', label: 'Tags', multiple: true, optional: true, values: { a: 'A' } }")
    edit('telamonjs/modules/territories.ts', (t) => t.replace(/unique: \[\{/, "unique: [{ where: { code: 'x' },"))
    const before = read(SCHEMA)
    const run = generateModule([], { cwd: root })
    await expect(run).rejects.toThrow(/MySQL[\s\S]*communities\.tags: multiple[\s\S]*territories: unique\.where/)
    expect(read(SCHEMA)).toBe(before)
  })

  it('leaves out the case mode of the search and the timezone type of a datetime', async () => {
    addField("opensAt: { type: 'datetime', label: 'Opens at', optional: true }")
    expect((await generateModule([], { cwd: root })).exitCode).toBe(0)
    const base = read('apps/api/src/modules/communities/generated/communities.service.base.ts')
    expect(base).toContain('{ name: { contains: query.search } },')
    expect(base).not.toContain('insensitive')
    expect(read(SCHEMA)).toMatch(/\n {2}opensAt +DateTime\?\n/)
    expect((await generateModule([], { cwd: root, check: true })).exitCode).toBe(0)
  })
})
