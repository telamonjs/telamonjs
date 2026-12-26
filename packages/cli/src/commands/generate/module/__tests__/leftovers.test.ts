/** A deleted definition: `generate module` and `--check` name what it left in the app, and remove nothing. */
import { mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { generateModule } from '../command.js'
import { makeMonorepo } from '../__fixtures__/monorepo/make.js'

let root: string
const at = (rel: string) => join(root, rel)
const read = (rel: string) => readFileSync(at(rel), 'utf-8')
const VISITS = 'telamonjs/modules/community-visits.ts'

describe.each([['one schema.prisma', false], ['a schema folder', true]])('generate module — a deleted definition, %s', (_, schemaFolder) => {
  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'telamonjs-gm-left-'))
    makeMonorepo(root, { schemaFolder })
    // a code of its own, to see it named
    writeFileSync(at(VISITS), read(VISITS).replace("permissions: { read: 'communities.read', write: 'communities.write' }", "permissions: { read: 'communities.read', write: 'visits.write' }"))
    expect((await generateModule([], { cwd: root })).warnings).toEqual([])
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  const schema = schemaFolder ? 'packages/shared/prisma/schema/schema.prisma' : 'packages/shared/prisma/schema.prisma'

  it('names the files, the model, the shared lines and the link in the parent, and leaves them there', async () => {
    rmSync(at(VISITS))
    const run = await generateModule([], { cwd: root })
    expect(run.exitCode).toBe(0)
    expect(run.warnings).toHaveLength(1)
    const [warning] = run.warnings
    expect(warning).toContain(`${VISITS} is gone`)
    for (const line of [
      'apps/api/src/modules/community-visits/generated/community-visits.controller.ts',
      'apps/web/src/app/admin/community-visits/config.tsx',
      'apps/web/src/lib/api/community-visits-client.ts',
      'packages/shared/src/domain/community-visits.ts',
      schemaFolder ? 'packages/shared/prisma/schema/community-visits.prisma: model CommunityVisit' : `${schema}: model CommunityVisit`,
      `${schema}: communityVisits CommunityVisit[]`,
      'apps/api/src/app.module.ts: CommunityVisitsModule',
      "packages/shared/src/rbac.ts: 'visits.write'",
      'apps/web/src/app/admin/communities/[id]/tabs.ts: community-visits',
    ]) {
      expect(warning.split('\n').map((l) => l.trim())).toContain(line)
    }
    // another definition still uses this code, and the generated parent already lost its side of the relation
    expect(warning).not.toContain("'communities.read'")
    expect(warning).not.toContain(' visits CommunityVisit[]')
    // named again by --check, which does not fail for it
    const check = await generateModule([], { cwd: root, check: true })
    expect([check.exitCode, check.warnings]).toEqual([0, run.warnings])
    expect(read('apps/api/src/app.module.ts')).toContain('CommunityVisitsModule')
  })

  it('says nothing of a definition that moved, nor of a file that lost its header', async () => {
    renameSync(at(VISITS), at(VISITS.replace('.ts', '.mts')))
    expect((await generateModule(['territories'], { cwd: root })).warnings).toEqual([])
    rmSync(at(VISITS.replace('.ts', '.mts')))
    const kept = 'apps/web/src/lib/api/community-visits-client.ts'
    writeFileSync(at(kept), read(kept).split('\n').slice(2).join('\n'))
    const [warning] = (await generateModule(['territories'], { cwd: root })).warnings
    expect(warning).toContain(`${VISITS} is gone`)
    expect(warning).not.toContain(kept)
  })

  it("reads either quote: the app's Prettier may write double ones", async () => {
    rmSync(at(VISITS))
    const controller = 'apps/api/src/modules/community-visits/generated/community-visits.controller.ts'
    for (const file of [controller, 'apps/api/src/app.module.ts', 'packages/shared/src/rbac.ts']) writeFileSync(at(file), read(file).replace(/'/g, '"'))
    writeFileSync(at('apps/api/src/app.module.ts'), read('apps/api/src/app.module.ts').replace('import { CommunityVisitsModule }', 'import {\n  CommunityVisitsModule,\n}'))
    const [warning] = (await generateModule(['territories'], { cwd: root })).warnings
    expect(warning).toContain('packages/shared/src/rbac.ts: "visits.write"')
    expect(warning).toContain('apps/api/src/app.module.ts: CommunityVisitsModule')
  })

  it('does not name a permission another file of the API uses', async () => {
    rmSync(at(VISITS))
    writeFileSync(at('apps/api/src/reports.controller.ts'), '@Permissions("visits.write")\n')
    expect((await generateModule([], { cwd: root })).warnings[0]).not.toContain('visits.write')
  })
})
