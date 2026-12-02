import { afterAll, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { lintProject } from './lint.js'

const root = mkdtempSync(join(tmpdir(), 'telamonjs-no-crud-pages-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const CONFIG = `import type { CrudConfig } from '@telamonjs/ui'
export const config: CrudConfig<{ id: string }> = { list: { columns: [] }, query: { queryKey: ['x'], queryFn: async () => ({ data: [], total: 0 }) } } as never
`
const HUB = `'use client'
import { AdminHeader, AdminTabs, ShellPage, useTabUrlSync } from '@telamonjs/ui'
import { tabs } from './tabs'
export default function Page() {
  const { activeTab, setTab } = useTabUrlSync({ tabs: tabs.map((t) => t.id) })
  return (
    <ShellPage>
      <AdminHeader title='X' />
      <AdminTabs tabs={tabs.map((t) => ({ value: t.id, label: t.label, content: null }))} value={activeTab} onValueChange={setTab} />
    </ShellPage>
  )
}
`

/** A module folder with config.tsx plus `pages` (relative path → source); returns its no-crud-pages findings. */
function crudPages(name: string, pages: Record<string, string>): string[] {
  const dir = join(root, name)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'config.tsx'), CONFIG)
  for (const [rel, body] of Object.entries(pages)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), body)
  }
  return lintProject(dir)
    .findings.filter((f) => f.rule === 'no-crud-pages')
    .map((f) => f.file.slice(dir.length + 1))
}

describe('no-crud-pages', () => {
  it('accepts an [id]/page.tsx detail hub: AdminTabs + useTabUrlSync, no form', () => {
    expect(crudPages('hub', { '[id]/page.tsx': HUB })).toEqual([])
  })

  it('accepts a rail hub: AdminPortal + useTabUrlSync, no form', () => {
    const rail = HUB.replace(/AdminTabs/g, 'AdminPortal').replace('tabs: tabs.map((t) => t.id) }', 'tabs: tabs.map((t) => t.id), allowNone: true }')
    expect(crudPages('rail', { '[id]/page.tsx': rail })).toEqual([])
  })

  it('rejects an [id]/page.tsx that is not a hub (no AdminTabs nor AdminPortal, or no useTabUrlSync)', () => {
    expect(crudPages('plain', { '[id]/page.tsx': 'export default function Page() { return null }\n' })).toEqual(['[id]/page.tsx'])
    expect(crudPages('no-sync', { '[id]/page.tsx': HUB.replace(/useTabUrlSync/g, 'useTabs') })).toEqual(['[id]/page.tsx'])
  })

  it('rejects a hub that renders a form (an edit page in disguise)', () => {
    const form = HUB.replace("<AdminHeader title='X' />", "<AdminHeader title='X' />\n      <EditForm />").replace(
      "import { tabs } from './tabs'",
      "import { tabs } from './tabs'\nimport { EditForm } from '@telamonjs/ui'"
    )
    expect(crudPages('form', { '[id]/page.tsx': form })).toEqual(['[id]/page.tsx'])
    expect(crudPages('raw-form', { '[id]/page.tsx': HUB.replace("<AdminHeader title='X' />", "<form />") })).toEqual(['[id]/page.tsx'])
    expect(crudPages('rhf', { '[id]/page.tsx': `import { useForm } from 'react-hook-form'\n${HUB}` })).toEqual(['[id]/page.tsx'])
  })

  it('always rejects create and edit routes, even shaped as a hub', () => {
    expect(
      crudPages('routes', { 'adicionar/page.tsx': HUB, 'new/page.tsx': HUB, '[id]/editar/page.tsx': HUB, '[id]/edit/page.tsx': HUB, '[id]/page.tsx': HUB }).sort()
    ).toEqual(['[id]/edit/page.tsx', '[id]/editar/page.tsx', 'adicionar/page.tsx', 'new/page.tsx'])
  })
})
