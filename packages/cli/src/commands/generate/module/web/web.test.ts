/**
 * Web templates of `generate module`: golden files for a fixture monorepo
 * (both messages and menu layouts), a `tsc` compile of the output against
 * the real @telamonjs/ui, `telamonjs lint` on it, and idempotency.
 */
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import ts from 'typescript'
import { z } from 'zod'
import { detectLayout } from '../../../_shared/layout.js'
import { lintProject } from '../../../lint/lint.js'
import { GenerationPlan } from '../engine.js'
import { typeCheckWeb } from '../__fixtures__/web-compile.js'
import { loadModules } from '../load.js'
import { planDomain } from '../domain.js'
import { planWeb, type WebContext } from './index.js'

const here = dirname(fileURLToPath(import.meta.url))
const FIXTURE = join(here, '__fixtures__', 'app')
// Inside packages/cli: tsc resolves @telamonjs/ui, zod and react-query from its node_modules.
const cliRoot = join(here, '..', '..', '..', '..', '..')

const temps: string[] = []
function copyFixture(): string {
  const root = mkdtempSync(join(cliRoot, '.web-module-'))
  temps.push(root)
  cpSync(FIXTURE, root, { recursive: true })
  return root
}
afterAll(() => {
  for (const t of temps) rmSync(t, { recursive: true, force: true })
})

// The template's .prettierrc without its tailwind plugin.
async function format(path: string, body: string): Promise<string> {
  const prettier = await import('prettier')
  return prettier.format(body, { filepath: path, semi: false, singleQuote: true, tabWidth: 2, trailingComma: 'es5' })
}

async function plan(root: string): Promise<GenerationPlan> {
  const { config, modules } = await loadModules(root)
  const ctx: WebContext = { root, layout: detectLayout(root), modules, config, format, sharedPackage: '@acme/shared' }
  const p = new GenerationPlan(root)
  for (const mod of modules) {
    // the domain files the web imports (planned by the command next to planWeb)
    await planDomain(p, mod, ctx)
    await planWeb(p, mod, ctx)
  }
  return p
}

/** Every file under `dir` (relative path → content), sorted. */
function tree(dir: string): Record<string, string> {
  return Object.fromEntries(
    (readdirSync(dir, { recursive: true, encoding: 'utf-8' }) as string[])
      .filter(rel => /\.(tsx?|json)$/.test(rel))
      .sort()
      .map(rel => [rel, readFileSync(join(dir, rel), 'utf-8')])
  )
}

describe('planWeb — single-file messages and menu', () => {
  let root: string
  let generated: GenerationPlan
  let split: { created: string[]; modified: string[] }

  beforeAll(async () => {
    root = copyFixture()
    generated = await plan(root)
    split = generated.split()
    generated.apply()
  })

  it('plans the client, config, owned seam and page per module, the detail hubs and the sub-resource tab, plus menu and messages', () => {
    expect(split.created).toEqual([
      'apps/web/src/app/admin/access-entries/_components/AccessEntriesTab.tsx',
      'apps/web/src/app/admin/access-entries/config.custom.tsx',
      'apps/web/src/app/admin/access-entries/config.tsx',
      'apps/web/src/app/admin/access-entries/page.tsx',
      'apps/web/src/app/admin/communities/[id]/page.tsx',
      'apps/web/src/app/admin/communities/[id]/tabs.ts',
      'apps/web/src/app/admin/communities/_components/DataTab.tsx',
      'apps/web/src/app/admin/communities/config.custom.tsx',
      'apps/web/src/app/admin/communities/config.tsx',
      'apps/web/src/app/admin/communities/page.tsx',
      'apps/web/src/app/admin/community-visits/_components/CommunityVisitsTab.tsx',
      'apps/web/src/app/admin/community-visits/config.custom.tsx',
      'apps/web/src/app/admin/community-visits/config.tsx',
      'apps/web/src/app/admin/orders/config.custom.tsx',
      'apps/web/src/app/admin/orders/config.tsx',
      'apps/web/src/app/admin/orders/page.tsx',
      'apps/web/src/app/admin/plots/[id]/page.tsx',
      'apps/web/src/app/admin/plots/[id]/tabs.ts',
      'apps/web/src/app/admin/plots/_components/DataTab.tsx',
      'apps/web/src/app/admin/plots/config.custom.tsx',
      'apps/web/src/app/admin/plots/config.tsx',
      'apps/web/src/app/admin/plots/page.tsx',
      'apps/web/src/app/admin/territories/[id]/page.tsx',
      'apps/web/src/app/admin/territories/[id]/tabs.ts',
      'apps/web/src/app/admin/territories/_components/DataTab.tsx',
      'apps/web/src/app/admin/territories/config.custom.tsx',
      'apps/web/src/app/admin/territories/config.tsx',
      'apps/web/src/app/admin/territories/page.tsx',
      'apps/web/src/lib/api/access-entries-client.ts',
      'apps/web/src/lib/api/communities-client.ts',
      'apps/web/src/lib/api/community-visits-client.ts',
      'apps/web/src/lib/api/orders-client.ts',
      'apps/web/src/lib/api/plots-client.ts',
      'apps/web/src/lib/api/territories-client.ts',
      'packages/shared/src/domain/access-entries.ts',
      'packages/shared/src/domain/communities.ts',
      'packages/shared/src/domain/community-visits.ts',
      'packages/shared/src/domain/orders.ts',
      'packages/shared/src/domain/plots.ts',
      'packages/shared/src/domain/territories.ts',
    ])
    expect(split.modified).toEqual([
      'apps/web/messages/en.json',
      'apps/web/messages/es.json',
      'apps/web/messages/pt-BR.json',
      'apps/web/src/config/menu.ts',
    ])
    expect(generated.warnings).toEqual([])
  })

  it('a status enum is drawn as buttons with counts: default group, All last, rare value and refs in the Filters panel, state in the URL', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/orders/page.tsx'), 'utf-8')
    expect(page).toContain('urlSync')
    expect(page).toContain('urlFilters={URL_FILTERS}')
    expect(page).toContain("displayMode: 'buttons'")
    expect(page).toContain("defaultValue: 'in-progress'")
    expect(page).toContain('showAll: true')
    expect(page).toContain('more: true')
    expect(page).toContain("dot: toneDot('in-progress')")
    expect(page).toContain('useUrlFilters(FILTERS)')
    expect(page).toContain('filtersPanel={filtersPanel}')
    expect(page).toContain('onClearFilters={onClearFilters}')
    // no filter state of its own: the URL is the source
    expect(page).not.toContain('useState')
    // the ref filter's chip and search come from the options loader of the config
    expect(page).toContain("param: 'communityId'")
    expect(page).toContain('queryFn: () => ordersApi.statusCounts(values)')
    expect(page).toContain('description={msg(\'orders.description\')}')
  })

  it('list.reorder with status buttons: dragging waits for a community in the Filters panel; other filters leave it on (partial)', () => {
    // Prettier decides the line breaks: compare with the whitespace folded
    const read = (rel: string) => readFileSync(join(root, 'apps/web/src', rel), 'utf-8').replace(/\s+/g, ' ')
    expect(read('lib/api/orders-client.ts')).toContain("reorder: (ids: string[]): Promise<void> => apiPatch(`${BASE_URL}/reorder`, { ids }),")
    const config = read('app/admin/orders/config.tsx')
    expect(config).toContain(
      "reorder: { onReorder: (ids) => ordersApi.reorder(ids), getLabel: (row) => String(row.reference), permission: 'orders.write', within: 'communityId', // the API takes the rows on screen and keeps the ones a filter or a search hides in place partial: true, },"
    )
    // the server writes the position: no form field, schema key, default nor column; the list is sorted by it
    expect(config).not.toContain("name: 'position'")
    expect(config).not.toContain('position:')
    expect(config).not.toContain("accessorKey: 'position'")
    // the server lists them by position: a default sort here would be a column sort, which turns dragging off
    expect(config).not.toContain('defaultSortBy')

    const page = read('app/admin/orders/page.tsx')
    expect(page).toContain(
      "reorder: ordersConfig.list.reorder && { ...ordersConfig.list.reorder, disabled: !values.communityId ? msg('telamonjs.data.reorderOffWithin', { label: text(msg('orders.fields.community')) ?? '', }) : undefined, },"
    )
    expect(page).toContain('const text = useText()')
    expect(page).toContain('[counts.data, values, text]')
  })

  it('without list.status each filter stays a toolbar select, now kept in the URL; the New button moves to the header', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/plots/page.tsx'), 'utf-8')
    expect(page).toContain("const URL_FILTERS = { status: 'string', crops: 'string' } as const")
    expect(page).toContain("displayMode: 'select'")
    expect(page).toContain('showAdd: false')
    expect(page).toContain("setParams({ create: '1' })")
    expect(page).toContain("can(user, 'plots.write')")
  })

  it('the header create button is the one of the built-in lists: TabToolbar.AddButton (Plus icon, "New")', () => {
    for (const name of ['orders', 'plots']) {
      const page = readFileSync(join(root, `apps/web/src/app/admin/${name}/page.tsx`), 'utf-8')
      expect(page, name).toMatch(/<TabToolbar\.AddButton\s[^>]*onClick=\{\(\) => setParams\(\{ create: '1' \}\)\}/)
      expect(page, name).not.toContain('telamonjs.common.add')
      expect(page, name).not.toMatch(/\bButton\b,|<Button/)
    }
  })

  it('the empty state names the module: list.empty text and icon, else the module icon', () => {
    const orders = readFileSync(join(root, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    expect(orders).toContain("emptyTitle: msg('orders.empty.title'),")
    expect(orders).toContain("emptyDescription: msg('orders.empty.description'),")
    expect(orders).toContain("emptyIcon: 'Inbox',")
    const messages = JSON.parse(readFileSync(join(root, 'apps/web/messages/pt-BR.json'), 'utf-8'))
    expect(messages.orders.empty).toEqual({ title: 'Nenhum pedido ainda', description: 'Os pedidos das comunidades aparecem aqui.' })
    // in every locale, as the labels
    expect(JSON.parse(readFileSync(join(root, 'apps/web/messages/en.json'), 'utf-8')).orders.empty.title).toBe('Nenhum pedido ainda')
    // without list.empty: the library's texts, the module's icon (a sub-resource without a menu: its parent's)
    const plots = readFileSync(join(root, 'apps/web/src/app/admin/plots/config.tsx'), 'utf-8')
    expect(plots).toContain("emptyIcon: 'Grid',")
    expect(plots).not.toContain('emptyTitle')
    expect(messages.plots.empty).toBeUndefined()
    const visits = readFileSync(join(root, 'apps/web/src/app/admin/community-visits/config.tsx'), 'utf-8')
    expect(visits).toContain("emptyIcon: 'Home',")
  })

  it('form.sections: titled sections with icons, fields in the order listed, texts in every locale; tabs on both dialogs', () => {
    const config = readFileSync(join(root, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    expect(config).toMatch(
      /label: msg\('orders\.sections\.reference\.label'\),\s+description: msg\('orders\.sections\.reference\.description'\),\s+icon: 'Hash',\s+grid: '2',/
    )
    expect(config).toMatch(/label: msg\('orders\.sections\.total\.label'\),\s+icon: 'Wallet',\s+grid: '2',/)
    // the section's order, not the definition's: total before status
    expect(config.indexOf("name: 'total'")).toBeLessThan(config.indexOf("name: 'status',"))
    expect(config).not.toContain('telamonjs.common.details')
    expect(config).toMatch(/edit: \{\s+urlParam: 'edit',[^}]*useTabs: true,/)
    expect(config).toMatch(/create: \{\s+urlParam: 'create',[\s\S]*?useTabs: true,/)
    const sections = {
      reference: { label: 'Identificação', description: 'Como o pedido aparece nas listas' },
      total: { label: 'Situação e valores' },
    }
    for (const locale of ['pt-BR', 'en', 'es']) {
      expect(JSON.parse(readFileSync(join(root, `apps/web/messages/${locale}.json`), 'utf-8')).orders.sections, locale).toEqual(sections)
    }
    // without form.sections: the one "Details" section, no tabs setting
    const plots = readFileSync(join(root, 'apps/web/src/app/admin/plots/config.tsx'), 'utf-8')
    expect(plots).toContain("label: msg('telamonjs.common.details'),")
    expect(plots).not.toMatch(/useTabs|\.sections\./)
  })

  it('form.sections[].column: on the section, whose fields then follow the width of the column (no grid)', async () => {
    const other = copyFixture()
    const file = join(other, 'telamonjs/modules/orders.ts')
    const columns = [1, 2]
    writeFileSync(
      file,
      readFileSync(file, 'utf-8').replace(/tabs: true,?/, '').replace(/icon: '(Hash|Wallet)',/g, m => `${m} column: ${columns.shift()},`)
    )
    ;(await plan(other)).apply()
    const config = readFileSync(join(other, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    expect(config).toMatch(/icon: 'Hash',\s+column: 1,\s+fields: \[/)
    expect(config).toMatch(/icon: 'Wallet',\s+column: 2,\s+fields: \[/)
    typeCheckWeb(join(other, 'apps/web'))
  }, 120_000)

  it('placeholder: source-language text in every locale, set on the form field', () => {
    const config = readFileSync(join(root, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    expect(config).toContain("placeholder: msg('orders.placeholders.reference'),")
    for (const locale of ['pt-BR', 'en', 'es']) {
      expect(JSON.parse(readFileSync(join(root, `apps/web/messages/${locale}.json`), 'utf-8')).orders.placeholders, locale).toEqual({ reference: 'PED-0001' })
    }
    expect(readFileSync(join(root, 'apps/web/src/app/admin/plots/config.tsx'), 'utf-8')).not.toContain('placeholder')
  })

  it('a decimal field carries its scale, so the form can read a typed thousands separator', () => {
    const config = (m: string) => readFileSync(join(root, `apps/web/src/app/admin/${m}/config.tsx`), 'utf-8')
    expect(config('plots')).toMatch(/name: 'price',[^}]*type: 'float',\n\s*scale: 2,/)
    expect(config('communities')).toMatch(/name: 'area',[^}]*type: 'float',\n\s*scale: 3,/)
    expect(config('communities')).toMatch(/name: 'latitude',[^}]*type: 'float',\n\s*\}/)
  })

  it('one tone map per module colors the status buttons, the status column and the header badge', () => {
    const config = readFileSync(join(root, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    // a value takes its group's tone; untoned values are left out (neutral where read)
    expect(config).toMatch(
      /export const statusTones: Record<string, StatusTone> = \{\s+'in-progress': 'info',\s+draft: 'info',\s+sent: 'info',\s+opened: 'info',\s+accepted: 'success',\s+void: 'neutral',\s+\}/
    )
    expect(config).toMatch(/<StatusBadge\s+tone=\{statusTones\[row\.original\.status\] \?\? 'neutral'\}\s+label=\{msg\(`orders\.options\.status\.\$\{row\.original\.status\}`\)\}\s+\/>/)
    expect(config).toContain('tones: statusTones,')
    expect(config).not.toContain('variants:')
    const page = readFileSync(join(root, 'apps/web/src/app/admin/orders/page.tsx'), 'utf-8')
    expect(page).toContain("dot: toneDot('in-progress')")
    expect(page).toContain('STATUS_TONE_DOT[statusTones[id] ?? ')
    expect(page).not.toContain('bg-blue-500')
    // no status buttons, no tone map: the column stays as it was
    const plots = readFileSync(join(root, 'apps/web/src/app/admin/plots/config.tsx'), 'utf-8')
    expect(plots).not.toMatch(/statusTones|StatusBadge/)
  })

  it('a boolean status: buttons true/false with the labels as options messages, a badge column, counts by value', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/territories/page.tsx'), 'utf-8')
    expect(page).toMatch(/value: 'true',\s+label: msg\('territories\.options\.active\.true'\),\s+values: \['true'\],\s+dot: toneDot\('true'\),/)
    expect(page).toMatch(/value: 'false',\s+label: msg\('territories\.options\.active\.false'\),\s+values: \['false'\],\s+dot: toneDot\('false'\),/)
    expect(page).toContain("defaultValue: 'true'")
    expect(page).toContain('queryFn: () => territoriesApi.activeCounts()')
    const config = readFileSync(join(root, 'apps/web/src/app/admin/territories/config.tsx'), 'utf-8')
    expect(config).toMatch(/export const statusTones: Record<string, StatusTone> = \{\s+true: 'success',\s+false: 'neutral',\s+\}/)
    expect(config).toMatch(/tone=\{statusTones\[String\(row\.original\.active\)\] \?\? 'neutral'\}/)
    expect(config).toContain('getLabel: (item) => msg(`territories.options.active.${item.active}`),')
    for (const locale of ['pt-BR', 'en', 'es']) {
      const messages = JSON.parse(readFileSync(join(root, `apps/web/messages/${locale}.json`), 'utf-8'))
      expect(messages.territories.options, locale).toEqual({ active: { true: 'Ativo', false: 'Inativo' } })
    }
  })

  it('a ref select searches the parent list as the user types and keeps the saved parent past the first page', () => {
    const config = readFileSync(join(root, 'apps/web/src/app/admin/communities/config.tsx'), 'utf-8')
    expect(config).toMatch(/export const territoriesOptions = async \(\s*search\?: string,\s*id\?: string\s*\)/)
    expect(config).toMatch(/territoriesApi\.list\(\{\s*page: 1,\s*pageSize: 100,\s*search: typeof search/)
    // the saved parent, outside the page (beyond 100 or not matching), still shows its label
    expect(config).toMatch(/if \(id && !rows\.some\(\(row\) => row\.id === id\)\) \{\s*const saved = await territoriesApi\s*\.getById\(id\)\s*\.catch\(\(\) => undefined\)\s*if \(saved\) rows\.unshift\(saved\)/)
    expect(config).not.toContain('first 100 parents')
    // passed straight as a react-query queryFn, it receives the query context: only text is a search
    expect(config).toContain("search: typeof search === 'string' ? search : undefined,")
    // react-query passes its context to a queryFn: the toolbar select calls the loader without it
    const page = readFileSync(join(root, 'apps/web/src/app/admin/communities/page.tsx'), 'utf-8')
    expect(page).toContain('queryFn: () => territoriesOptions(),')
    // the Filters panel searches on the server too
    const orders = readFileSync(join(root, 'apps/web/src/app/admin/orders/page.tsx'), 'utf-8')
    expect(orders).toContain('load: (search) => communitiesOptions(search),')
    expect(orders).not.toContain('matching(')
  })

  it('a readOnly module has a header without actions and keeps the toolbar free of New', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/access-entries/page.tsx'), 'utf-8')
    expect(page).toContain('<AdminHeader title={msg(\'access-entries.title\')} />')
    expect(page).not.toMatch(/Button|useSession|showAdd|setParams/)
    const config = readFileSync(join(root, 'apps/web/src/app/admin/access-entries/config.tsx'), 'utf-8')
    expect(config).not.toMatch(/validationSchema|formSections|mutationFn|zod|edit: \{ urlParam|create: \{/)
    // only the view dialog, read through getById
    expect(config).toContain('mutations: { getForView: accessEntriesApi.getById }')
    expect(config).toContain("view: {\n      urlParam: 'view',")
    // its display is optional: an empty header title would read "Loading…"
    expect(config).toMatch(/title: \(item\) =>\s+item\.notes === null \? msg\('access-entries\.one'\) : String\(item\.notes\)/)
  })

  it('every list gets a view dialog: a row click opens the record read-only, edit from its footer', () => {
    for (const name of ['access-entries', 'communities', 'community-visits', 'orders', 'plots', 'territories']) {
      const config = readFileSync(join(root, `apps/web/src/app/admin/${name}/config.tsx`), 'utf-8')
      expect(config, name).toContain("urlParam: 'view'")
      expect(config, name).toContain('renderContent: (row) => <RecordView row={row} />')
      expect(config, name).toMatch(/getForView: \w+Api\.getById/)
      // keyboard users reach it from the row's "..." menu
      expect(config, name).toContain("view: { icon: getIcon('Eye'), tooltip: msg('telamonjs.common.view') }")
    }
    // a detail hub keeps its action next to the quick look
    const communities = readFileSync(join(root, 'apps/web/src/app/admin/communities/config.tsx'), 'utf-8')
    expect(communities).toContain("id: 'open'")
  })

  it('the view, edit and create dialogs get a rich header from the definition', () => {
    const config = readFileSync(join(root, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    // icon of the menu, color of the definition, the record's name, a second field, the status badge with the list's tones
    expect(config).toContain('export const header: DialogHeaderConfig<Order> = {')
    expect(config).toContain("icon: 'Grid',")
    expect(config).toContain("iconColor: 'emerald',")
    expect(config).toContain('title: (item) => String(item.reference),')
    expect(config).toContain('subtitle: (item) => item.community.name,')
    expect(config).toContain("field: 'status',")
    // the module's tone map ('in-progress' values are info), the list's colors
    expect(config).toContain('tones: statusTones,')
    expect(config).toContain('getLabel: (item) => msg(`orders.options.status.${item.status}`),')
    // view.stats: the money total as a stat card
    expect(config).toContain("label: msg('orders.fields.total'),")
    expect(config).toContain("icon: 'DollarSign',")
    expect(config).toMatch(/edit: \{\s+urlParam: 'edit',\s+title: \(item\) => String\(item\.reference\),\s+headerConfig: header,\s+useTabs: true,\s+\}/)
    // create: the module's label.new and its description
    expect(config).toMatch(/headerConfig: \{\s+\.\.\.header,\s+title: msg\('orders\.new'\),\s+subtitle: msg\('orders\.description'\),\s+\}/)
    // without a description the create header has no subtitle (a generic "New" breaks gendered languages)
    const plots = readFileSync(join(root, 'apps/web/src/app/admin/plots/config.tsx'), 'utf-8')
    expect(plots).toContain('subtitle: undefined')
    // a sub-resource without a menu takes its parent's icon and color
    const visits = readFileSync(join(root, 'apps/web/src/app/admin/community-visits/config.tsx'), 'utf-8')
    expect(visits).toContain("icon: 'Home',")
    expect(visits).toContain("iconColor: 'teal',")
  })

  it('row actions: one inline action at most; a module with a detail page keeps its arrow, the rest goes to the "..." menu', () => {
    const communities = readFileSync(join(root, 'apps/web/src/app/admin/communities/config.tsx'), 'utf-8')
    expect(communities).toContain("tooltip: msg('telamonjs.common.openRecord'),")
    expect(communities).toContain('display: { maxInline: 1 },')
    // no detail page: view, edit and delete all in the menu (a row click still opens the view)
    for (const name of ['orders', 'access-entries']) {
      const config = readFileSync(join(root, `apps/web/src/app/admin/${name}/config.tsx`), 'utf-8')
      expect(config, name).toContain("display: { mode: 'dropdown' },")
      expect(config, name).not.toContain("id: 'open'")
    }
  })

  it('the view dialog of a module with a detail page offers "Open record" in its header', () => {
    const communities = readFileSync(join(root, 'apps/web/src/app/admin/communities/config.tsx'), 'utf-8')
    expect(communities).toContain('<Link href={`/admin/communities/${item.id}`}>')
    expect(communities).toContain('<Msg k="telamonjs.common.openRecord" />')
    const orders = readFileSync(join(root, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    expect(orders).not.toContain('openRecord')
    expect(orders).not.toContain('next/link')
  })

  it('the view body hides empty fields and what the header shows, labels above values', () => {
    const config = readFileSync(join(root, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    const view = config.slice(config.indexOf('function RecordView'), config.indexOf('// 5. CRUD CONFIG'))
    expect(view).toContain('layout="vertical"')
    expect(view).toContain('hideEmpty')
    // display (reference), subtitle (community), status and the stat (total) are in the header
    for (const name of ['reference', 'community', 'status', 'total']) expect(view, name).not.toContain(`name: '${name}'`)
    // the rest stays: a module whose header does not show every field
    const communities = readFileSync(join(root, 'apps/web/src/app/admin/communities/config.tsx'), 'utf-8')
    const body = communities.slice(communities.indexOf('function RecordView'), communities.indexOf('// 5. CRUD CONFIG'))
    expect(body).toContain("name: 'origin',")
    expect(body).not.toContain("name: 'name',")
  })

  it('the data tab follows the same rule: the detail header shows the same header', () => {
    const tab = readFileSync(join(root, 'apps/web/src/app/admin/communities/_components/DataTab.tsx'), 'utf-8')
    expect(tab).toContain('layout="vertical"')
    expect(tab).toContain('hideEmpty')
    expect(tab).not.toContain("name: 'name'")
    expect(tab).toContain("name: 'kind'")
  })

  it('the detail page header: one line (DetailHeader) from the view header, Edit for writers that opens the edit dialog there', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/communities/[id]/page.tsx'), 'utf-8')
    expect(page).toContain("import { communitiesConfig, header, openRecord } from '../config'")
    expect(page).toMatch(/<DetailHeader\s/)
    // a record that failed to load says so instead of "Loading..."
    expect(page).toContain('error={error}')
    expect(page).not.toContain('DialogHeaderContent')
    expect(page).toContain("can(user, 'communities.write')")
    // the record and the list are refetched after saving
    expect(page).toContain("queryClient.invalidateQueries({ queryKey: ['communities'] })")
  })

  it('the detail header actions: the extras of the final view header (not its own "Open record"), Edit, maximize', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/communities/[id]/page.tsx'), 'utf-8')
    // the view's "Open record" leads to this page: left out; any other actions of config.custom.tsx stay
    expect(page).toMatch(/actions:\s+viewHeader\.actions === openRecord \? undefined : viewHeader\.actions,/)
    expect(page).toMatch(/actions=\{\s*canEdit && data \?/)
    expect(page).toContain('maximizable')
    const config = readFileSync(join(root, 'apps/web/src/app/admin/communities/config.tsx'), 'utf-8')
    expect(config).toContain('export const openRecord = (item: Community | null) =>')
    expect(config).toMatch(/headerConfig: \{ \.\.\.header, actions: openRecord \}/)
  })

  it('the detail header: Edit shows only its icon below sm, labelled', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/communities/[id]/page.tsx'), 'utf-8')
    const button = page.slice(page.indexOf('<Button'), page.indexOf('</Button>'))
    expect(button).toContain("aria-label={t('common.edit')}")
    expect(button).toContain("title={t('common.edit')}")
    expect(button).toContain('<span className="hidden sm:inline">{t(\'common.edit\')}</span>')
  })

  it('the detail page follows config.custom.tsx: the view header, getForView and the edit dialog of the final config', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/communities/[id]/page.tsx'), 'utf-8')
    // the header the view dialog shows (a custom subtitle or stats), the base header without one
    expect(page).toContain('const viewHeader = communitiesConfig.dialogs?.view?.headerConfig ?? header')
    // the record the view dialog fetches (computed fields for the stats), getById without getForView
    expect(page).toContain('(communitiesConfig.mutations.getForView ?? communitiesApi.getById)(id)')
    expect(page).not.toMatch(/queryFn: \(\) => communitiesApi\.getById\(id\)/)
    // the list's edit dialog: sections, useTabs (dialogs.edit, else form), header, size, getForEdit, update
    expect(page).toMatch(/<CrudEditDialog\s+config=\{communitiesConfig\}/)
    expect(page).not.toMatch(/<EditDialog\b/)
    // the data tab reads the same record (one query key, one fetch)
    const tab = readFileSync(join(root, 'apps/web/src/app/admin/communities/_components/DataTab.tsx'), 'utf-8')
    expect(tab).toContain('(communitiesConfig.mutations.getForView ?? communitiesApi.getById)(id)')
  })

  it('the detail header: Edit is the primary action, with the Pencil icon', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/communities/[id]/page.tsx'), 'utf-8')
    const button = page.slice(page.indexOf('<Button'), page.indexOf('</Button>'))
    expect(button).not.toContain('variant=')
    expect(button).toContain('<Pencil')
    expect(page).toContain("const Pencil = getIcon('Pencil')")
  })

  it('the data tab has the padding of the other tab contents', () => {
    const tab = readFileSync(join(root, 'apps/web/src/app/admin/communities/_components/DataTab.tsx'), 'utf-8')
    expect(tab).toContain('<div className="p-4 lg:p-6">')
  })

  it('tabs.ts: every generated tab carries an icon (Data: FileText, a sub-resource: its module icon); DetailTab declares icon and color', () => {
    const tabs = readFileSync(join(root, 'apps/web/src/app/admin/communities/[id]/tabs.ts'), 'utf-8')
    expect(tabs).toContain("{ id: 'data', label: msg('communities.tabs.data'), order: 10, icon: 'FileText', component: DataTab },")
    // no menu of its own: the dialog headers' fallback, the parent's icon
    expect(tabs).toContain(
      "{ id: 'community-visits', label: msg('community-visits.tab'), order: 30, icon: 'Home', permission: 'communities.read', component: CommunityVisitsTab },"
    )
    expect(tabs).toMatch(/^\s+icon\?: string$/m)
    expect(tabs).toMatch(/^\s+color\?: PortalItem\['color'\]$/m)
  })

  it("detail.layout 'tabs' (the default): horizontal tabs, each with its icon", () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/plots/[id]/page.tsx'), 'utf-8')
    expect(page).toMatch(/<AdminTabs\s/)
    expect(page).not.toContain('AdminPortal')
    expect(page).toMatch(/\(\{\s*value,\s*label,\s*icon,\s*permission,\s*content: <Tab id=\{id\} \/>,?\s*\}\)/)
    expect(page).toMatch(/useTabUrlSync\(\{\s*tabs: sorted\.map\(\(t\) => t\.id\),?\s*\}\)/)
  })

  // AdminTabs/AdminPortal hide a denied tab and replace a ?tab= that names it (ui: tab-permission-url.test.tsx);
  // a page that filters first hides the denied ones from them, and the address keeps the old tab
  it.each(['plots', 'communities', 'territories'])('%s: the hub hands every tab and its permission to the ui, and filters none', name => {
    const page = readFileSync(join(root, `apps/web/src/app/admin/${name}/[id]/page.tsx`), 'utf-8')
    expect(page).not.toContain('.filter(')
    expect(page).not.toContain('t.permission')
    // sorted into a copy: tabs.ts exports the list
    expect(page).toContain('const sorted = [')
  })

  it("detail.layout 'rail': the sections on a rail with icons (AdminPortal), the one-line header above it", () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/communities/[id]/page.tsx'), 'utf-8')
    expect(page).not.toContain('AdminTabs')
    expect(page.indexOf('<DetailHeader')).toBeLessThan(page.indexOf('<AdminPortal'))
    const portal = page.slice(page.indexOf('<AdminPortal'), page.indexOf('/>', page.indexOf('mobileFill')))
    // detail.defaultTab: no ?tab opens the data section, the "All sections" launcher is ?tab=all (null); a list scrolls inside its panel on mobile
    expect(page).toMatch(/useTabUrlSync\(\{\s*tabs: sorted\.map\(\(t\) => t\.id\),\s*allowNone: true,\s*defaultTab: 'data',?\s*\}\)/)
    expect(portal).toContain('keepAlive={false}')
    expect(portal).toContain('mobileFill')
    // the tab components pad themselves (DataTab) or are lists: full-bleed panels
    expect(portal).toMatch(/\(\{\s*value,\s*label,\s*icon,\s*color,\s*permission,\s*padded: false,\s*content: <Tab id=\{id\} \/>,?\s*\}\)/)
  })

  it('the view header\'s "Open record" carries the arrow of the row action', () => {
    const communities = readFileSync(join(root, 'apps/web/src/app/admin/communities/config.tsx'), 'utf-8')
    const open = communities.slice(communities.indexOf('<Link href'), communities.indexOf('</Link>'))
    expect(open).toContain('<ArrowRight')
    expect(communities).toContain("const ArrowRight = getIcon('ArrowRight')")
  })

  it('messages: the counter has an =0 branch in the plural form; label.new becomes <module>.new in every locale', () => {
    for (const locale of ['pt-BR', 'en', 'es']) {
      const messages = JSON.parse(readFileSync(join(root, `apps/web/messages/${locale}.json`), 'utf-8'))
      expect(messages.orders.counter, locale).toBe('{count, plural, =0 {# pedidos} one {# pedido} other {# pedidos}}')
      expect(messages.orders.new, locale).toBe('Novo pedido')
      expect(messages.plots.new, locale).toBeUndefined()
    }
    const plots = readFileSync(join(root, 'apps/web/src/app/admin/plots/config.tsx'), 'utf-8')
    expect(plots).toMatch(/create: \{\s+urlParam: 'create',\s+title: msg\('plots\.one'\),/)
    const orders = readFileSync(join(root, 'apps/web/src/app/admin/orders/config.tsx'), 'utf-8')
    expect(orders).toMatch(/create: \{\s+urlParam: 'create',\s+title: msg\('orders\.new'\),/)
  })

  it('label.new names the create button, in the page header and in the list itself (a tab); without it, the default text', () => {
    const read = (path: string) => readFileSync(join(root, 'apps/web/src/app/admin', path), 'utf-8')
    expect(read('orders/config.tsx')).toContain("createLabel: msg('orders.new'),")
    // from the final config, so config.custom.tsx changes both
    expect(read('orders/page.tsx')).toContain('label={text(ordersConfig.list.createLabel)}')
    expect(read('plots/config.tsx')).not.toContain('createLabel')
    expect(read('plots/page.tsx')).toMatch(/<TabToolbar\.AddButton\s+onClick/)
    expect(read('plots/page.tsx')).not.toContain('useText')
  })

  it('matches the golden files', () => {
    for (const [rel, content] of Object.entries(tree(join(root, 'apps/web')))) {
      expect(content).toMatchSnapshot(rel)
    }
  })

  it('is idempotent: planning again into the written app changes nothing', async () => {
    const again = await plan(root)
    expect(again.files.size).toBe(0)
    expect(again.refused).toEqual([])
  })

  it('keeps a menu entry the app reformatted (Prettier spreads it over several lines)', async () => {
    const menu = join(root, 'apps/web/src/config/menu.ts')
    writeFileSync(menu, await format(menu, readFileSync(menu, 'utf-8')))
    expect([...(await plan(root)).files.keys()]).not.toContain(menu)
  })

  it('follows a changed label in the source locale and in its untranslated copies, keeping translations and keys', async () => {
    const read = (l: string) => JSON.parse(readFileSync(join(root, `apps/web/messages/${l}.json`), 'utf-8'))
    // en was translated by hand; es still holds the copy of the source text
    const en = read('en')
    en.plots.fields.households = 'Households'
    writeFileSync(join(root, 'apps/web/messages/en.json'), `${JSON.stringify(en, null, 2)}\n`)
    const def = join(root, 'telamonjs/modules/plots.ts')
    writeFileSync(def, readFileSync(def, 'utf-8').replace("label: 'Famílias'", "label: 'Núcleos familiares'"))
    const p = await plan(root)
    p.apply()
    expect(read('pt-BR').plots.fields.households).toBe('Núcleos familiares')
    expect(read('en').plots.fields.households).toBe('Households')
    // a stale copy would no longer be flagged as untranslated
    expect(read('es').plots.fields.households).toBe('Núcleos familiares')
    expect(Object.keys(read('pt-BR'))).toEqual(['nav', 'access-entries', 'communities', 'community-visits', 'orders', 'plots', 'territories'])
    expect(p.refused).toEqual([])
  })

  it('compiles against @telamonjs/ui (tsc --noEmit)', () => {
    typeCheckWeb(join(root, 'apps/web'))
  })

  it('passes telamonjs lint: no findings beyond the untranslated copies in en/es', () => {
    const report = lintProject(join(root, 'apps/web/src/app/admin'))
    expect(report.files).toBe(25)
    expect(report.findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
    // Every new key of en/es is a copy of the source text until someone translates it.
    expect(report.findings.every(f => /messages\/(en|es)\.json$/.test(f.file))).toBe(true)
  })
})

describe('planWeb — a tabs.ts created before tab icons', () => {
  // the owned file as an older generator wrote it: no icon nor color in DetailTab, one sub-resource still to come
  const OLD_TABS = `import type { ComponentType } from 'react'
import { msg, type I18nText } from '@telamonjs/ui/i18n'
import { CommunityVisitsTab } from '@/app/admin/community-visits/_components/CommunityVisitsTab'
import { DataTab } from '@/app/admin/communities/_components/DataTab'

export interface DetailTab {
  id: string
  label: I18nText
  order: number
  permission?: string
  component: ComponentType<{ id: string }>
}

// prettier-ignore
export const tabs: DetailTab[] = [
  { id: 'community-visits', label: msg('community-visits.tab'), order: 30, permission: 'communities.read', component: CommunityVisitsTab },
  { id: 'data', label: msg('communities.tabs.data'), order: 10, component: DataTab },
]
`
  let root: string
  let path: string

  beforeAll(async () => {
    root = copyFixture()
    path = join(root, 'apps/web/src/app/admin/communities/[id]/tabs.ts')
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, OLD_TABS)
    const generated = await plan(root)
    expect(generated.warnings).toEqual([])
    generated.apply()
  })

  it('inserts the new tab line without an icon: the file keeps type-checking with no migration', () => {
    const tabs = readFileSync(path, 'utf-8')
    expect(tabs).toContain(
      "{ id: 'access-entries', label: msg('access-entries.tab'), order: 40, permission: 'communities.read', component: AccessEntriesTab },"
    )
    expect(tabs).not.toContain('icon')
  })

  it('the regenerated hub compiles against it (tsc --noEmit)', () => {
    typeCheckWeb(join(root, 'apps/web'))
  })
})

describe('planWeb — a generated tab the app registered with its own component', () => {
  it.each([
    ['one line', "  { id: 'access-entries', label: 'Access', order: 40, permission: 'communities.read', component: AccessPanel },"],
    ['several lines', "  {\n    id: 'access-entries',\n    label: 'Access',\n    order: 40,\n    permission: 'communities.read',\n    component: AccessPanel,\n  },"],
  ])('%s: neither the import nor a second entry comes back, and --check is clean', async (_, entry) => {
    const root = copyFixture()
    ;(await plan(root)).apply()
    const path = join(root, 'apps/web/src/app/admin/communities/[id]/tabs.ts')
    const own = readFileSync(path, 'utf-8')
      .replace(/^import \{ AccessEntriesTab \}.*$/m, "import { AccessPanel } from '@/components/AccessPanel'")
      .replace(/^ {2}\{ id: 'access-entries'.*$/m, entry)
    expect(own).toContain(entry)
    writeFileSync(path, own)
    const again = await plan(root)
    expect(again.warnings).toEqual([])
    expect(again.read(path)).toBe(own)
    expect(again.files.size).toBe(0)
  })
})

describe('planWeb — per-namespace messages and a per-module menu folder', () => {
  let root: string

  beforeAll(async () => {
    root = copyFixture()
    const messages = join(root, 'apps/web/messages')
    for (const locale of ['pt-BR', 'en', 'es']) {
      const data = JSON.parse(readFileSync(join(messages, `${locale}.json`), 'utf-8')) as Record<string, unknown>
      rmSync(join(messages, `${locale}.json`))
      mkdirSync(join(messages, locale))
      writeFileSync(join(messages, locale, 'nav.json'), `${JSON.stringify(data.nav, null, 2)}\n`)
    }
    const config = join(root, 'apps/web/src/config')
    mkdirSync(join(config, 'menu'))
    writeFileSync(join(config, 'menu/home.ts'), "export const home = [{ id: 'home', type: 'single' as const, title: 'Home', href: '/admin' }]\n")
    renameSync(join(config, 'menu.ts'), join(config, 'menu.old.ts'))
    writeFileSync(
      join(config, 'menu.ts'),
      `import { home } from './menu/home'

const ITEMS = [
  ...home,
]

export const menuConfig = ITEMS
`
    )
    const p = await plan(root)
    expect(p.warnings).toEqual([])
    p.apply()
  })

  it('writes one messages file per namespace and a menu file per standalone module', () => {
    const web = join(root, 'apps/web')
    expect(Object.keys(tree(join(web, 'messages/pt-BR')))).toEqual([
      'access-entries.json',
      'communities.json',
      'community-visits.json',
      'nav.json',
      'orders.json',
      'plots.json',
      'territories.json',
    ])
    expect(readFileSync(join(web, 'messages/pt-BR/plots.json'), 'utf-8')).toMatchSnapshot('pt-BR/plots.json')
    expect(readFileSync(join(web, 'src/config/menu.ts'), 'utf-8')).toMatchSnapshot('menu.ts')
    expect(readFileSync(join(web, 'src/config/menu/territories.ts'), 'utf-8')).toMatchSnapshot('menu/territories.ts')
    expect(Object.keys(tree(join(web, 'src/config/menu')))).toEqual(['access-entries.ts', 'communities.ts', 'home.ts', 'orders.ts', 'plots.ts', 'territories.ts'])
  })

  it('is idempotent', async () => {
    expect((await plan(root)).files.size).toBe(0)
  })
})

describe('planWeb — self refs, a join module with two parents, a ref display', () => {
  let root: string
  let generated: GenerationPlan
  let created: string[]
  const web = (rel: string) => readFileSync(join(root, 'apps/web/src', rel), 'utf-8')

  beforeAll(async () => {
    root = copyFixture()
    cpSync(join(here, '../__fixtures__/options'), join(root, 'telamonjs/modules'), { recursive: true })
    generated = await plan(root)
    created = generated.split().created
    generated.apply()
  })

  it('a join module gets a factory, a tab component and a tab line per parent', () => {
    expect(created).toEqual(
      expect.arrayContaining([
        'apps/web/src/app/admin/project-tasks/_components/ProjectTasksForProjectTab.tsx',
        'apps/web/src/app/admin/project-tasks/_components/ProjectTasksForTaskTab.tsx',
      ])
    )
    // standalone: false on one parent: no list page of its own
    expect(created).not.toContain('apps/web/src/app/admin/project-tasks/page.tsx')
    expect(generated.warnings).toEqual([])
    const config = web('app/admin/project-tasks/config.tsx')
    expect(config).toMatch(/export const projectTasksConfigForProject = \(\s*projectId: string,\s*name\?: I18nText\s*\)/)
    expect(config).toMatch(/export const projectTasksConfigForTask = \(\s*taskId: string,\s*name\?: I18nText\s*\)/)
    expect(web('app/admin/projects/[id]/tabs.ts')).toContain(
      "{ id: 'project-tasks', label: msg('project-tasks.tabFor.project'), order: 20, icon: 'FileText', permission: 'project-tasks.read', component: ProjectTasksForProjectTab },"
    )
    expect(web('app/admin/tasks/[id]/tabs.ts')).toContain(
      "{ id: 'project-tasks', label: msg('project-tasks.tabFor.task'), order: 20, icon: 'FileText', permission: 'project-tasks.read', component: ProjectTasksForTaskTab },"
    )
    const messages = JSON.parse(readFileSync(join(root, 'apps/web/messages/pt-BR.json'), 'utf-8'))
    expect(messages['project-tasks'].tabFor).toEqual({ project: 'Tasks', task: 'Projects' })
  })

  it('a ref display: dialog titles show the parent, and selects of a ref to the module read through it', () => {
    expect(web('app/admin/project-tasks/config.tsx')).toContain('title: (item) => String(item.task.title)')
    const reviews = web('app/admin/task-reviews/config.tsx')
    expect(reviews).toContain('label: String(row.task.title)')
    expect(reviews).toContain('accessorFn: (row) => row.projectTask.task.title,')
  })

  it('list.reorder with a toolbar select: dragging waits for a project in the URL; the tab of a project drags at once', () => {
    const page = web('app/admin/milestones/page.tsx').replace(/\s+/g, ' ')
    expect(page).toContain("const projectId = getParam('projectId')")
    expect(page).toContain(
      "reorder: milestonesConfig.list.reorder && { ...milestonesConfig.list.reorder, disabled: !projectId || projectId === 'all' ? msg('telamonjs.data.reorderOffWithin', { label: text(msg('milestones.fields.project')) ?? '', }) : undefined, },"
    )
    expect(page).toContain('[projects.data, projectId, text]')
    // the tab spreads the config: reorder as it is, never disabled (the rows are one project's)
    const config = web('app/admin/milestones/config.tsx')
    expect(config).toContain("within: 'projectId',")
    expect(config).not.toContain('disabled')
    // no default sort: the server lists by position, and a column sort would turn dragging off
    expect(config).not.toContain('defaultSortBy')
    expect(web('app/admin/milestones/_components/MilestonesTab.tsx')).toMatch(/milestonesConfigFor\(\s*id,/)
  })

  it('a self ref: its options come from the module itself, imported once', () => {
    const config = web('app/admin/categories/config.tsx')
    expect(config.match(/from '@\/lib\/api\/categories-client'/g)).toHaveLength(1)
    expect(config).toMatch(/export const categoriesOptions = async \(\s*search\?: string,\s*id\?: string\s*\)/)
  })

  it('compiles against @telamonjs/ui (tsc --noEmit)', () => {
    typeCheckWeb(join(root, 'apps/web'))
  })

  it('passes telamonjs lint', () => {
    const report = lintProject(join(root, 'apps/web/src/app/admin'))
    expect(report.findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })
})

describe('planWeb — no menu entry', () => {
  /** The fixture app with its menu written by hand elsewhere: no config/menu.ts. */
  function railApp(): string {
    const root = copyFixture()
    rmSync(join(root, 'apps/web/src/config/menu.ts'))
    return root
  }
  const written = (p: GenerationPlan) => p.split().created.filter(path => path.includes('config/menu'))

  it('without an opt-out, an app with no config/menu.ts is warned for every module', async () => {
    const { warnings } = await plan(railApp())
    expect(warnings.some(w => w.includes('config/menu.ts'))).toBe(true)
  })

  it('menu: false in telamonjs.config.ts: nothing written, nothing warned; the modules keep their icon', async () => {
    const root = railApp()
    writeFileSync(join(root, 'telamonjs.config.ts'), "import { defineConfig } from '@telamonjs/cli/module'\nexport default defineConfig({ menu: false })\n")
    const p = await plan(root)
    expect(p.warnings).toEqual([])
    expect(written(p)).toEqual([])
    expect(p.read(join(root, 'apps/web/src/app/admin/communities/page.tsx'))).toContain('icon="Home"')
  })

  it('menu.entry: false: that module only', async () => {
    const root = copyFixture()
    const def = join(root, 'telamonjs/modules/communities.ts')
    writeFileSync(def, readFileSync(def, 'utf-8').replace('menu: { ', 'menu: { entry: false, '))
    const p = await plan(root)
    const menu = p.read(join(root, 'apps/web/src/config/menu.ts'))
    expect(menu).not.toContain("href: '/admin/communities'")
    expect(menu).toContain("href: '/admin/orders'")
    expect(p.read(join(root, 'apps/web/src/app/admin/communities/page.tsx'))).toContain('icon="Home"')
  })
})

describe('planWeb — list.rowHref', () => {
  it('the row is a link to the detail page: no arrow repeats it, the view dialog stays in the "..." menu; it type-checks', async () => {
    const root = copyFixture()
    const def = join(root, 'telamonjs/modules/communities.ts')
    writeFileSync(def, readFileSync(def, 'utf-8').replace('list: { ', 'list: { rowHref: true, '))
    ;(await plan(root)).apply()
    const config = readFileSync(join(root, 'apps/web/src/app/admin/communities/config.tsx'), 'utf-8')
    const list = config.slice(config.indexOf('  list: {'), config.indexOf('  form: {'))
    expect(list).toContain('rowHref: (row) => `/admin/communities/${row.id}`,')
    expect(config).toContain("display: { mode: 'dropdown' },")
    expect(config).not.toContain("id: 'open'")
    expect(config).toContain('view: { icon:')
    expect(config).not.toContain('row click opens the view')
    typeCheckWeb(join(root, 'apps/web'))
  })
})

describe('planWeb — list.extraFilters', () => {
  let root: string
  const page = (name: string) => readFileSync(join(root, `apps/web/src/app/admin/${name}/page.tsx`), 'utf-8').replace(/\s+/g, ' ')
  /** One module per shape of list: status buttons, toolbar selects, no field filter at all. */
  const definition = (name: string, model: string, list: string) => `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: '${name}',
  model: '${model}',
  label: { one: 'Cotação', other: 'Cotações' },
  fields: {
    title: { type: 'text', label: 'Título' },
    status: { type: 'enum', label: 'Status', values: { open: 'Aberta', closed: 'Fechada' } },
  },
  list: {
    ${list}
    extraFilters: {
      expiring: { label: 'A vencer', type: 'boolean' },
      answeredDays: { label: 'Respondida há', options: { '7': '7 dias', '30': '30 dias' } },
    },
  },
})
`

  beforeAll(async () => {
    root = copyFixture()
    const put = (name: string, model: string, list: string) => writeFileSync(join(root, `telamonjs/modules/${name}.ts`), definition(name, model, list))
    put('quotes', 'Quote', "filters: ['status'], status: { field: 'status' },")
    put('bids', 'Bid', "filters: ['status'],")
    put('offers', 'Offer', '')
    const generated = await plan(root)
    expect(generated.warnings).toEqual([])
    generated.apply()
  })

  it.each(['quotes', 'bids', 'offers'])('%s: each one is in the Filters panel, in the URL, with a chip, and reaches the query', name => {
    const source = page(name)
    expect(source).toContain(
      `{ kind: 'options', param: 'expiring', label: msg('${name}.filters.expiring'), options: [ { value: 'true', label: msg('telamonjs.common.yes') }, { value: 'false', label: msg('telamonjs.common.no') }, ], },`
    )
    expect(source).toContain(
      `{ kind: 'options', param: 'answeredDays', label: msg('${name}.filters.answeredDays'), options: [ { value: '7', label: msg('${name}.options.answeredDays.7') }, { value: '30', label: msg('${name}.options.answeredDays.30') }, ], },`
    )
    expect(source).toContain('useUrlFilters(FILTERS)')
    expect(source).toMatch(/filtersPanel=\{filtersPanel\}\s*activeFilters=\{activeFilters\}\s*onClearFilters=\{onClearFilters\}/)
    expect(source).toMatch(/filters: \{ \.\.\.params\.filters, \.\.\.values \}/)
  })

  it('a field filter stays where it was: a status button group, or a toolbar select', () => {
    expect(page('quotes')).toContain('counts = useQuery({ queryKey: [\'quotes\', \'status-counts\', values]')
    expect(page('bids')).toContain("const URL_FILTERS = { status: 'string' } as const")
    expect(page('bids')).toContain("displayMode: 'select'")
    expect(page('offers')).not.toContain('URL_FILTERS')
  })

  it('the labels and the option texts are messages', () => {
    const messages = JSON.parse(readFileSync(join(root, 'apps/web/messages/pt-BR.json'), 'utf-8'))
    expect(messages.quotes.filters).toEqual({ expiring: 'A vencer', answeredDays: 'Respondida há' })
    expect(messages.quotes.options.answeredDays).toEqual({ '7': '7 dias', '30': '30 dias' })
  })

  it('compiles against @telamonjs/ui (tsc --noEmit) and passes telamonjs lint', () => {
    typeCheckWeb(join(root, 'apps/web'))
    const report = lintProject(join(root, 'apps/web/src/app/admin'))
    expect(report.findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })
})

describe('planWeb — date filters', () => {
  let root: string
  const page = (name: string) => readFileSync(join(root, `apps/web/src/app/admin/${name}/page.tsx`), 'utf-8').replace(/\s+/g, ' ')
  const definition = (name: string, model: string, list: string) => `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: '${name}',
  model: '${model}',
  label: { one: '${model}', other: '${model}s' },
  fields: {
    number: { type: 'text', label: 'Number' },
    status: { type: 'enum', label: 'Status', values: { open: 'Open', paid: 'Paid' } },
    dueOn: { type: 'date', label: 'Due on' },
    paidAt: { type: 'datetime', label: 'Paid at', optional: true },
  },
  list: { ${list} },
})
`

  beforeAll(async () => {
    root = copyFixture()
    const put = (name: string, model: string, list: string) => writeFileSync(join(root, `telamonjs/modules/${name}.ts`), definition(name, model, list))
    put('invoices', 'Invoice', "filters: ['status', 'dueOn', 'paidAt', 'createdAt'], status: { field: 'status' }")
    put('receipts', 'Receipt', "filters: ['createdAt', 'status']")
    put('refunds', 'Refund', "filters: ['dueOn'], extraFilters: { late: { label: 'Late', type: 'boolean' } }")
    ;(await plan(root)).apply()
  })

  it('each one is a date range of the Filters panel: a day as it is, an instant in the user time zone, with presets', () => {
    const source = page('invoices')
    expect(source).toContain("const DATE_PRESETS = [ 'today', 'yesterday', 'last7Days', 'last30Days', 'thisMonth', 'lastMonth', ] as const")
    expect(source).toContain("{ kind: 'dateRange', param: 'dueOn', label: msg('invoices.fields.dueOn'), apiValue: 'date', presets: DATE_PRESETS, },")
    expect(source).toContain("{ kind: 'dateRange', param: 'paidAt', label: msg('invoices.fields.paidAt'), apiValue: 'instant', presets: DATE_PRESETS, },")
    expect(source).toContain("{ kind: 'dateRange', param: 'created', label: msg('telamonjs.detail.createdAt'), apiValue: 'instant', presets: DATE_PRESETS, },")
    // the counts follow them
    expect(source).toContain('invoicesApi.statusCounts(values)')
  })

  it('without list.status they are in the panel too, next to the toolbar selects', () => {
    const source = page('receipts')
    expect(source).toContain("const URL_FILTERS = { status: 'string' } as const")
    expect(source).toContain("displayMode: 'select'")
    expect(source).toMatch(/filtersPanel=\{filtersPanel\}\s*activeFilters=\{activeFilters\}/)
    expect(source).toContain('filters: { ...params.filters, ...values }')
    expect(page('refunds')).toMatch(/param: 'dueOn',.*param: 'late',/)
    expect(page('refunds')).not.toContain('URL_FILTERS')
  })

  it('compiles against @telamonjs/ui (tsc --noEmit) and passes telamonjs lint', () => {
    typeCheckWeb(join(root, 'apps/web'))
    expect(lintProject(join(root, 'apps/web/src/app/admin')).findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })
})

describe('planWeb — list.toolbarFilters', () => {
  let root: string
  const page = (name: string) => readFileSync(join(root, `apps/web/src/app/admin/${name}/page.tsx`), 'utf-8').replace(/\s+/g, ' ')
  /** The keys of the toolbar's filters and the params of the panel's, in order. */
  const toolbar = (name: string) => [...page(name).matchAll(/\bkey: '(\w+)'/g)].map(m => m[1])
  const panel = (name: string) => [...page(name).matchAll(/\bparam: '(\w+)'/g)].map(m => m[1])
  const definition = (name: string, model: string, list: string) => `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: '${name}',
  model: '${model}',
  label: { one: '${model}', other: '${model}s' },
  fields: {
    number: { type: 'text', label: 'Number' },
    status: { type: 'enum', label: 'Status', values: { open: 'Open', paid: 'Paid', void: 'Void' } },
    community: { type: 'ref', module: 'communities', label: 'Community' },
    channel: { type: 'enum', label: 'Channel', values: { web: 'Web', shop: 'Shop' } },
    urgent: { type: 'boolean', label: 'Urgent' },
    kind: { type: 'enum', label: 'Kind', values: { a: 'A', b: 'B' } },
    dueOn: { type: 'date', label: 'Due on' },
    position: { type: 'int', label: 'Position' },
  },
  list: { ${list} },
})
`

  beforeAll(async () => {
    root = copyFixture()
    const put = (name: string, model: string, list: string) => writeFileSync(join(root, `telamonjs/modules/${name}.ts`), definition(name, model, list))
    put('invoices', 'Invoice', "filters: ['status', 'community', 'channel', 'urgent', 'kind', 'dueOn'], status: { field: 'status' }, toolbarFilters: ['channel', 'urgent', 'community']")
    // no panel is left, only a chip of the status
    put('receipts', 'Receipt', "filters: ['status', 'channel'], status: { field: 'status', more: ['void'] }, toolbarFilters: ['channel']")
    // the rows of a community are dragged once the select in sight names it
    put('refunds', 'Refund', "filters: ['status', 'community'], status: { field: 'status' }, toolbarFilters: ['community'], reorder: { field: 'position', within: 'community' }")
    // without list.status the others go to the panel
    put('quotes', 'Quote', "filters: ['status', 'channel', 'urgent', 'community'], toolbarFilters: ['community']")
    put('bids', 'Bid', "filters: ['channel', 'urgent'], toolbarFilters: ['channel']")
    // a boolean without the option
    put('offers', 'Offer', "filters: ['urgent']")
    put('tenders', 'Tender', "filters: ['status', 'urgent'], status: { field: 'status' }")
    ;(await plan(root)).apply()
  })

  it('draws them as selects after the status buttons, in the order named; the others stay in the panel, none is in both', () => {
    expect(toolbar('invoices')).toEqual(['status', 'channel', 'urgent', 'communityId'])
    expect(panel('invoices')).toEqual(['kind', 'dueOn'])
    expect(page('invoices')).toContain("const URL_FILTERS = { status: 'string', channel: 'string', urgent: 'string', communityId: 'string', } as const")
    const source = page('invoices')
    expect(source).toMatch(/key: 'channel', label: msg\('invoices\.fields\.channel'\), displayMode: 'select', allValue: 'all', options: \[ \{ value: 'all', label: msg\('telamonjs\.common\.all'\) \}, \.\.\.INVOICE_CHANNEL\.map/)
    expect(source).toMatch(
      /key: 'urgent',[^[]*options: \[ \{ value: 'all', label: msg\('telamonjs\.common\.all'\) \}, \{ value: 'true', label: msg\('telamonjs\.common\.yes'\) \}, \{ value: 'false', label: msg\('telamonjs\.common\.no'\) \}, \]/
    )
  })

  it('a ref loads its options when it opens, with the one of the URL past the first page', () => {
    const source = page('invoices')
    expect(source).toMatch(/key: 'communityId',[^[]*options: \[\{ value: 'all', label: msg\('telamonjs\.common\.all'\) \}\], loadOptions: \(\) => communitiesOptions\(undefined, inSight\.communityId \?\? undefined\)/)
    expect(source).not.toContain("queryKey: ['communities', 'options']")
  })

  it('the counts of the status buttons follow the selects in sight too', () => {
    const source = page('invoices')
    expect(source).toContain("const inSight = { channel: getParam('channel'), urgent: getParam('urgent'), communityId: getParam('communityId'), }")
    expect(source).toContain("queryKey: ['invoices', 'status-counts', values, inSight], queryFn: () => invoicesApi.statusCounts({ ...values, ...inSight })")
    expect(page('receipts')).toContain("queryKey: ['receipts', 'status-counts', inSight], queryFn: () => receiptsApi.statusCounts(inSight)")
  })

  it('"Clear" empties them with the chips, as when they were in the panel', () => {
    expect(page('invoices')).toMatch(/onClearFilters\(\) setParams\( \{ channel: null, urgent: null, communityId: null \}, \{ replace: true \} \)/)
    expect(page('invoices')).toContain('onClearFilters={clearFilters}')
    expect(page('receipts')).toMatch(/const clearFilters = \(\) => setParams\(\{ channel: null \}, \{ replace: true \}\)/)
    expect(page('receipts')).toContain('onClearFilters={clearFilters}')
    // nothing there draws a chip: the list's own reset is enough
    expect(page('refunds')).not.toContain('clearFilters')
  })

  it('list.reorder: dragging waits for the parent of the select in sight', () => {
    expect(page('refunds')).toContain('disabled: !inSight.communityId ?')
  })

  it('without list.status only the ones named are in sight, the others go to the panel', () => {
    expect([toolbar('quotes'), panel('quotes')]).toEqual([['communityId'], ['status', 'channel', 'urgent']])
    expect([toolbar('bids'), panel('bids')]).toEqual([['channel'], ['urgent']])
    expect(page('bids')).not.toContain('inSight')
  })

  it('without the option a boolean is where the other filters are: a select, or in the panel next to status buttons', () => {
    expect([toolbar('offers'), panel('offers')]).toEqual([['urgent'], []])
    expect([toolbar('tenders'), panel('tenders')]).toEqual([['status'], ['urgent']])
    expect(page('tenders')).toMatch(/param: 'urgent', label: msg\('tenders\.fields\.urgent'\), options: \[ \{ value: 'true', label: msg\('telamonjs\.common\.yes'\) \}, \{ value: 'false'/)
  })

  it('compiles against @telamonjs/ui (tsc --noEmit) and passes telamonjs lint', () => {
    typeCheckWeb(join(root, 'apps/web'))
    expect(lintProject(join(root, 'apps/web/src/app/admin')).findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })
})

describe('planWeb — list.status.allLabel', () => {
  let root: string
  const page = (name: string) => readFileSync(join(root, `apps/web/src/app/admin/${name}/page.tsx`), 'utf-8').replace(/\s+/g, ' ')
  const messages = (name: string) => JSON.parse(readFileSync(join(root, 'apps/web/messages/pt-BR.json'), 'utf-8'))[name]
  const definition = (name: string, model: string, groups = '') => `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: '${name}',
  model: '${model}',
  label: { one: '${model}', other: '${model}s' },
  fields: {
    number: { type: 'text', label: 'Number' },
    status: { type: 'enum', label: 'Status', values: { open: 'Open', paid: 'Paid' } },
    kind: { type: 'enum', label: 'Kind', values: { a: 'A', b: 'B' } },
  },
  list: {
    filters: ['status', 'kind'],
    status: { field: 'status', allLabel: 'Every invoice'${groups} },
  },
})
`

  beforeAll(async () => {
    root = copyFixture()
    writeFileSync(join(root, 'telamonjs/modules/invoices.ts'), definition('invoices', 'Invoice'))
    writeFileSync(join(root, 'telamonjs/modules/receipts.ts'), definition('receipts', 'Receipt', ", groups: { due: { label: 'Due', values: ['open'] } }"))
    ;(await plan(root)).apply()
  })

  it('names the button of every row, with groups or without; the default stays the library text', () => {
    for (const name of ['invoices', 'receipts']) {
      expect(page(name)).toContain(`{ value: 'all', label: msg('${name}.statusGroups.all'), count: total`)
    }
    expect(messages('invoices').statusGroups).toEqual({ all: 'Every invoice' })
    expect(messages('receipts').statusGroups).toEqual({ due: 'Due', all: 'Every invoice' })
    expect(page('orders')).toContain("{ value: 'all', label: msg('telamonjs.common.all'), count: total")
    expect(messages('orders').statusGroups).toEqual({ 'in-progress': 'Em andamento' })
  })

  it('compiles against @telamonjs/ui (tsc --noEmit)', () => {
    typeCheckWeb(join(root, 'apps/web'))
  })
})

describe('planWeb — a boolean list.status whose labels name `false` first', () => {
  let root: string

  beforeAll(async () => {
    root = copyFixture()
    writeFileSync(
      join(root, 'telamonjs/modules/invoices.ts'),
      `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'invoices',
  model: 'Invoice',
  label: { one: 'Invoice', other: 'Invoices' },
  fields: {
    number: { type: 'text', label: 'Number' },
    paid: { type: 'boolean', label: 'Paid' },
  },
  list: {
    filters: ['paid'],
    status: { field: 'paid', labels: { false: 'To pay', true: 'Paid' }, default: 'true', tones: { true: 'success' } },
  },
})
`
    )
    ;(await plan(root)).apply()
  })

  it('draws the buttons in the order of the labels, each with its own text and count; the default is still the one named', () => {
    const page = readFileSync(join(root, 'apps/web/src/app/admin/invoices/page.tsx'), 'utf-8').replace(/\s+/g, ' ')
    expect(page).toContain(
      "= [ { value: 'false', label: msg('invoices.options.paid.false'), values: ['false'], }, { value: 'true', label: msg('invoices.options.paid.true'), values: ['true'], dot: toneDot('true'), }, ]"
    )
    expect(page).toContain('count: count(vs)')
    expect(page).toContain("defaultValue: 'true'")
  })
})

describe('planWeb — list.footer', () => {
  let root: string
  const read = (path: string) => readFileSync(join(root, 'apps/web/src/app/admin', path), 'utf-8')

  beforeAll(async () => {
    root = copyFixture()
    // a page of its own and the tab of a parent
    const def = join(root, 'telamonjs/modules/access-entries.ts')
    const source = readFileSync(def, 'utf-8')
    writeFileSync(def, source.replace('\n  list: {', "\n  list: {\n    footer: 'Entradas das {últimas} 24h',"))
    ;(await plan(root)).apply()
  })

  it('a fixed note in the status bar, on the list page and in the tab of the parent', () => {
    const messages = JSON.parse(readFileSync(join(root, 'apps/web/messages/pt-BR.json'), 'utf-8'))
    expect(messages['access-entries'].footer).toBe("Entradas das '{'últimas'}' 24h")
    const tab = read('access-entries/_components/AccessEntriesTab.tsx')
    for (const source of [read('access-entries/page.tsx'), tab]) {
      expect(source).toContain('footerContent={<Msg k="access-entries.footer" />}')
    }
    expect(read('communities/page.tsx')).not.toContain('footerContent')
    expect(messages.communities).not.toHaveProperty('footer')
  })

  it('compiles against @telamonjs/ui (tsc --noEmit)', () => {
    typeCheckWeb(join(root, 'apps/web'))
  })
})

describe('planWeb — an open enum', () => {
  let root: string
  const read = (path: string) => readFileSync(join(root, 'apps/web/src/app/admin', path), 'utf-8').replace(/\s+/g, ' ')
  const definition = (name: string, model: string, rest: string, filterOptions = '') => `import { defineModule } from '@telamonjs/cli/module'

const open = {
  validator: { import: "import { IsColor } from '../../../common/is-color'", decorator: '@IsColor()' },
  options: { import: "import { colorOptions } from '@/components/colors'", loader: 'colorOptions' },${filterOptions}
}

export default defineModule({
  name: '${name}',
  model: '${model}',
  label: { one: '${model}', other: '${model}s' },
  fields: {
    title: { type: 'text', label: 'Title' },
    stage: { type: 'enum', label: 'Stage', values: { new: 'New', done: 'Done' } },
    color: { type: 'enum', label: 'Color', values: { red: 'Red', blue: 'Blue' }, open },
    accents: { type: 'enum', multiple: true, label: 'Accents', optional: true, values: { red: 'Red' }, open: { validator: open.validator, options: open.options } },
  },
  ${rest},
})
`

  beforeAll(async () => {
    root = copyFixture()
    const put = (name: string, source: string) => writeFileSync(join(root, `telamonjs/modules/${name}.ts`), source)
    put('items', definition('items', 'Item', "list: { filters: ['stage', 'color', 'accents'], status: { field: 'stage' } }", `
  filterOptions: { import: "import { everyColor } from '@/components/colors'", loader: "(search) => everyColor('items', search)" },`))
    put('boxes', definition('boxes', 'Box', "list: { filters: ['color'] }"))
    put('crates', definition('crates', 'Crate', "readOnly: true, list: { filters: ['color'] }"))
    mkdirSync(join(root, 'apps/web/src/components'), { recursive: true })
    writeFileSync(
      join(root, 'apps/web/src/components/colors.ts'),
      `// one loader returns the saved values its list leaves out, the other one ignores them
export const colorOptions = async (_search: string, saved: string[]) => ['teal', ...saved].map((value) => ({ value, label: value }))
export const everyColor = async (_module: string, _search?: string) => [{ value: 'gold', label: 'Gold' }]
`
    )
    ;(await plan(root)).apply()
  })

  it('the form takes any non-empty text and loads its options from the app', () => {
    const config = read('items/config.tsx')
    expect(config).toContain('color: z.preprocess(option, z.string().min(1))')
    expect(config).toContain('accents: z.preprocess(list, z.array(z.string().min(1)))')
    expect(config).toContain('colorFieldLoader = savedAsList(colorOptions)')
    expect(config).toContain('loadField: colorFieldLoader')
    expect(config).toContain('loadField: accentsFieldLoader')
    // closed enums stay closed
    expect(config).toContain('stage: z.preprocess(option, z.enum(ITEM_STAGE))')
    expect(config).toContain("import { ITEM_STAGE } from '@acme/shared/domain/items'")
    expect(config.match(/import \{ colorOptions \}/g)).toHaveLength(1)
  })

  it('the loader always gets the saved values as a list: a select passes one, a multiselect several, the filter its selection', async () => {
    const config = readFileSync(join(root, 'apps/web/src/app/admin/items/config.tsx'), 'utf-8')
    const helper = config.match(/^type OptionsLoader =[\s\S]*?(?=^export const colorFieldLoader)/m)?.[0] ?? ''
    const { outputText } = ts.transpileModule(helper, { compilerOptions: { target: ts.ScriptTarget.ES2021 } })
    type Load = (search?: string | null, saved?: string | string[] | null) => Promise<unknown>
    const savedAsList = new Function(`${outputText}; return savedAsList`)() as (load: (...args: unknown[]) => Promise<unknown>) => Load
    const load = savedAsList(async (...args) => args)
    expect(await load()).toEqual(['', []])
    expect(await load('te', 'gold')).toEqual(['te', ['gold']])
    expect(await load('', ['gold', 'teal'])).toEqual(['', ['gold', 'teal']])
    // the form's empty values
    for (const empty of [null, undefined, '', []]) expect(await load('', empty)).toEqual(['', []])
  })

  it("the Filters panel loads the filter's options, with their own loader when there is one", () => {
    expect(read('items/config.tsx')).toMatch(/colorFilterLoader = savedAsList\(\s*\(search\) => everyColor\('items', search\)\s*\)/)
    const page = read('items/page.tsx')
    expect(page).toContain("queryKey: ['items', 'options', 'color'], load: (search, { selected }) => colorFilterLoader(search, selected),")
    expect(page).toContain("queryKey: ['items', 'options', 'accents'], load: (search, { selected }) => accentsFieldLoader(search, selected),")
    expect(page).not.toContain('ITEM_COLOR')
  })

  it('a toolbar select loads them as a ref does; a read-only list has the loader of its filter only', () => {
    const page = read('boxes/page.tsx')
    expect(page).toMatch(/const colorQuery = useQuery\(\{ queryKey: \['boxes', 'options', 'color'\], queryFn: \(\) => colorFieldLoader\(\), staleTime: 60_000,? \}\)/)
    expect(page).toContain('...(colorQuery.data ?? [])')
    expect(page).toContain('[colorQuery.data]')
    expect(read('crates/config.tsx')).toContain('colorFieldLoader = savedAsList(colorOptions)')
    expect(read('crates/config.tsx')).not.toContain('accentsFieldLoader')
  })

  it('compiles against @telamonjs/ui (tsc --noEmit) and passes telamonjs lint', () => {
    typeCheckWeb(join(root, 'apps/web'))
    expect(lintProject(join(root, 'apps/web/src/app/admin')).findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })
})

describe('planWeb — an enum display shows its label, never the code', () => {
  let root: string
  const web = (rel: string) => readFileSync(join(root, 'apps/web/src', rel), 'utf-8').replace(/\s+/g, ' ')
  const definition = (name: string, model: string, body: string) =>
    `import { defineModule } from '@telamonjs/cli/module'\n\nexport default defineModule({ name: '${name}', model: '${model}', label: { one: '${model}', other: '${model}s' }, ${body} })\n`

  beforeAll(async () => {
    root = copyFixture()
    const put = (name: string, model: string, body: string) => writeFileSync(join(root, `telamonjs/modules/${name}.ts`), definition(name, model, body))
    const period = "period: { type: 'enum', label: 'Period', values: { morning: 'Morning', night: 'Night' } }"
    put('shifts', 'Shift', `display: 'period', fields: { ${period}, position: { type: 'int', label: 'Position' } }, list: { reorder: { field: 'position' } }, detail: { tabs: [{ id: 'data', label: 'Data', order: 10 }] }`)
    put('badges', 'Badge', "display: 'level', fields: { level: { type: 'enum', label: 'Level', optional: true, values: { gold: 'Gold', silver: 'Silver' } } }")
    // refs to both: toolbar selects, columns, the subtitle (shift), a stat, the data tab
    put('rosters', 'Roster', "display: 'title', fields: { title: { type: 'text', label: 'Title' }, shift: { type: 'ref', module: 'shifts', label: 'Shift' }, badge: { type: 'ref', module: 'badges', label: 'Badge', optional: true }, backup: { type: 'ref', module: 'shifts', label: 'Backup', optional: true } }, list: { filters: ['shift', 'badge'] }, view: { stats: ['backup'] }, detail: { tabs: [{ id: 'data', label: 'Data', order: 10 }] }")
    // named by a ref whose parent is named by an enum
    put('shift-slots', 'ShiftSlot', "display: 'shift', fields: { shift: { type: 'ref', module: 'shifts', label: 'Shift' } }")
    put('slot-notes', 'SlotNote', "fields: { slot: { type: 'ref', module: 'shift-slots', label: 'Slot' }, note: { type: 'text', label: 'Note' }, done: { type: 'enum', label: 'Done', values: { y: 'Yes', n: 'No' } } }, list: { filters: ['slot', 'done'], status: { field: 'done' } }")
    ;(await plan(root)).apply()
  })

  it('names the row by the message in the header, the dialog titles, the delete confirmation and the drag label', () => {
    const config = web('app/admin/shifts/config.tsx')
    expect(config.match(/title: \(item\) => msg\(`shifts\.options\.period\.\$\{item\.period\}`\)/g)).toHaveLength(3)
    expect(config).toContain('title: (row) => msg(`shifts.options.period.${row.period}`),')
    expect(config).toContain('getLabel: (row) => msg(`shifts.options.period.${row.period}`),')
    expect(config).not.toContain('String(')
  })

  it('an optional one: the module label in the header, no text elsewhere without a value', () => {
    const config = web('app/admin/badges/config.tsx')
    expect(config).toContain("title: (item) => item.level === null ? msg('badges.one') : msg(`badges.options.level.${item.level}`),")
    expect(config).toContain("title: (row) => row.level === null ? '' : msg(`badges.options.level.${row.level}`),")
  })

  it('a ref to it: columns, the subtitle, stats, the data tab and the select options', () => {
    const config = web('app/admin/rosters/config.tsx')
    expect(config).toMatch(/cell: \(\{ row \}\) => row\.original\.shift\.period \? \( <Msg k=\{`shifts\.options\.period\.\$\{row\.original\.shift\.period\}`\} \/> \) : null,/)
    expect(config).toMatch(/row\.original\.badge\?\.level \? \( <Msg k=\{`badges\.options\.level\.\$\{row\.original\.badge\?\.level\}`\}/)
    expect(config).toContain('subtitle: (item) => item.shift.period ? msg(`shifts.options.period.${item.shift.period}`) : null,')
    expect(config).toContain('value: (item) => item.backup?.period ? msg(`shifts.options.period.${item.backup?.period}`) : null,')
    expect(config).toContain("label: row.level ? msg(`badges.options.level.${row.level}`) : '',")
    expect(web('app/admin/rosters/_components/DataTab.tsx')).toMatch(/row\.badge\?\.level \? \( <Msg k=\{`badges\.options\.level\./)
  })

  it('through a join module named by a ref: the label is the one of the module the value belongs to', () => {
    expect(web('app/admin/shift-slots/config.tsx')).toContain("item.shift.period ? msg(`shifts.options.period.${item.shift.period}`) : ''")
    expect(web('app/admin/slot-notes/config.tsx')).toContain("label: row.shift.period ? msg(`shifts.options.period.${row.shift.period}`) : '',")
    expect(web('app/admin/slot-notes/page.tsx')).toContain('load: (search) => shiftSlotsOptions(search),')
  })

  it('compiles against @telamonjs/ui (tsc --noEmit) and passes telamonjs lint', () => {
    typeCheckWeb(join(root, 'apps/web'))
    expect(lintProject(join(root, 'apps/web/src/app/admin')).findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })
})

describe('planWeb — the create dialog of a child tab names the parent', () => {
  let root: string
  const web = (rel: string) => readFileSync(join(root, 'apps/web/src/app/admin', rel), 'utf-8').replace(/\s+/g, ' ')

  beforeAll(async () => {
    root = copyFixture()
    const put = (name: string, model: string, body: string) =>
      writeFileSync(
        join(root, `telamonjs/modules/${name}.ts`),
        `import { defineModule } from '@telamonjs/cli/module'\n\nexport default defineModule({ name: '${name}', model: '${model}', label: { one: '${model}', other: '${model}s' }, ${body} })\n`
      )
    const detail = "detail: { tabs: [{ id: 'data', label: 'Data', order: 10 }] }"
    const text = (name: string, extra = '') => `${name}: { type: 'text', label: '${name}'${extra} }`
    const child = (name: string, model: string, parent: string, extra = '') =>
      put(name, model, `parent: { field: 'owner', tab: { label: 'Notes', order: 20 } }, fields: { owner: { type: 'ref', module: '${parent}', label: 'Owner' }, ${text('note')} }, list: { filters: ['owner'] }${extra}`)
    put('units', 'Unit', `display: 'name', fields: { ${text('name')} }, ${detail}`)
    put('shifts', 'Shift', `display: 'period', fields: { period: { type: 'enum', label: 'Period', values: { morning: 'Morning', night: 'Night' } } }, ${detail}`)
    put('shift-slots', 'ShiftSlot', `display: 'shift', fields: { shift: { type: 'ref', module: 'shifts', label: 'Shift' } }, ${detail}`)
    put('drafts', 'Draft', `display: 'title', fields: { ${text('title', ', optional: true')} }, ${detail}`)
    child('unit-notes', 'UnitNote', 'units', ", description: 'Notes of the units'")
    child('shift-notes', 'ShiftNote', 'shifts')
    child('slot-notes', 'SlotNote', 'shift-slots')
    child('draft-notes', 'DraftNote', 'drafts')
    child('unit-logs', 'UnitLog', 'units', ', readOnly: true')
    // a module that is its own parent
    put('folders', 'Folder', `parent: { field: 'inside', tab: { label: 'Folders', order: 20 } }, display: 'name', fields: { ${text('name')}, inside: { type: 'ref', module: 'folders', label: 'Inside', optional: true } }, list: { filters: ['inside'] }, ${detail}`)
    // a hand-written parent: its page and its queries are not known
    put('visits', 'Visit', "parent: { field: 'by', tab: { label: 'Visits', order: 20 } }, fields: { by: { type: 'ref', module: 'users', model: 'User', client: 'usuariosApi', display: 'name', label: 'By' }, " + text('note') + " }, list: { filters: ['by'] }")
    ;(await plan(root)).apply()
  })

  it('the factory takes the name as the subtitle of the create dialog only; without it, as the module has it', () => {
    const config = web('unit-notes/config.tsx')
    expect(config).toMatch(/export const unitNotesConfigFor = \( ownerId: string, name\?: I18nText,? \): typeof unitNotesConfig/)
    expect(config).toMatch(/headerConfig: unitNotesConfig\.dialogs\.create\.headerConfig && \{ \.\.\.unitNotesConfig\.dialogs\.create\.headerConfig, \.\.\.\(name && \{ subtitle: name \}\), \}/)
    // the module's own dialog
    expect(config).toContain("subtitle: msg('unit-notes.description')")
  })

  it('the tab reads the record its page loaded, with no request of its own', () => {
    const tab = web('unit-notes/_components/UnitNotesTab.tsx')
    expect(tab).toContain("import { unitsConfig } from '@/app/admin/units/config'")
    // the page's own query
    const query = "queryKey: ['units', 'detail', id], queryFn: () => (unitsConfig.mutations.getForView ?? unitsApi.getById)(id)"
    expect(web('units/[id]/page.tsx')).toContain(query)
    expect(tab).toContain(`useQuery({ ${query}, enabled: false, })`)
    expect(tab).toContain('unitNotesConfigFor(id, record ? String(record.name) : undefined), [id, record]')
  })

  it('a parent named by an enum, by a ref, or by an optional text without a value', () => {
    expect(web('shift-notes/_components/ShiftNotesTab.tsx')).toContain('record ? msg(`shifts.options.period.${record.period}`) : undefined')
    expect(web('slot-notes/_components/SlotNotesTab.tsx')).toMatch(/record \? record\.shift\.period \? msg\(`shifts\.options\.period\.\$\{record\.shift\.period\}`\) : undefined : undefined/)
    expect(web('draft-notes/_components/DraftNotesTab.tsx')).toMatch(/record \? record\.title === null \? undefined : String\(record\.title\) : undefined/)
  })

  it('a module that is its own parent imports its config once', () => {
    const tab = web('folders/_components/FoldersTab.tsx')
    expect(tab).toContain("import { foldersConfig, foldersConfigFor } from '../config'")
    expect(tab).not.toContain('@/app/admin/folders/config')
  })

  it('nothing to name in a read-only tab, nor under a hand-written parent', () => {
    for (const tab of ['unit-logs/_components/UnitLogsTab.tsx', 'visits/_components/VisitsTab.tsx']) expect(web(tab)).not.toContain('useQuery')
  })

  it('compiles against @telamonjs/ui (tsc --noEmit) and passes telamonjs lint', () => {
    typeCheckWeb(join(root, 'apps/web'))
    expect(lintProject(join(root, 'apps/web/src/app/admin')).findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })
})

/**
 * Runs generated files of a module with the ui's real formatters and renders what they return.
 * `read` gives a file's source; an import without a stand-in is an empty module.
 */
async function moduleRuntime(read: (rel: string) => string, locale: string, timeZone: string) {
  // the instances the ui itself resolves: one React, one next-intl
  const fromUi = createRequire(join(cliRoot, 'node_modules/@telamonjs/ui/package.json'))
  const React = fromUi('react')
  const i18n = await import('@telamonjs/ui/i18n')
  const { NextIntlClientProvider } = await import(pathToFileURL(fromUi.resolve('next-intl')).href)

  const run = (rel: string, modules: Record<string, unknown>) => {
    const js = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText
    const exports: Record<string, unknown> = {}
    const known: Record<string, unknown> = { react: React, 'react/jsx-runtime': fromUi('react/jsx-runtime'), zod: { z }, '@telamonjs/ui/i18n': i18n, ...modules }
    new Function('require', 'exports', js)((id: string) => known[id] ?? {}, exports)
    return exports
  }
  // stands for the card: its values, one per line
  const DetailCard = ({ fields }: { fields: Array<{ name: string; value: unknown }> }) =>
    React.createElement('dl', null, ...fields.map(f => React.createElement('dd', { key: f.name }, `${f.name}=`, f.value)))
  const Text = ({ value }: { value: unknown }) => i18n.useText()(value as string)
  const html = (node: unknown) =>
    (fromUi('react-dom/server').renderToStaticMarkup(
      React.createElement(
        NextIntlClientProvider,
        { locale, timeZone, messages: i18n.telamonjsMessages[locale as 'en'] },
        React.createElement(i18n.TelamonjsI18nProvider, { currency: 'BRL' }, node)
      )
    ) as string).replace(/\u00a0/g, ' ')
  const text = (value: unknown) => html(React.createElement(Text, { value }))
  return { React, run, html, text, DetailCard }
}

describe('planWeb — dates, money and decimals follow the app language', () => {
  let root: string
  const file = (rel: string) => readFileSync(join(root, 'apps/web/src/app/admin/bills', rel), 'utf-8')

  beforeAll(async () => {
    root = copyFixture()
    writeFileSync(
      join(root, 'telamonjs/modules/bills.ts'),
      `import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'bills',
  model: 'Bill',
  label: { one: 'Bill', other: 'Bills' },
  display: 'issuedOn',
  fields: {
    issuedOn: { type: 'date', label: 'Issued on' },
    dueOn: { type: 'date', label: 'Due on' },
    paidOn: { type: 'date', label: 'Paid on', optional: true },
    postedOn: { type: 'date', label: 'Posted on', optional: true },
    total: { type: 'money', label: 'Total' },
    fee: { type: 'money', label: 'Fee', currency: 'USD', optional: true },
    rate: { type: 'decimal', label: 'Rate', scale: 3 },
    discount: { type: 'decimal', label: 'Discount', scale: 1, optional: true },
  },
  view: { stats: ['dueOn', 'paidOn', 'total', 'rate'] },
  detail: { tabs: [{ id: 'data', label: 'Data', order: 10 }] },
})
`
    )
    ;(await plan(root)).apply()
  })

  it('compiles against @telamonjs/ui (tsc --noEmit) and passes telamonjs lint', () => {
    typeCheckWeb(join(root, 'apps/web'))
    expect(lintProject(join(root, 'apps/web/src/app/admin')).findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })

  // The generated files themselves, rendered with the ui's real formatters. The day
  // is midnight UTC: west of Greenwich, a shifted one would read as the 7th.
  it.each([
    ['pt-BR', 'America/Los_Angeles', '08/03/2026', 'R$ 1.234,50', 'US$ 5,00', '12.345,600', '7,5'],
    ['pt-BR', 'Asia/Tokyo', '08/03/2026', 'R$ 1.234,50', 'US$ 5,00', '12.345,600', '7,5'],
    ['en', 'America/Los_Angeles', '03/08/2026', 'R$1,234.50', '$5.00', '12,345.600', '7.5'],
    ['es', 'America/Los_Angeles', '08/03/2026', '1234,50 BRL', '5,00 US$', '12.345,600', '7,5'],
  ])('%s in %s: the column, the header and the body of the view, the data tab', async (locale, timeZone, day, total, fee, rate, discount) => {
    const bill = { id: 'b1', issuedOn: '2026-03-08', dueOn: '2026-03-08', paidOn: null, postedOn: '2026-03-08T00:00:00.000Z', total: 123450, fee: 500, rate: 12345.6, discount: 7.5 }
    const { React, run, html, text, DetailCard } = await moduleRuntime(file, locale, timeZone)

    type Bill = typeof bill
    const config = run('config.tsx', { '@telamonjs/ui/detail': { DetailCard }, '@/lib/icons': { getIcon: () => () => null }, '@/lib/api/bills-client': { billsApi: {} }, './config.custom': { customize: (c: unknown) => c } }) as {
      columns: Array<{ accessorKey: string; cell: (ctx: { row: { original: Bill } }) => unknown }>
      header: { title: (item: Bill) => unknown; stats: { items: Array<{ value: (item: Bill) => unknown }> } }
      billsConfig: { dialogs: { view: { renderContent: (item: Bill) => unknown } } }
    }
    const cell = (key: string) => html(config.columns.find(c => c.accessorKey === key)?.cell({ row: { original: bill } }))
    expect([cell('dueOn'), cell('paidOn'), cell('postedOn')]).toEqual([day, '', day])
    expect([cell('total'), cell('fee'), cell('rate'), cell('discount')]).toEqual([total, fee, rate, discount])

    expect(text(config.header.title(bill))).toBe(day)
    const stats = config.header.stats.items.map(s => s.value(bill))
    expect(stats[1]).toBeNull()
    expect([0, 2, 3].map(i => text(stats[i]))).toEqual([day, total, rate])

    const view = config.billsConfig.dialogs.view.renderContent
    for (const text of [`postedOn=${day}`, `fee=${fee}`, `discount=${discount}`]) expect(html(view(bill))).toContain(text)
    const { DataTab } = run('_components/DataTab.tsx', {
      '@tanstack/react-query': { useQuery: () => ({ data: bill }) },
      '@telamonjs/ui/detail': { DetailCard },
      '@/lib/api/bills-client': { billsApi: {} },
      '../config': config,
    })
    for (const text of [`postedOn=${day}`, `fee=${fee}`, `discount=${discount}`]) expect(html(React.createElement(DataTab, { id: 'b1' }))).toContain(text)
  })
})

describe('planWeb — a parent named by a date, an instant, money or a decimal', () => {
  let root: string
  const file = (rel: string) => readFileSync(join(root, 'apps/web/src/app/admin', rel), 'utf-8')

  beforeAll(async () => {
    root = copyFixture()
    const put = (name: string, model: string, body: string) =>
      writeFileSync(
        join(root, `telamonjs/modules/${name}.ts`),
        `import { defineModule } from '@telamonjs/cli/module'\n\nexport default defineModule({ name: '${name}', model: '${model}', label: { one: '${model}', other: '${model}s' }, ${body} })\n`
      )
    put('closings', 'Closing', "display: 'day', fields: { day: { type: 'date', label: 'Day' } }")
    put('slots', 'Slot', "display: 'startsAt', fields: { startsAt: { type: 'datetime', label: 'Starts at' } }")
    put('limits', 'Limit', "display: 'amount', fields: { amount: { type: 'money', label: 'Amount', currency: 'USD' } }")
    put('weights', 'Weight', "display: 'value', fields: { value: { type: 'decimal', label: 'Value', scale: 3 } }")
    // named by a ref whose parent is named by a date
    put('closing-notes', 'ClosingNote', "display: 'closing', fields: { closing: { type: 'ref', module: 'closings', label: 'Closing' } }")
    const ref = (name: string, module: string, extra = '') => `${name}: { type: 'ref', module: '${module}', label: '${name}'${extra} }`
    put(
      'receipts',
      'Receipt',
      `display: 'code', fields: { code: { type: 'text', label: 'Code' }, ${ref('closing', 'closings')}, ${ref('slot', 'slots')}, ${ref('limit', 'limits')}, ${ref('weight', 'weights', ', optional: true')}, ${ref('note', 'closing-notes', ', optional: true')}, ${ref('backup', 'weights', ', optional: true')} },
        list: { filters: ['closing', 'weight'] }, view: { stats: ['limit', 'backup'] }, detail: { tabs: [{ id: 'data', label: 'Data', order: 10 }] }`
    )
    ;(await plan(root)).apply()
  })

  it('compiles against @telamonjs/ui (tsc --noEmit) and passes telamonjs lint', () => {
    typeCheckWeb(join(root, 'apps/web'))
    expect(lintProject(join(root, 'apps/web/src/app/admin')).findings.filter(f => f.rule !== 'i18n-untranslated')).toEqual([])
  })

  it.each([
    ['pt-BR', '08/03/2026', '07/03/2026, 18:05', 'US$ 0,00', '12.345,600'],
    ['en', '03/08/2026', '03/07/2026, 06:05 PM', '$0.00', '12,345.600'],
  ])('%s: the column, the subtitle, stats, the view, the data tab, the select options, a title through a join', async (locale, day, instant, amount, weight) => {
    const { React, run, html, text, DetailCard } = await moduleRuntime(file, locale, 'America/Los_Angeles')
    // a parent as the app's client gets it (superjson): a day and an instant are `Date`s, a decimal a string, cents a number (0 is a value)
    const closing = { id: 'c1', day: new Date('2026-03-08T00:00:00.000Z') }
    const slot = { id: 's1', startsAt: new Date('2026-03-08T02:05:00.000Z') }
    const limit = { id: 'l1', amount: 0 }
    const heavy = { id: 'w1', value: '12345.6' }
    const row = { id: 'r1', code: 'A', closing, slot, limit, weight: heavy, note: { id: 'n1', closing }, backup: null }
    const list = (rows: unknown[]) => ({ list: async () => ({ data: rows }) })
    const common = {
      '@telamonjs/ui/detail': { DetailCard },
      '@/lib/icons': { getIcon: () => () => null },
      './config.custom': { customize: (c: unknown) => c },
      '@/lib/api/receipts-client': { receiptsApi: list([row]) },
      '@/lib/api/closings-client': { closingsApi: list([closing]) },
      '@/lib/api/slots-client': { slotsApi: list([slot]) },
      '@/lib/api/limits-client': { limitsApi: list([limit]) },
      '@/lib/api/weights-client': { weightsApi: list([heavy]) },
      '@/lib/api/closing-notes-client': { closingNotesApi: list([{ id: 'n1', closing }]) },
    }
    type Config = {
      columns: Array<{ id?: string; cell: (ctx: { row: { original: typeof row } }) => unknown }>
      header: { title: (item: unknown) => unknown; subtitle: (item: typeof row) => unknown; stats: { items: Array<{ value: (item: typeof row) => unknown }> } }
      receiptsConfig: { dialogs: { view: { renderContent: (item: typeof row) => unknown } } }
    } & Record<`${string}Options`, () => Promise<Array<{ label: unknown }>>>
    const config = run('receipts/config.tsx', common) as Config
    const cell = (id: string) => html(config.columns.find(c => c.id === id)?.cell({ row: { original: row } }))
    expect(['closing', 'slot', 'limit', 'weight', 'note', 'backup'].map(cell)).toEqual([day, instant, amount, weight, day, ''])
    expect(text(config.header.subtitle(row))).toBe(day)
    const stats = config.header.stats.items.map(s => s.value(row))
    expect([text(stats[0]), stats[1]]).toEqual([amount, null])

    const shown = [`slot=${instant}`, `weight=${weight}`, `note=${day}`]
    const { DataTab } = run('receipts/_components/DataTab.tsx', {
      '@tanstack/react-query': { useQuery: () => ({ data: row }) },
      ...common,
      '../config': config,
    })
    for (const body of [html(config.receiptsConfig.dialogs.view.renderContent(row)), html(React.createElement(DataTab, { id: 'r1' }))])
      for (const value of shown) expect(body).toContain(value)

    const labels = await Promise.all(['closings', 'slots', 'limits', 'weights', 'closingNotes'].map(async name => text((await config[`${name}Options`]())[0].label)))
    expect(labels).toEqual([day, instant, amount, weight, day])

    const title = (rel: string, item: unknown) => text((run(rel, common) as Config).header.title(item))
    expect(title('closing-notes/config.tsx', { closing })).toBe(day)
    expect(title('slots/config.tsx', slot)).toBe(instant)
    expect(title('limits/config.tsx', limit)).toBe(amount)
    expect(title('weights/config.tsx', { value: 12345.6 })).toBe(weight)
  })
})

describe('generated validation schema (runtime)', () => {
  // The preprocessors config.tsx emits, evaluated as written there.
  it('sends dates as YYYY-MM-DD, empties as null, numbers as numbers, money as cents, JSON parsed, upper-cases codes', async () => {
    const root = copyFixture()
    const p = await plan(root)
    const config = [...p.files].find(([path]) => relative(root, path) === 'apps/web/src/app/admin/plots/config.tsx')?.[1] ?? ''
    const banner = '// 1. VALIDATION SCHEMA\n// ' + '='.repeat(76) + '\n'
    const src = config.slice(config.indexOf(banner) + banner.length, config.indexOf('export type'))
    const js = ts
      .transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022 } })
      .outputText.replace('export const validationSchema =', 'return')
    // the value lists config.tsx imports from the domain file
    const schema = new Function('z', 'PLOT_STATUS', 'PLOT_CROPS', js)(z, ['open', 'closed'], ['corn', 'beans']) as z.ZodTypeAny
    const parsed = schema.parse({
      communityId: '',
      code: ' ab-1 ',
      households: '',
      status: 'open',
      registeredOn: '2026-02-01T15:00:00.000Z',
      price: '12.5',
      visitAt: '2026-02-01T15:30:00.000Z',
      crops: ['corn'],
      fee: '12.50',
      deposit: '',
      features: ' {"rows": 3} ',
    })
    expect(parsed).toEqual({
      communityId: null,
      code: 'AB-1',
      households: null,
      status: 'open',
      registeredOn: '2026-02-01',
      price: 12.5,
      visitAt: '2026-02-01T15:30:00.000Z',
      crops: ['corn'],
      fee: 1250,
      deposit: null,
      features: { rows: 3 },
    })
    // the form's own values: the currency field edits units, the JSON textarea text
    const input = { ...parsed, fee: '12.50', features: '{}' }
    expect(schema.safeParse({ ...input, code: 'a b' }).success).toBe(false)
    expect(schema.safeParse({ ...input, status: 'other' }).success).toBe(false)
    expect(schema.safeParse({ ...input, price: '1e9' }).success).toBe(false)
    expect(schema.parse({ ...input, registeredOn: '2026-02-01' }).registeredOn).toBe('2026-02-01')
    // min/max of the definition (money in units, as the field shows it)
    expect(schema.safeParse({ ...input, households: '501' }).success).toBe(false)
    expect(schema.safeParse({ ...input, fee: '-0.01' }).success).toBe(false)
    expect(schema.parse({ ...input, fee: 0.1 }).fee).toBe(10)
    // a cleared currency field is null: accepted where optional, never saved as a zero where required
    expect(schema.parse({ ...input, deposit: null }).deposit).toBeNull()
    expect(schema.parse({ ...input, deposit: '0.00' }).deposit).toBe(0)
    expect(schema.safeParse({ ...input, fee: null }).success).toBe(false)
    // the same for the other numbers
    expect(schema.parse({ ...input, households: null }).households).toBeNull()
    expect(schema.safeParse({ ...input, price: null }).success).toBe(false)
    // an empty datetime is null, one without an offset is refused
    expect(schema.parse({ ...input, visitAt: '' }).visitAt).toBeNull()
    expect(schema.safeParse({ ...input, visitAt: '2026-02-01T15:30' }).success).toBe(false)
    // a required multiple enum needs at least one value of the list
    expect(schema.safeParse({ ...input, crops: [] }).success).toBe(false)
    expect(schema.safeParse({ ...input, crops: ['rice'] }).success).toBe(false)
    // JSON text that does not parse is refused; empty is null
    expect(schema.safeParse({ ...input, features: '{rows: 3}' }).success).toBe(false)
    expect(schema.parse({ ...input, features: '' }).features).toBeNull()
  })
})
