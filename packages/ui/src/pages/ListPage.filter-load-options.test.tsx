import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import type { CrudConfig, ToolbarFilterConfig, ToolbarFilterOption } from '../types/crud'

vi.unmock('../ui/popover')
vi.unmock('../ui/input')

let currentSearch = ''
const replace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(currentSearch),
}))

interface Order {
  id: string
  code: string
}

const CLIENTS: ToolbarFilterOption[] = [
  { value: '7', label: 'Acme' },
  { value: '8', label: 'Bétula' },
]
const many = Array.from({ length: 11 }, (_, i) => ({ value: `c${i}`, label: `Client ${i}` }))

const queryFn = vi.fn()

function renderList(filter: Partial<ToolbarFilterConfig>) {
  const configOf = (queryKey: string[]): CrudConfig<Order> => ({
    module: { name: 'orders', title: 'Orders', description: '', route: '/admin/orders-load-options' },
    list: {
      title: 'Orders',
      description: '',
      columns: [{ accessorKey: 'code', header: 'Code' }],
      toolbar: { filters: [{ key: 'client', label: 'Client', displayMode: 'select', options: [], ...filter }] },
    },
    query: { queryKey, queryFn, staleTime: 0 },
    mutations: {},
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const list = (...panel: string[]) => (
    <QueryClientProvider client={queryClient}>
      <ListPage<Order> config={configOf(['orders-load-options', ...panel])} urlSync urlFilters={{ client: 'string' }} />
    </QueryClientProvider>
  )
  const { rerender } = render(list())
  /** Another filter of the page, which its `query.queryKey` carries */
  return { filterBy: (panel: string) => rerender(list(panel)) }
}

const trigger = () => screen.getByTestId('filter-select-trigger-client')

describe('ListPage - toolbar filter with loadOptions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentSearch = ''
    queryFn.mockResolvedValue({ data: [], total: 0, page: 1, totalPages: 0 })
  })

  describe('Rendering', () => {
    it('loads on the first opening only, after the fixed options', async () => {
      const user = userEvent.setup()
      const loadOptions = vi.fn(async () => CLIENTS)
      renderList({ loadOptions, options: [{ value: 'all', label: 'All clients' }] })
      expect(trigger()).toHaveTextContent('All clients')
      expect(loadOptions).not.toHaveBeenCalled()

      await user.click(trigger())
      expect(await screen.findByTestId('filter-select-option-7')).toHaveTextContent('Acme')
      expect(screen.getAllByTestId(/^filter-select-option-/).map(o => o.textContent)).toEqual([
        'All clients',
        'Acme',
        'Bétula',
      ])
      await user.keyboard('{Escape}')
      await user.click(trigger())
      await screen.findByTestId('filter-select-option-7')
      expect(loadOptions).toHaveBeenCalledTimes(1)
    })

    it('has a neutral option of its own with `options: []`', async () => {
      const user = userEvent.setup()
      renderList({ loadOptions: async () => CLIENTS })
      expect(trigger()).toHaveTextContent('Client:Todos')
      await user.click(trigger())
      await user.click(await screen.findByTestId('filter-select-option-8'))
      expect(trigger()).toHaveTextContent('Bétula')
      await waitFor(() => expect(queryFn.mock.lastCall![0].filters).toEqual({ client: '8' }))

      await user.click(trigger())
      await user.click(screen.getAllByTestId(/^filter-select-option-/)[0])
      expect(trigger()).toHaveTextContent('Todos')
      await waitFor(() => expect(queryFn.mock.lastCall![0].filters ?? {}).toEqual({}))
    })
  })

  describe('State Management', () => {
    it('a value from the URL reads as the neutral wording until its label arrives, and stays applied', async () => {
      currentSearch = 'client=7'
      let arrive = (_: ToolbarFilterOption[]) => {}
      renderList({
        loadOptions: () => new Promise(resolve => (arrive = resolve)),
        options: [{ value: 'all', label: 'All clients' }],
      })
      await waitFor(() => expect(queryFn).toHaveBeenCalled())
      expect(trigger()).toHaveTextContent('All clients')
      expect(trigger()).not.toHaveTextContent('7')
      expect(screen.getByRole('button', { name: 'Client: All clients' })).toHaveAttribute('aria-busy', 'true')

      arrive(CLIENTS)
      await waitFor(() => expect(trigger()).toHaveTextContent('Acme'))
      expect(screen.getByRole('button', { name: 'Client: Acme' })).not.toHaveAttribute('aria-busy')
      expect(queryFn.mock.calls.every(([params]) => params.filters.client === '7')).toBe(true)
      expect(replace.mock.calls.every(([url]) => String(url).includes('client=7'))).toBe(true)
    })

    it('keeps its label while the options load again under a new key of the list', async () => {
      currentSearch = 'client=7'
      const loadOptions = vi.fn().mockResolvedValueOnce(CLIENTS).mockReturnValue(new Promise(() => {}))
      const { filterBy } = renderList({ loadOptions })
      await waitFor(() => expect(trigger()).toHaveTextContent('Acme'))
      filterBy('due')
      await waitFor(() => expect(loadOptions).toHaveBeenCalledTimes(2))
      expect(trigger()).toHaveTextContent('Acme')
    })

    it('says that it failed, and tries again', async () => {
      const user = userEvent.setup()
      const loadOptions = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(CLIENTS)
      renderList({ loadOptions })
      await user.click(trigger())
      expect(await screen.findByRole('alert')).toHaveTextContent('Erro ao carregar opções')
      await user.click(screen.getByTestId('filter-select-retry'))
      expect(await screen.findByTestId('filter-select-option-7')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('has a search field past 10 options, accents and case ignored', async () => {
      const user = userEvent.setup()
      renderList({ loadOptions: async () => [...many, { value: 'b', label: 'Bétula' }] })
      await user.click(trigger())
      await user.type(await screen.findByTestId('filter-select-search'), 'BETU')
      expect(screen.getAllByTestId(/^filter-select-option-/).map(o => o.textContent)).toEqual(['Bétula'])
      await user.type(screen.getByTestId('filter-select-search'), 'zz')
      expect(screen.getByText('Nenhuma opção encontrada.')).toBeInTheDocument()

      // the next opening starts whole
      await user.keyboard('{Escape}')
      await user.click(trigger())
      expect(await screen.findByTestId('filter-select-option-c0')).toBeInTheDocument()
    })

    it('has none for a short list', async () => {
      const user = userEvent.setup()
      renderList({ loadOptions: async () => CLIENTS })
      await user.click(trigger())
      await screen.findByTestId('filter-select-option-7')
      expect(screen.queryByTestId('filter-select-search')).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('is ignored, and said in development, on a filter of buttons', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const loadOptions = vi.fn(async () => CLIENTS)
      renderList({ loadOptions, displayMode: 'buttons', options: [{ value: 'all', label: 'All' }, { value: 'x', label: 'X' }] })
      expect(screen.getByTestId('filter-button-x')).toBeInTheDocument()
      expect(loadOptions).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('loadOptions'))
      warn.mockRestore()
    })
  })
})
