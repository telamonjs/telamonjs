/** `list.createLabel`: one text for the create button, wherever the list draws it. */
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { msg } from '../i18n/msg'
import type { CrudConfig } from '../types/crud'
import { ListPage } from './ListPage'

let mockIsMobile = false
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

type Order = { id: string; number: string }

function renderPage(list: Partial<CrudConfig<Order>['list']>) {
  const config: CrudConfig<Order, Order> = {
    module: { name: 'orders', title: 'Orders', description: 'd', route: '/admin/orders' },
    list: {
      title: 'Orders',
      description: 'd',
      columns: [{ accessorKey: 'number', header: 'Number' }],
      ...list,
    },
    form: { sections: [] },
    dialogs: { create: { title: 'New order' } },
    query: {
      queryKey: ['orders-create-label', String(list.infiniteScroll)],
      queryFn: async () => ({ data: [{ id: '1', number: 'A-1' }], total: 1, page: 1, pageSize: 10, totalPages: 1 }),
    },
    mutations: {},
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale='en' messages={{ ...telamonjsMessages.en, orders: { place: 'Place order' } }}>
        <ListPage<Order> config={config} />
      </NextIntlClientProvider>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  mockIsMobile = false
})

describe('ListPage list.createLabel', () => {
  it.each([
    ['infinite, desktop', undefined, false],
    ['infinite, phone', undefined, true],
    ['paginated', false, false],
  ])('%s: text and accessible name of the create button', async (_, infiniteScroll, mobile) => {
    mockIsMobile = mobile
    renderPage({ infiniteScroll, createLabel: msg('orders.place') })
    expect(await screen.findByRole('button', { name: 'Place order' })).toHaveTextContent('Place order')
  })

  it('without it, the default text stays', async () => {
    renderPage({})
    expect(await screen.findByTestId('toolbar-add-button')).toHaveTextContent('New')
  })
})
