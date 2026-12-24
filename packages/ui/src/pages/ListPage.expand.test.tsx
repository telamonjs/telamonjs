/** `list.expand` in a ListPage: the arrow is named by the record, the row keeps its own name. */
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { withAppMessages } from '../test/intl'
import type { ListConfig } from '../types/crud'
import { ListPage } from './ListPage'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

type Order = { id: string; number: string; name: string }

async function renderList(list: Partial<ListConfig<Order>>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const Intl = withAppMessages({})
  render(
    <QueryClientProvider client={client}>
      <Intl>
        <ListPage<Order>
          config={{
            module: { name: 'orders', title: 'Orders', description: 'd', route: '/admin/orders' },
            list: {
              title: 'Orders',
              description: 'd',
              columns: [{ accessorKey: 'number', header: 'Number' }],
              infiniteScroll: false,
              expand: { render: () => 'items' },
              ...list,
            },
            form: { sections: [] },
            dialogs: { view: { title: (order: Order) => `Order ${order.number}`, sections: [] } },
            query: {
              queryKey: ['orders-expand'],
              queryFn: async () => ({
                data: [{ id: '1', number: 'A-1', name: 'Acme' }],
                total: 1,
                page: 1,
                pageSize: 10,
                totalPages: 1,
              }),
            },
            mutations: {},
          }}
        />
      </Intl>
    </QueryClientProvider>
  )
  const arrow = await screen.findByRole('button', { name: /^Details/ })
  return { arrow: arrow.getAttribute('aria-label'), row: arrow.closest('tr')!.getAttribute('aria-label') }
}

describe('ListPage expand', () => {
  it('names the arrow by the view title', async () => {
    expect(await renderList({})).toEqual({ arrow: 'Details: Order A-1', row: 'Open Order A-1' })
  })

  it('also when the row does something else, whose name does not change', async () => {
    expect(await renderList({ onRowClick: vi.fn() })).toEqual({ arrow: 'Details: Order A-1', row: null })
  })

  it('expand.rowLabel wins', async () => {
    const { arrow } = await renderList({ expand: { render: () => 'items', rowLabel: order => order.number } })
    expect(arrow).toBe('Details: A-1')
  })
})
