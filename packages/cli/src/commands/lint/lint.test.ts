import { describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lintProject } from './lint.js'

const fixtures = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__')

describe('telamonjs lint', () => {
  it('good fixture (cargos) → 0 findings', () => {
    const report = lintProject(join(fixtures, 'good', 'admin'))
    expect(report.files).toBe(3)
    expect(report.findings).toEqual([])
  })

  it('bad fixture (jobs) → the expected rules, with errors', () => {
    const report = lintProject(join(fixtures, 'bad', 'admin'))
    const rules = new Set(report.findings.map((f) => f.rule))
    for (const rule of [
      'list-infinite',
      'list-title-empty',
      'list-pagesize',
      'actions-icon-tooltip',
      'no-fetch-in-config',
      'no-crud-pages',
      'icons-from-registry',
      'no-raw-link',
      'button-icon-size',
    ]) {
      expect(rules, `missing ${rule}`).toContain(rule)
    }
    expect(report.errors).toBeGreaterThan(0)
  })

  it('JSX rules flag only what the AST proves (no-raw-link, button-icon-size, icons-from-registry)', () => {
    const report = lintProject(join(fixtures, 'bad', 'admin'))
    const lines = (rule: string) =>
      report.findings.filter((f) => f.rule === rule && f.file.endsWith('Foo.tsx')).map((f) => f.line)
    // <Link className="underline"> (13) and <a href> (16); target=_blank, download, Button asChild,
    // RecordLink and <a> in a markdown `components={{ a }}` override pass
    expect(lines('no-raw-link')).toEqual([13, 16])
    // <Icon className="h-3 w-3"/> (29); h-4 w-4 and non-literal className pass
    expect(lines('button-icon-size')).toEqual([29])
    const lucide = report.findings.filter((f) => f.rule === 'icons-from-registry')
    expect(lucide).toHaveLength(1)
    expect(lucide[0].file.endsWith('jobs/config.tsx')).toBe(true)
    expect(lucide[0].severity).toBe('error')
  })

  it('prefer-subpath-import warns per deprecated root name, naming its subpath (aliases and `type` too)', () => {
    const report = lintProject(join(fixtures, 'bad', 'admin'))
    const found = report.findings.filter((f) => f.rule === 'prefer-subpath-import')
    expect(found.map((f) => [f.file.split('/').at(-1), f.line, f.severity])).toEqual([
      ['Foo.tsx', 4, 'warning'],
      ['Foo.tsx', 4, 'warning'],
      // config.tsx too (SemanticCard, SemanticField): the rule runs on every file
      ['config.tsx', 10, 'warning'],
      ['config.tsx', 11, 'warning'],
    ])
    expect(found[0].message).toContain("`LineChart` from '@telamonjs/ui' is deprecated — import it from '@telamonjs/ui/charts'")
    expect(found[1].message).toContain("`DetailCardProps` from '@telamonjs/ui' is deprecated — import it from '@telamonjs/ui/detail'")
    // `Button` (same import) has no subpath: not reported
    expect(found.some((f) => f.message.includes('`Button`'))).toBe(false)
  })

  it("prefer-subpath-import names @telamonjs/data, not the server entry, in a 'use client' file", () => {
    const dir = mkdtempSync(join(tmpdir(), 'telamonjs-lint-'))
    try {
      mkdirSync(join(dir, 'admin', 'x'), { recursive: true })
      writeFileSync(join(dir, 'admin', 'x', 'Paged.tsx'), `'use client'\nimport { createPaginatedResponse } from '@telamonjs/ui'\nexport const p = createPaginatedResponse\n`)
      const found = lintProject(join(dir, 'admin')).findings.filter((f) => f.rule === 'prefer-subpath-import')
      expect(found.map((f) => f.message)).toEqual([expect.stringContaining("import it from '@telamonjs/data'")])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('prefer-notify warns on the shadcn toast names from the root (toast, useToast, Toaster), not on notify/Sonner', () => {
    const dir = mkdtempSync(join(tmpdir(), 'telamonjs-lint-'))
    try {
      mkdirSync(join(dir, 'admin', 'x'), { recursive: true })
      writeFileSync(
        join(dir, 'admin', 'x', 'Save.tsx'),
        `'use client'\nimport { toast as t, useToast, Toaster, notify, Sonner } from '@telamonjs/ui'\nimport { toast } from 'sonner'\nexport const a = [t, useToast, Toaster, notify, Sonner, toast]\n`
      )
      const found = lintProject(join(dir, 'admin')).findings.filter((f) => f.rule === 'prefer-notify')
      expect(found.map((f) => [f.line, f.severity])).toEqual([
        [2, 'warning'],
        [2, 'warning'],
        [2, 'warning'],
      ])
      expect(found[0].message).toContain("`toast` from '@telamonjs/ui'")
      expect(found[0].message).toContain('`notify`')
      expect(found[2].message).toContain('`Sonner`')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('`// telamonjs-lint-disable-file <regra>` silencia só aquela regra naquele arquivo', () => {
    const report = lintProject(join(fixtures, 'bad', 'admin'))
    const crudPages = report.findings.filter((f) => f.rule === 'no-crud-pages').map((f) => f.file)
    // adicionar/page.tsx continua acusado; [id]/page.tsx tem o diretivo e some
    expect(crudPages.some((f) => f.endsWith('adicionar/page.tsx'))).toBe(true)
    expect(crudPages.some((f) => f.includes('[id]'))).toBe(false)
  })
})
