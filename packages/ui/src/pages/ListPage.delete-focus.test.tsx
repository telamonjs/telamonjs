/** Where the focus goes after a row is deleted from its own dialog: the list, never `<body>`. */
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import type { CrudConfig } from '../types/crud'

vi.unmock('../ui/dialog')
vi.unmock('../ui/alert-dialog')
vi.unmock('../ui/dropdown-menu')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(),
}))
// jsdom has no layout: the virtualizer would draw no row
vi.mock('@tanstack/react-virtual', async original => ({
  ...(await original<object>()),
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () => Array.from({ length: count }, (_, index) => ({ index, key: index, start: index * 40, end: index * 40 + 40, size: 40 })),
    getTotalSize: () => count * 40,
    measureElement: () => undefined,
    scrollToIndex: () => undefined,
  }),
}))

interface Order { id: string; code: string }
let rows: Order[] = []

const config = (infiniteScroll: boolean): CrudConfig<Order> => ({
  module: { name: `orders-${infiniteScroll}`, title: 'Orders', route: '/orders' },
  list: { columns: [{ accessorKey: 'code', header: 'Code' }], infiniteScroll },
  query: {
    queryKey: ['orders', infiniteScroll],
    queryFn: async () => ({ data: rows, total: rows.length, page: 1, totalPages: 1 }),
  },
  mutations: {
    getForView: async id => rows.find(r => r.id === id)!,
    delete: {
      mutationFn: async ({ id }) => {
        rows = rows.filter(r => r.id !== id)
        return { success: true }
      },
    },
  },
  dialogs: { view: { title: 'Order', renderContent: o => <p>{o.code}</p> } },
  actionsConfig: { standard: { view: true, delete: true } },
})

beforeEach(() => {
  rows = [{ id: '1', code: 'ORD-1' }, { id: '2', code: 'ORD-2' }]
})

describe.each([['infinite', true], ['paginated', false]])('%s list', (_, infinite) => {
  const setup = async () => {
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ListPage config={config(infinite)} />
      </QueryClientProvider>
    )
    await screen.findByText('ORD-1')
    return user
  }
  const press = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    act(() => screen.getAllByRole('button', { name })[0]!.focus())
    await user.keyboard('{Enter}')
  }
  const confirm = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click((await screen.findByRole('alertdialog')).querySelector('button:last-child')!)
    await waitFor(() => expect(screen.queryByText('ORD-1')).not.toBeInTheDocument())
    await act(() => new Promise(r => setTimeout(r, 50)))
    expect(screen.getByRole('region', { name: 'Lista de registros' })).toHaveFocus()
  }

  it('keeps the focus after a row is deleted from its dialog', async () => {
    const user = await setup()
    await press(user, 'Visualizar')
    await user.click(await screen.findByTestId('view-dialog-delete-button'))
    await confirm(user)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the focus after a row is deleted with its own button', async () => {
    const user = await setup()
    await press(user, 'Excluir')
    await confirm(user)
  })
})
