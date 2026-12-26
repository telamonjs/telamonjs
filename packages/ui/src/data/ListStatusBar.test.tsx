/** What the status bar under a list shows: `list.statusBar`, over `ListDefaultsProvider statusBar`. */
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { ListPage } from '../pages/ListPage'
import { ListDefaultsProvider } from '../providers/ListDefaultsProvider'
import type { ListStatusBarConfig } from '../types/crud'
import { withAppMessages } from '../test/intl'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

type Order = { id: string; code: string }
const data: Order[] = [{ id: '1', code: 'A-1' }]
interface Options {
  own?: ListStatusBarConfig
  app?: ListStatusBarConfig
  footer?: React.ReactNode
  reorder?: boolean
}
async function show({ own, app, footer, reorder }: Options = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ListDefaultsProvider statusBar={app}>
        <ListPage<Order>
          footerContent={footer}
          config={{
            module: { name: 'orders', title: 'Orders', description: 'd', route: '/admin/orders' },
            list: {
              title: 'Orders', description: 'd', columns: [{ accessorKey: 'code', header: 'Code' }], statusBar: own,
              ...(reorder && { reorder: { onReorder: async () => {} } }),
            },
            form: { sections: [] },
            query: { queryKey: ['orders-status-bar'], queryFn: async () => ({ data, total: 1, page: 1, pageSize: 10, totalPages: 1 }) },
            mutations: {},
          }}
        />
      </ListDefaultsProvider>
    </QueryClientProvider>,
    { wrapper: withAppMessages({}) }
  )
  await screen.findByText(/1 result/)
}
const count = () => screen.queryByText('1 of 1 item')
const allLoaded = () => screen.queryByText('All items loaded')
const footer = <b>Total 10.00</b>

describe('list.statusBar', () => {
  it('shows the count and "all loaded" by default, with nothing between it and footerContent', async () => {
    await show({ footer })
    expect(count()).toBeInTheDocument()
    expect(allLoaded()).toBeInTheDocument()
    expect(screen.getByText('Total 10.00').previousElementSibling).toBe(count())
  })

  it('hides each of them; with nothing left there is no bar', async () => {
    await show({ own: { count: false, allLoaded: false } })
    expect(count()).toBeNull()
    expect(allLoaded()).toBeNull()
    expect(document.querySelector('.border-t.bg-muted\\/30')).toBeNull()
  })

  it('hides the count and keeps footerContent', async () => {
    await show({ own: { count: false, separator: true }, footer })
    expect(count()).toBeNull()
    expect(screen.getByText('Total 10.00').parentElement).not.toHaveClass('empty:hidden')
  })

  it("the list's own wins over the app's, field by field, `true` included", async () => {
    await show({ own: { count: true }, app: { count: false, allLoaded: false } })
    expect(count()).toBeInTheDocument()
    expect(allLoaded()).toBeNull()
  })

  it('`separator` puts a line before footerContent, and none without it', async () => {
    await show({ app: { separator: true }, footer })
    expect(screen.getByText('Total 10.00').parentElement).toHaveClass('before:w-px', 'empty:hidden')
  })

  it('reaches the bar of a reorderable list too', async () => {
    await show({ own: { count: false, separator: true }, footer, reorder: true })
    expect(count()).toBeNull()
    expect(screen.getByText('Total 10.00')).toBeInTheDocument()
  })
})
