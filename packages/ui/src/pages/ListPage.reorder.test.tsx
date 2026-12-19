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
import type { CrudConfig } from '../types/crud'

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
function renderList(reorder: Partial<NonNullable<CrudConfig<Category>['list']['reorder']>> = {}) {
  const config: CrudConfig<Category> = {
    module: { name: 'categories', title: 'Categories', route: `/admin/categories-${++n}` },
    list: {
      columns: [{ accessorKey: 'name', header: 'Name' }],
      serverSidePagination: true,
      toolbar: {
        showAdd: false,
        filters: [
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
      <ListPage<Category> config={config} />
    </QueryClientProvider>
  )
}

const handle = (name: string) => screen.findByRole('button', { name: `Mover ${name}` })

describe('ListPage reorder', () => {
  it("keeps ListPage's own bar: the status buttons, and no New when showAdd is false", async () => {
    renderList()
    await handle('Books')
    expect(screen.getByRole('button', { name: /Active/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /All/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add new item' })).not.toBeInTheDocument()
  })

  it('the table brings no toolbar, sort arrows nor pagination of its own', async () => {
    renderList()
    await handle('Books')
    expect(screen.queryByRole('button', { name: 'Toggle column visibility' })).not.toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveClass('cursor-pointer')
    expect(screen.queryByRole('button', { name: 'Next page' })).not.toBeInTheDocument()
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
})
