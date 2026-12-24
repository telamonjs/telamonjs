import { useSyncExternalStore } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import type { CrudConfig } from '../types/crud'
import { createPaginatedResponse } from '../types/pagination'

vi.unmock('../ui/dialog')
vi.unmock('../ui/button')
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => false }))

// A router whose searchParams follow push/replace
const url = vi.hoisted(() => ({ search: '', listeners: new Set<() => void>() }))
const go = (href: string) => {
  url.search = href.split('?')[1] ?? ''
  url.listeners.forEach(l => l())
}
const push = vi.fn(go)
const replace = vi.fn(go)
const router = { push, replace, refresh: vi.fn() }
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/orders',
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        l => {
          url.listeners.add(l)
          return () => url.listeners.delete(l)
        },
        () => url.search
      )
    ),
}))

interface Order {
  id: string
  code: string
}
let listProps: Record<string, any> = {}
vi.mock('../data/InfiniteList', () => ({
  InfiniteList: (props: Record<string, unknown>) => {
    listProps = props
    return null
  },
}))

const order = (n: number): Order => ({ id: String(n), code: `Order ${n}` })
const queryFn = vi.fn(async ({ page }: { page: number }) =>
  createPaginatedResponse([order(page * 2 - 1), order(page * 2)], 4, page, 2)
)

async function open(navigation = true) {
  const config: CrudConfig<Order> = {
    module: { name: 'orders', title: 'Orders', route: '/orders' },
    list: { columns: [{ accessorKey: 'code', header: 'Code' }], pageSize: 2 },
    query: { queryKey: ['orders-nav'], queryFn },
    mutations: {
      create: { mutationFn: vi.fn() },
      update: { mutationFn: vi.fn() },
      delete: { mutationFn: vi.fn() },
      getForView: async id => order(Number(id)),
    },
    dialogs: {
      view: { title: o => o.code, urlParam: 'view', navigation, renderContent: o => o.code },
    },
  }
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ListPage<Order> config={config} />
    </QueryClientProvider>
  )
  await waitFor(() => expect(listProps.data).toHaveLength(2))
}
const view = (n: number) =>
  act(async () => {
    await listProps.actionsConfig.standard.view.handler(order(n))
  })
const title = (name: string) => screen.findByRole('dialog', { name })
const next = () => screen.getByRole('button', { name: 'Próximo registro' })

beforeEach(() => {
  url.search = ''
  listProps = {}
  vi.clearAllMocks()
})

describe('ListPage dialogs.view.navigation', () => {
  it('is off by default', async () => {
    await open(false)
    await view(1)
    await title('Order 1')
    expect(screen.queryByRole('button', { name: 'Próximo registro' })).toBeNull()
  })

  it('opens with push and walks with replace, so Back leaves the dialog', async () => {
    await open()
    await view(1)
    await title('Order 1')
    expect(push).toHaveBeenCalledTimes(1)
    fireEvent.click(next())
    await title('Order 2')
    await waitFor(() => expect(url.search).toBe('view=2'))
    expect(push).toHaveBeenCalledTimes(1)
    expect(replace).toHaveBeenCalledTimes(1)
  })

  it('loads the next page at the last loaded row, and stops at the end of the list', async () => {
    await open()
    await view(2)
    await title('Order 2')
    fireEvent.click(next())
    await title('Order 3')
    expect(queryFn).toHaveBeenCalledTimes(2)
    fireEvent.click(next())
    await title('Order 4')
    expect(next()).toHaveAttribute('aria-disabled', 'true')
  })

  it('stays on the record when the next page fails, and can try again', async () => {
    await open()
    await view(2)
    await title('Order 2')
    queryFn.mockRejectedValueOnce(new Error('Offline'))
    fireEvent.click(next())
    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2))
    // a later refresh that brings the row must not move the reader
    await waitFor(() => expect(listProps.isFetchingNextPage).toBe(false))
    await act(async () => listProps.fetchNextPage())
    await waitFor(() => expect(listProps.data).toHaveLength(4))
    expect(await title('Order 2')).toBeInTheDocument()
    fireEvent.click(next())
    await title('Order 3')
  })

  it('hides the buttons for a record outside the loaded rows', async () => {
    // jsdom has no layout: the URL only opens a dialog of a visible list
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
    url.search = 'view=9'
    await open()
    await title('Order 9')
    expect(screen.queryByRole('button', { name: 'Próximo registro' })).toBeNull()
  })
})
