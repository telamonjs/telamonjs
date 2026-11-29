import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { migrate } from './index.js'
import { CLIENT_HOME, DEPRECATED, queryParams, subpathImports, unwrapAsQueryFn } from './transforms.js'

const fixtures = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__')
const tmps: string[] = []

/** A throwaway copy of the fixture app (never write into __fixtures__). */
function copyApp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'telamonjs-migrate-'))
  tmps.push(dir)
  cpSync(join(fixtures, 'app'), dir, { recursive: true })
  return dir
}

function files(dir: string): Record<string, string> {
  return Object.fromEntries(
    (readdirSync(dir, { recursive: true, encoding: 'utf-8' }) as string[])
      .filter((rel) => /\.tsx?$/.test(rel))
      .sort()
      .map((rel) => [rel, readFileSync(join(dir, rel), 'utf-8')])
  )
}

afterEach(() => {
  for (const dir of tmps.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('telamonjs migrate', () => {
  describe('fixture app', () => {
    it('all transforms: rewrites the files to the expected output', async () => {
      const dir = copyApp()
      const report = migrate({ cwd: dir, transforms: ['subpath-imports', 'query-params', 'unwrap-asqueryfn'] })
      for (const [rel, text] of Object.entries(files(join(dir, 'src')))) {
        await expect(text).toMatchFileSnapshot(join(fixtures, 'expected', 'src', rel))
      }
      expect(report.changed).toEqual({
        'subpath-imports': {
          files: ['src/admin/i18n-only.tsx', 'src/admin/paged-client.tsx', 'src/admin/usuarios/config.tsx', 'src/lib/users-service.ts', 'src/lib/with-external-filters.ts'],
          changes: 2 + 1 + 4 + 2 + 1,
        },
        'query-params': { files: ['src/admin/usuarios/config.tsx', 'src/lib/with-external-filters.ts'], changes: 2 },
        'unwrap-asqueryfn': { files: ['src/admin/usuarios/config.tsx'], changes: 1 },
      })
      expect(report.manual.map((m) => [m.file, m.reason.split(':')[0]])).toEqual([
        ['src/lib/ambiguous.ts', 'query-params'],
        ['src/lib/ambiguous.ts', 'unwrap-asqueryfn'],
      ])
      expect(report.manual[0].reason).toContain('line 5')
    })

    it('is idempotent: a second run changes nothing', () => {
      const dir = copyApp()
      const all = ['subpath-imports', 'query-params', 'unwrap-asqueryfn'] as const
      migrate({ cwd: dir, transforms: [...all] })
      const after = files(dir)
      const second = migrate({ cwd: dir, transforms: [...all] })
      expect(files(dir)).toEqual(after)
      expect(Object.values(second.changed).every((c) => c.files.length === 0 && c.changes === 0)).toBe(true)
    })

    it('--dry-run reports the same changes and writes nothing', () => {
      const dir = copyApp()
      const before = files(dir)
      const dry = migrate({ cwd: dir, dryRun: true })
      expect(files(dir)).toEqual(before)
      expect(dry.dryRun).toBe(true)
      expect(dry.changed['subpath-imports'].files).toHaveLength(5)
      expect(migrate({ cwd: copyApp() }).changed).toEqual(dry.changed)
    })

    it('runs subpath-imports and query-params by default; unwrap-asqueryfn is opt-in', () => {
      const dir = copyApp()
      const report = migrate({ cwd: dir })
      expect(report.transforms).toEqual(['subpath-imports', 'query-params'])
      expect(readFileSync(join(dir, 'src/admin/usuarios/config.tsx'), 'utf-8')).toContain('asQueryFn<User>(legacyApi.list)')
    })

    it('notes a missing @telamonjs/data dependency when a client file was pointed at it', () => {
      const dir = copyApp()
      expect(migrate({ cwd: dir }).notes).toEqual([expect.stringContaining('add @telamonjs/data')])
      const app = copyApp()
      writeFileSync(join(app, 'package.json'), JSON.stringify({ dependencies: { '@telamonjs/ui': '^1.0.0', '@telamonjs/data': '^1.0.0' } }))
      expect(migrate({ cwd: app }).notes).toEqual([])
      const noClient = copyApp()
      rmSync(join(noClient, 'src/admin/paged-client.tsx'))
      expect(migrate({ cwd: noClient }).notes).toEqual([])
    })

    it('scans only files that import @telamonjs/ui', () => {
      expect(migrate({ cwd: copyApp(), dryRun: true }).files).toBe(7)
    })
  })

  describe('subpath-imports', () => {
    const run = (text: string) => subpathImports(text, 'x.tsx')

    it('keeps aliases and inline `type`, leaves other names in the root import', () => {
      const out = run(`import { Badge, type KanbanCard as Card, Timeline as T } from '@telamonjs/ui'\n`)
      expect(out.text).toBe(`import { Badge } from '@telamonjs/ui'\nimport { type KanbanCard as Card, Timeline as T } from '@telamonjs/ui/business'\n`)
      expect(out.changes).toBe(2)
    })

    it('keeps a declaration-level `import type` type-only', () => {
      expect(run(`import type { StatCardProps } from '@telamonjs/ui'\n`).text).toBe(`import type { StatCardProps } from '@telamonjs/ui/cards'\n`)
    })

    it('merges into an existing import from the subpath of the same kind', () => {
      const out = run(`import { msg } from '@telamonjs/ui'\nimport type { I18nText } from '@telamonjs/ui/i18n'\nimport { useText } from '@telamonjs/ui/i18n'\n`)
      expect(out.text).toBe(`import type { I18nText } from '@telamonjs/ui/i18n'\nimport { useText, msg } from '@telamonjs/ui/i18n'\n`)
    })

    it('splits one root import across several subpaths', () => {
      const out = run(`import { DetailCard, StatusFilter, LineChartLazy } from '@telamonjs/ui';\n`)
      expect(out.text).toBe(
        `import { DetailCard } from '@telamonjs/ui/detail';\nimport { StatusFilter } from '@telamonjs/ui/filters';\nimport { LineChartLazy } from '@telamonjs/ui/charts';\n`
      )
    })

    it('keeps a multi-line import multi-line (indent, trailing comma) only when one line would pass 80 columns', () => {
      const text = `import {\n    ListPage,\n    DetailLayout,\n    DetailCard,\n    DetailField,\n    DetailActions,\n    DetailStatsGrid,\n} from "@telamonjs/ui";\n`
      expect(run(text).text).toBe(
        `import { ListPage } from "@telamonjs/ui";\nimport {\n    DetailLayout,\n    DetailCard,\n    DetailField,\n    DetailActions,\n    DetailStatsGrid,\n} from "@telamonjs/ui/detail";\n`
      )
    })

    it("'use client' file: a data-contract name goes to @telamonjs/data, never to the server entry", () => {
      const out = run(`'use client'\nimport { createPaginatedResponse, buildPrismaOrderBy, ListPage } from '@telamonjs/ui'\n`)
      // buildPrismaOrderBy is not in @telamonjs/data's root: it keeps its /server home
      expect(out.text).toBe(
        `'use client'\nimport { ListPage } from '@telamonjs/ui'\nimport { createPaginatedResponse } from '@telamonjs/data'\nimport { buildPrismaOrderBy } from '@telamonjs/ui/server'\n`
      )
      const server = `import { createPaginatedResponse } from '@telamonjs/ui'\n`
      expect(run(server).text).toBe(`import { createPaginatedResponse } from '@telamonjs/ui/server'\n`)
    })

    it('the client redirect covers every /server name the @telamonjs/data root exports', async () => {
      const data = await import('../../../../data/src/index.js')
      const serverNames = Object.keys(DEPRECATED).filter((n) => DEPRECATED[n] === '@telamonjs/ui/server')
      expect(Object.keys(CLIENT_HOME).sort()).toEqual(serverNames.filter((n) => n in data).sort())
    })

    it('leaves a file without deprecated names untouched', () => {
      const text = `import { ListPage } from '@telamonjs/ui'\nimport { LineChart } from 'recharts-like'\n`
      expect(run(text)).toEqual({ text, changes: 0, manual: [] })
    })

    it('every deprecated name maps to a @telamonjs/ui subpath', () => {
      expect(Object.keys(DEPRECATED).length).toBeGreaterThan(0)
      expect(Object.values(DEPRECATED).every((s) => /^@telamonjs\/ui\/[a-z0-9-]+$/.test(s))).toBe(true)
    })
  })

  describe('query-params', () => {
    const run = (text: string) => queryParams(text, 'x.ts')

    it('renames a queryFn param, a `queryFn()` method and a `const queryFn`', () => {
      const out = run(
        `import { type PaginationParams } from '@telamonjs/ui'\nconst a = { queryFn(p: PaginationParams) { return p } }\nconst queryFn = (p: PaginationParams) => p\n`
      )
      expect(out.text).toBe(`import { type ListQueryParams } from '@telamonjs/ui'\nconst a = { queryFn(p: ListQueryParams) { return p } }\nconst queryFn = (p: ListQueryParams) => p\n`)
      expect(out.changes).toBe(2)
    })

    it('keeps an alias: only the imported name changes', () => {
      const out = run(`import type { PaginationParams as P } from '@telamonjs/ui'\nexport const q = { queryFn: (p: P) => p }\n`)
      expect(out.text).toBe(`import type { ListQueryParams as P } from '@telamonjs/ui'\nexport const q = { queryFn: (p: P) => p }\n`)
    })

    it('reuses an existing ListQueryParams import and drops PaginationParams', () => {
      const out = run(`import type { PaginationParams, ListQueryParams } from '@telamonjs/ui'\nexport const q = { queryFn: (p: PaginationParams): ListQueryParams => p }\n`)
      expect(out.text).toBe(`import type { ListQueryParams } from '@telamonjs/ui'\nexport const q = { queryFn: (p: ListQueryParams): ListQueryParams => p }\n`)
    })

    it('ignores PaginationParams from another module and files without the queryFn pattern', () => {
      const other = `import type { PaginationParams } from '@telamonjs/ui/server'\nexport const q = { queryFn: (p: PaginationParams) => p }\n`
      expect(run(other).changes).toBe(0)
      const service = `import type { PaginationParams } from '@telamonjs/ui'\nexport function list(p: PaginationParams) { return p }\n`
      expect(run(service)).toEqual({ text: service, changes: 0, manual: [] })
    })
  })

  describe('unwrap-asqueryfn', () => {
    it('unwraps every call and drops the import when nothing else uses it', () => {
      const text = `import { asQueryFn } from '@telamonjs/ui'\nimport { ListPage } from '@telamonjs/ui'\nexport const a = { queryFn: asQueryFn(api.list) }\nexport const b = asQueryFn<User>(other.list)\n`
      const out = unwrapAsQueryFn(text, 'x.ts')
      expect(out.text).toBe(`import { ListPage } from '@telamonjs/ui'\nexport const a = { queryFn: api.list }\nexport const b = other.list\n`)
      expect(out.changes).toBe(2)
    })
  })
})
