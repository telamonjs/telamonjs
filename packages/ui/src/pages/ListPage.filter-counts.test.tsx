import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ListQueryParams } from '../types/pagination'
import { describe, it, expect, vi, beforeEach, beforeAll, afterAll } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import type { CrudConfig } from '../types/crud'

// Avoid loading @telamonjs/logger (published dist breaks Node ESM resolution)
vi.mock('../utils/logger', () => {
  const noop = () => undefined
  const mockLogger: Record<string, unknown> = {
    debug: noop,
    info: noop,
    warn: noop,
    error: noop,
    fatal: noop,
  }
  mockLogger.child = () => mockLogger
  mockLogger.withUser = () => mockLogger
  return {
    logger: mockLogger,
    withComponent: () => mockLogger,
    withUser: () => mockLogger,
    withRoute: () => mockLogger,
    log: mockLogger,
  }
})

let currentSearch = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/users',
  useSearchParams: () => new URLSearchParams(currentSearch),
}))

vi.mock('../data/DataTable', () => ({
  DataTable: () => <div data-testid='datatable-mock' />,
}))


// jsdom has no layout → offsetParent is always null. Emulate visibility so
// useDialogUrlSync's gate can be exercised: an element is "visible" unless it
// (or an ancestor) has inline `display: none` (how keep-alive tabs hide content).
let originalOffsetParent: PropertyDescriptor | undefined
beforeAll(() => {
  originalOffsetParent = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'offsetParent'
  )
  Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
    configurable: true,
    get(this: HTMLElement) {
      let el: HTMLElement | null = this
      while (el) {
        if (el.style?.display === 'none') return null
        el = el.parentElement
      }
      return document.body
    },
  })
})
afterAll(() => {
  if (originalOffsetParent) {
    Object.defineProperty(
      HTMLElement.prototype,
      'offsetParent',
      originalOffsetParent
    )
  }
})

interface Order {
  id: string
  code: string
}

function renderList(counts: (params: ListQueryParams) => Promise<Record<string, number>>, extra?: { ownCount?: number }) {
  const config: CrudConfig<Order> = {
    module: { name: 'orders', title: 'Orders', description: '', route: '/admin/orders-counts' },
    list: {
      title: 'Orders',
      description: '',
      columns: [{ accessorKey: 'code', header: 'Code' }],
      toolbar: {
        filters: [
          {
            key: 'status',
            label: 'Status',
            allValue: 'all',
            showAll: true,
            counts,
            options: [
              { value: 'OPEN', label: 'Open' },
              { value: 'CLOSED', label: 'Closed', count: extra?.ownCount },
              { value: 'all', label: 'All' },
            ],
          },
          {
            key: 'channel',
            label: 'Channel',
            options: [
              { value: 'any', label: 'Any' },
              { value: 'WEB', label: 'Web' },
            ],
            allValue: 'any',
          },
        ],
      },
    },
    query: {
      queryKey: ['orders-counts'],
      queryFn: vi.fn().mockResolvedValue({ data: [], total: 0, page: 1, totalPages: 0 }),
    },
    mutations: {},
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ListPage<Order> config={config} />
    </QueryClientProvider>
  )
}

describe('ListPage - toolbar filter counts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentSearch = ''
  })

  describe('Rendering', () => {
    it('shows each button its count and "All" the sum', async () => {
      renderList(async () => ({ OPEN: 3, CLOSED: 4 }))
      expect(await screen.findByTestId('filter-count-OPEN')).toHaveTextContent('3')
      expect(screen.getByTestId('filter-count-CLOSED')).toHaveTextContent('4')
      expect(screen.getByTestId('filter-count-all')).toHaveTextContent('7')
    })

    it('"All" takes its own key of the answer when given (statuses that overlap), not the sum', async () => {
      renderList(async () => ({ all: 5, OPEN: 3, CLOSED: 4 }))
      expect(await screen.findByTestId('filter-count-OPEN')).toHaveTextContent('3')
      expect(screen.getByTestId('filter-count-all')).toHaveTextContent('5')
    })

    it("a value missing from the answer counts 0; an option's own count wins", async () => {
      renderList(async () => ({ OPEN: 2 }), { ownCount: 9 })
      expect(await screen.findByTestId('filter-count-OPEN')).toHaveTextContent('2')
      expect(screen.getByTestId('filter-count-CLOSED')).toHaveTextContent('9')
    })
  })

  describe('State Management', () => {
    it("is called with the list's filters minus its own key, and again when another filter changes", async () => {
      const user = userEvent.setup()
      const counts = vi.fn(async () => ({ OPEN: 1 }))
      renderList(counts)
      await screen.findByTestId('filter-count-OPEN')
      expect(counts).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, filters: undefined }))

      await user.click(screen.getByTestId('filter-button-OPEN'))
      await user.click(screen.getByTestId('filter-button-WEB'))
      await waitFor(() =>
        expect(counts).toHaveBeenLastCalledWith(expect.objectContaining({ filters: { channel: 'WEB' } }))
      )
    })
  })
})
