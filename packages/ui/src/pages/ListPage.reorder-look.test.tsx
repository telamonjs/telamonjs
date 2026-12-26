/** `list.reorder` with the look of every other list (the real table and the real InfiniteList, side by side). */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import { ListDefaultsProvider } from '../providers/ListDefaultsProvider'
import type { ListConfig, CrudConfig } from '../types/crud'
import type { ListPageProps } from './list-page/types'

vi.unmock('../ui/button')
vi.unmock('../ui/table')
vi.unmock('../ui/badge')
vi.unmock('../ui/input')
vi.unmock('@radix-ui/react-slot')
const mobile = vi.hoisted(() => ({ value: false }))
vi.mock('../hooks/use-mobile', async original => ({
  ...(await original<object>()),
  useIsMobile: () => mobile.value,
}))
vi.mock('../hooks/useResponsiveViewMode', () => ({ useResponsiveViewMode: () => (mobile.value ? 'cards' : 'table') }))
// jsdom has no layout: the virtual list would render no row
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () => Array.from({ length: count }, (_, index) => ({ index, key: index, start: index * 40, end: (index + 1) * 40 })),
    getTotalSize: () => count * 40,
    measureElement: () => {},
  }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/stages',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
beforeEach(() => {
  mobile.value = false
})

interface Stage { id: string; name: string }
const stages: Stage[] = [{ id: 'a', name: 'New' }, { id: 'b', name: 'Won' }]
const onReorder = vi.fn()
let n = 0
function show(
  list: Partial<ListConfig<Stage>> = {},
  { rows = stages, total = rows.length, fails = false, defaults = {}, can, ...props }: { can?: () => boolean;  rows?: Stage[]; total?: number; fails?: boolean; defaults?: object } & Partial<ListPageProps<Stage>> = {}
) {
  const config = {
    module: { name: 'stages', title: 'Stages', route: `/admin/stages-${++n}` },
    list: {
      columns: [{ accessorKey: 'name', header: 'Name' }],
      rowClickNavigation: false,
      toolbar: { counterLabel: 'stages' },
      reorder: { onReorder, getLabel: (s: Stage) => s.name },
      ...list,
    },
    query: {
      queryKey: ['stages', n],
      queryFn: async () => {
        if (fails) throw new Error('boom')
        return { data: rows, total, page: 1, totalPages: 1 }
      },
    },
    mutations: {},
    actionsConfig: can && { can },
  } as CrudConfig<Stage>
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ListDefaultsProvider {...defaults}>
        <ListPage<Stage> config={config} {...props} />
      </ListDefaultsProvider>
    </QueryClientProvider>
  )
}
const row = () => screen.findByText('New').then(cell => cell.closest('tr')!)
const looks = async () => {
  const tr = await row()
  const table = tr.closest('table')!
  const cell = screen.getByText('New').closest('td')!
  const head = screen.getByRole('columnheader', { name: 'Name' })
  const classes = (el: Element) => [...el.classList].filter(c => c !== 'group' && c !== 'cursor-pointer' && c !== 'select-none' && c !== 'hover:text-foreground').sort()
  return { table: classes(table), thead: classes(table.tHead!), head: classes(head), cell: classes(cell), row: classes(tr).filter(c => !c.startsWith('data-') && c !== 'border-b') }
}
const hint = 'Arraste as linhas para ordenar'

describe('ListPage reorder: the look of a list', () => {
  describe('Rendering', () => {
    it.each([[{}], [{ uppercaseHeaders: false }]])('has the header, the cells and the rows of an infinite list (%o)', async defaults => {
      const infinite = show({ reorder: undefined }, { defaults })
      const expected = await looks()
      infinite.unmount()
      show({}, { defaults })
      expect(await looks()).toEqual(expected)
    })

    it('has the status bar, with the count and what can be done', async () => {
      show({}, { footerContent: <b>12 deals</b> })
      await row()
      expect(screen.getByText('2 de 2 stages')).toBeInTheDocument()
      expect(screen.getByText('12 deals')).toBeInTheDocument()
      expect(screen.getByText(hint)).toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'Lista de registros' })).toContainElement(screen.getByRole('table'))
    })

    it('says nothing about dragging to who cannot', async () => {
      show({ reorder: { onReorder, permission: 'stages.reorder' } }, { can: () => false })
      await row()
      expect(screen.getByText('2 de 2 stages')).toBeInTheDocument()
      expect(screen.queryByText(hint)).toBeNull()
      expect(screen.queryByRole('button', { name: /^Mover/ })).toBeNull()
    })

    it('a selected row has the colour and the count of an infinite list', async () => {
      show({}, { enableBulkActions: true, footerContent: ({ selectedRows }) => <i>{selectedRows.map(r => r.name).join()}</i> })
      const tr = await row()
      await userEvent.click(within(tr).getByRole('checkbox'))
      expect(tr).toHaveClass('bg-primary/10')
      expect(screen.getByTestId('infinite-list-selection-counter')).toHaveTextContent('1 selecionado de 2 carregados')
      expect(screen.getByText('New', { selector: 'i' })).toBeInTheDocument()
    })

    it('shows the bulk actions of the selected rows, as an infinite list does', async () => {
      const handler = vi.fn(async () => {})
      show({}, { enableBulkActions: true, bulkActions: [{ id: 'ship', label: 'Ship', handler }] })
      const tr = await row()
      expect(screen.queryByRole('button', { name: 'Ship' })).toBeNull()
      await userEvent.click(within(tr).getByRole('checkbox'))
      await userEvent.click(screen.getByRole('button', { name: 'Ship' }))
      expect(handler).toHaveBeenCalledWith([stages[0]])
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Ship' })).toBeNull())
    })

    it.each<[string, Partial<ListConfig<Stage>>, string | null]>([
      ['a reason of the app', { reorder: { onReorder, disabled: 'Filter by pipeline to reorder' } }, 'Filter by pipeline to reorder'],
      ['no reason', { reorder: { onReorder, disabled: true } }, null],
      ['a filter', { toolbar: { filters: [{ key: 'open', label: 'Open', displayMode: 'buttons', showAll: true, allValue: 'all', defaultValue: 'yes', options: [{ value: 'yes', label: 'Yes' }, { value: 'all', label: 'All' }] }] } }, 'Limpe os filtros para ordenar'],
    ])('says why it is off: %s', async (_, list, reason) => {
      show(list)
      await row()
      if (reason) await waitFor(() => expect(screen.getByText(reason)).toBeInTheDocument())
      expect(screen.queryByText(hint)).toBeNull()
    })

    it('keeps the pager when a page does not hold every row', async () => {
      show({}, { total: 40 })
      await row()
      expect(screen.getByText('Mostre todas as linhas numa página para ordenar')).toBeInTheDocument()
      expect(screen.getByText('2 de 40 stages')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Próxima|Next/ })).toBeInTheDocument()
    })

    it.each([
      ['empty', { rows: [] }, 'Nenhum item encontrado'],
      ['failed', { fails: true }, 'Erro ao carregar dados'],
    ])('%s: the state of an infinite list, without a table', async (_, options, text) => {
      show({}, options)
      expect(await screen.findByText(text)).toBeInTheDocument()
      expect(screen.queryByRole('table')).toBeNull()
    })
  })

  describe('frame', () => {
    it.each([
      ['list.frame', { frame: true }, {}],
      ['the frame of the app', {}, { frame: true }],
    ])('%s: true keeps the paginated table', async (_, list, defaults) => {
      show(list, { defaults })
      const table = (await row()).closest('table')!
      expect(table.closest('.rounded-lg.border')).not.toBeNull()
      expect(screen.queryByText(hint)).toBeNull()
      expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveClass('h-12')
    })

    it('a paginated list without `reorder` is as it was', async () => {
      show({ reorder: undefined, infiniteScroll: false })
      expect((await row()).closest('.rounded-lg.border')).not.toBeNull()
      expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveClass('h-12')
    })
  })

  describe('Phone', () => {
    it("is a table with handles, as an infinite list is; `mobile: 'cards'` keeps the cards", async () => {
      mobile.value = true
      const { unmount } = show()
      expect(await screen.findByRole('button', { name: 'Mover New' })).toBeInTheDocument()
      unmount()
      show({ mobile: 'cards' })
      await screen.findByText('New')
      expect(screen.queryByRole('table')).toBeNull()
      expect(screen.queryByText(hint)).toBeNull()
    })
  })

  it('the arrow keys still move a row, and the handle keeps the focus', async () => {
    show()
    const handle = await screen.findByRole('button', { name: 'Mover New' })
    handle.focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(onReorder).toHaveBeenCalledWith(['b', 'a'])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mover New' })).toHaveFocus())
  })

  it('has no axe violations', async () => {
    const { container } = show()
    await row()
    expect((await axe(container)).violations).toEqual([])
  })
})
