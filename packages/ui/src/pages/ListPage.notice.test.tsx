/** `list.notice`: between the toolbar and the list, outside what scrolls. */
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { ListNotice } from '../data/ListNotice'
import type { CrudConfig } from '../types/crud'
import { ListPage } from './ListPage'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

type Order = { id: string; number: string }

function Notice() {
  const [count] = useState(3) // hooks work: it is a component
  return <ListNotice tone='warning'>{count} orders are late</ListNotice>
}

function renderPage(list: Partial<CrudConfig<Order>['list']>, embedded = false) {
  const config: CrudConfig<Order> = {
    module: { name: 'orders', title: 'Orders', description: 'd', route: '/admin/orders' },
    list: {
      title: 'Orders',
      description: 'd',
      columns: [{ accessorKey: 'number', header: 'Number' }],
      ...list,
    },
    query: {
      queryKey: ['orders-notice', JSON.stringify(list), embedded],
      queryFn: async () => ({ data: [{ id: '1', number: 'A-1' }], total: 1, page: 1, pageSize: 10, totalPages: 1 }),
    },
    mutations: {},
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale='en' messages={telamonjsMessages.en}>
        <ListPage<Order> config={config} embedded={embedded} />
      </NextIntlClientProvider>
    </QueryClientProvider>
  )
}

const isBefore = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('ListPage list.notice', () => {
  it.each([
    ['infinite', {}, false],
    ['paginated, embedded', { infiniteScroll: false }, true],
  ] as const)('%s: after the toolbar, before the list and outside its scroll', async (_, list, embedded) => {
    const { container } = renderPage({ ...list, notice: Notice }, embedded)
    const notice = await screen.findByText('3 orders are late')
    const region = await screen.findByRole('region', { name: 'Records list' })
    expect(isBefore(container.querySelector('[data-slot="page-toolbar"]')!, notice)).toBe(true)
    expect(isBefore(notice, region)).toBe(true)
    expect(region).not.toContainElement(notice)
  })

  it('paginated: drawn above the table, which brings its own toolbar', async () => {
    renderPage({ infiniteScroll: false, notice: Notice })
    const notice = await screen.findByText('3 orders are late')
    expect(isBefore(notice, await screen.findByRole('table'))).toBe(true)
  })

  it('a notice that returns null leaves nothing in the page', async () => {
    const { container } = renderPage({ notice: () => null })
    await screen.findByRole('region', { name: 'Records list' })
    const toolbar = container.querySelector('[data-slot="page-toolbar"]')!
    expect(toolbar.nextElementSibling).toContainElement(screen.getByRole('region', { name: 'Records list' }))
  })
})
