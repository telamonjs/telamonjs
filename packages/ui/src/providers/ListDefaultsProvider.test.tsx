/** `ListDefaultsProvider`: how the tables look (`frame`, `uppercaseHeaders`, `actionsHeader`). `toolbar`: ListPage.toolbar-defaults.test; `actionsDisplay`: DataTableActions.test. */
import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from '../data/DataTable'
import { InfiniteList } from '../data/InfiniteList'
import { ListPage } from '../pages/ListPage'
import { withAppMessages } from '../test/intl'
import { ListDefaultsProvider } from './ListDefaultsProvider'

vi.unmock('../ui/table')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

type Order = { id: string; code: string }
const data: Order[] = [{ id: '1', code: 'A-1' }]
const columns = [{ accessorKey: 'code' as const, header: 'Code' }]
const show = (ui: ReactNode) => render(<>{ui}</>, { wrapper: withAppMessages({}) })

describe('frame', () => {
  const table = (frame?: boolean) => (
    <DataTable<Order, unknown>
      columns={columns}
      data={data}
      actionsConfig={{ standard: { edit: { onClick: vi.fn() } } }}
      hideToolbar
      frame={frame}
    />
  )
  const framed = () => document.querySelector('.rounded-lg.border.bg-card') !== null
  // what hides the text scrolling under the pinned actions is the color the table sits on
  const pinnedSurface = () => screen.getByRole('row', { name: /A-1/ }).lastElementChild!.className.match(/before:bg-\S+/)?.[0]

  it('is on by default, and off with frame={false}', () => {
    const { unmount } = show(table())
    expect(framed()).toBe(true)
    expect(pinnedSurface()).toBe('before:bg-card')
    unmount()
    show(table(false))
    expect(framed()).toBe(false)
    expect(pinnedSurface()).toBe('before:bg-background')
  })

  it('takes the default of the provider, under the table and the nested provider', () => {
    const { unmount } = show(
      <ListDefaultsProvider frame={false}>
        <ListDefaultsProvider toolbar={{ showCounter: false }}>{table()}</ListDefaultsProvider>
      </ListDefaultsProvider>
    )
    expect(framed()).toBe(false)
    unmount()
    show(<ListDefaultsProvider frame={false}>{table(true)}</ListDefaultsProvider>)
    expect(framed()).toBe(true)
  })

  it('list.frame reaches the paginated table of a ListPage', async () => {
    show(
      <QueryClientProvider client={new QueryClient()}>
        <ListPage<Order>
          config={{
            module: { name: 'orders', title: 'Orders', description: 'd', route: '/admin/orders' },
            list: { title: 'Orders', description: 'd', columns, infiniteScroll: false, frame: false },
            form: { sections: [] },
            query: {
              queryKey: ['orders-frame'],
              queryFn: async () => ({ data, total: 1, page: 1, pageSize: 10, totalPages: 1 }),
            },
            mutations: {},
          }}
        />
      </QueryClientProvider>
    )
    await screen.findByText('A-1')
    expect(framed()).toBe(false)
  })
})

describe('uppercaseHeaders', () => {
  const list = (
    <InfiniteList<Order>
      columns={columns}
      data={data}
      total={1}
      isLoading={false}
      isFetchingNextPage={false}
      hasNextPage={false}
      fetchNextPage={vi.fn()}
    />
  )
  const header = () => screen.getByRole('columnheader', { name: 'Code' })

  it('InfiniteList headers are uppercase by default, as written with false', () => {
    const { unmount } = show(list)
    expect(header()).toHaveClass('uppercase', 'tracking-wider')
    unmount()
    show(<ListDefaultsProvider uppercaseHeaders={false}>{list}</ListDefaultsProvider>)
    expect(header()).not.toHaveClass('uppercase')
    expect(header()).not.toHaveClass('tracking-wider')
  })
})

describe('actionsHeader', () => {
  const actionsConfig = { standard: { edit: { onClick: vi.fn() } } }
  const lists = {
    InfiniteList: (
      <InfiniteList<Order>
        columns={columns}
        data={data}
        actionsConfig={actionsConfig}
        total={1}
        isLoading={false}
        isFetchingNextPage={false}
        hasNextPage={false}
        fetchNextPage={vi.fn()}
      />
    ),
    DataTable: <DataTable<Order, unknown> columns={columns} data={data} actionsConfig={actionsConfig} hideToolbar />,
  }

  it.each(['InfiniteList', 'DataTable'] as const)('%s: the name of the actions column is read aloud only, or shown', name => {
    const label = () => screen.getByRole('columnheader', { name: 'Actions' }).querySelector('span')
    const { unmount } = show(lists[name])
    expect(label()).toHaveClass('sr-only')
    unmount()
    show(<ListDefaultsProvider actionsHeader>{lists[name]}</ListDefaultsProvider>)
    // over the actions, which sit at the right end of their cell
    expect(label()).toHaveClass('ml-auto')
    expect(label()).not.toHaveClass('sr-only')
  })
})
