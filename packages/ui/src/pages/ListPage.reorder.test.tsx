/**
 * A reorderable ListPage (`list.reorder`) with the REAL DataTable and toolbar:
 * the list keeps ListPage's own bar (status buttons, "New" per showAdd), the
 * table brings no toolbar, sort arrows nor pagination of its own, and
 * `partial` keeps dragging on under a default status filter.
 */
import { useSyncExternalStore } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import { msg } from '../i18n/msg'
import type { CrudConfig } from '../types/crud'
import type { ActiveFilterChip } from './list-page/types'

vi.unmock('../ui/button')
vi.unmock('../ui/table')
vi.unmock('../ui/badge')
vi.unmock('../ui/input')
vi.unmock('@radix-ui/react-slot')

vi.mock('../utils/logger', () => {
  const noop = () => undefined
  const mockLogger: Record<string, unknown> = { debug: noop, info: noop, warn: noop, error: noop, fatal: noop }
  mockLogger.child = () => mockLogger
  mockLogger.withUser = () => mockLogger
  return { logger: mockLogger, withComponent: () => mockLogger, withUser: () => mockLogger, withRoute: () => mockLogger, log: mockLogger }
})

const searchParams = new URLSearchParams()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/categories',
  useSearchParams: () => useSyncExternalStore(() => () => {}, () => searchParams),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

interface Category {
  id: string
  name: string
}
const rows: Category[] = [
  { id: 'a', name: 'Books' },
  { id: 'b', name: 'Music' },
]

let n = 0
function renderList(
  reorder: Partial<NonNullable<CrudConfig<Category>['list']['reorder']>> = {},
  /** Chips of the Filters panel; with them the list has no toolbar filter */
  activeFilters?: ActiveFilterChip[]
) {
  const config: CrudConfig<Category> = {
    module: { name: 'categories', title: 'Categories', route: `/admin/categories-${++n}` },
    list: {
      columns: [{ accessorKey: 'name', header: 'Name' }],
      serverSidePagination: true,
      toolbar: {
        showAdd: false,
        filters: activeFilters ? [] : [
          {
            key: 'active',
            label: 'Status',
            displayMode: 'buttons',
            allValue: 'all',
            showAll: true,
            defaultValue: 'true',
            options: [
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Inactive' },
              { value: 'all', label: 'All' },
            ],
          },
        ],
      },
      reorder: { onReorder: vi.fn(), getLabel: s => s.name, ...reorder },
    },
    query: {
      queryKey: ['categories', n],
      queryFn: vi.fn().mockResolvedValue({ data: rows, total: 2, page: 1, totalPages: 1 }),
    },
    mutations: {},
  }
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ListPage<Category> config={config} activeFilters={activeFilters} />
    </QueryClientProvider>
  )
}

const handle = (name: string) => screen.findByRole('button', { name: `Mover ${name}` })

describe('ListPage reorder', () => {
  it('getLabel may return a message', async () => {
    renderList({ getLabel: row => (row.id === 'a' ? msg('telamonjs.common.yes') : row.name) })
    expect(await handle('Sim')).toBeInTheDocument()
    expect(await handle('Music')).toBeInTheDocument()
  })

  it("keeps ListPage's own bar: the status buttons, and no New when showAdd is false", async () => {
    renderList()
    await handle('Books')
    expect(screen.getByRole('button', { name: /Active/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /All/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar' })).not.toBeInTheDocument()
  })

  it('the table brings no toolbar, sort arrows nor pagination of its own', async () => {
    renderList()
    await handle('Books')
    expect(screen.queryByRole('button', { name: 'Alternar colunas visíveis' })).not.toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveClass('cursor-pointer')
    expect(screen.queryByRole('button', { name: 'Próxima página' })).not.toBeInTheDocument()
  })

  it('without `partial`, the default status filter turns dragging off', async () => {
    renderList()
    await waitFor(async () => expect(await handle('Books')).toHaveAttribute('aria-disabled', 'true'))
    expect(await handle('Books')).toHaveAttribute('title', 'Limpe os filtros para ordenar')
  })

  it('`partial`: the visible rows reorder under a filter', async () => {
    renderList({ partial: true })
    const books = await handle('Books')
    expect(books).not.toHaveAttribute('aria-disabled')
  })

  describe('with a filter of the Filters panel (activeFilters)', () => {
    const chip = (over: Partial<ActiveFilterChip> = {}): ActiveFilterChip => ({
      key: 'customer',
      label: 'Customer: Acme',
      onRemove: vi.fn(),
      ...over,
    })
    const pipeline = { key: 'pPipeline', apiKey: 'pipelineId', label: 'Pipeline: Sales' }

    it.each<[string, Parameters<typeof renderList>[0], ActiveFilterChip[]]>([
      ['a filter hides rows', {}, [chip()]],
      ['a filter on its default hides rows too', {}, [chip({ isDefault: true })]],
      ['another filter next to `within`', { within: 'pipelineId' }, [chip(pipeline), chip()]],
      ['`disabled: false` does not force it on', { disabled: false }, [chip()]],
    ])('off: %s', async (_, reorder, chips) => {
      renderList(reorder, chips)
      const books = await handle('Books')
      expect(books).toHaveAttribute('aria-disabled', 'true')
      expect(books).toHaveAttribute('title', 'Limpe os filtros para ordenar')
    })

    it.each<[string, Parameters<typeof renderList>[0], ActiveFilterChip[]]>([
      ['no filter', {}, []],
      ['the explicit "all" hides nothing', {}, [chip({ isAll: true })]],
      ['`within`, by its API key', { within: 'pipelineId' }, [chip(pipeline)]],
      ['`within`, by its URL param', { within: 'pPipeline' }, [chip(pipeline)]],
      ['`partial`', { partial: true }, [chip()]],
    ])('on: %s', async (_, reorder, chips) => {
      renderList(reorder, chips)
      expect(await handle('Books')).not.toHaveAttribute('aria-disabled')
    })
  })
})
