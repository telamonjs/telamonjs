/** `ListDefaultsProvider toolbar`: how every list's toolbar looks, under the list's own config. */
import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { ListDefaultsProvider } from '../providers/ListDefaultsProvider'
import type { CrudConfig, ToolbarConfig } from '../types/crud'
import { ListPage } from './ListPage'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

type Order = { id: string; number: string }

const config = (toolbar?: ToolbarConfig): CrudConfig<Order, Order> => ({
  module: { name: 'orders', title: 'Orders', description: 'd', route: '/admin/orders' },
  list: {
    title: 'Orders',
    description: 'd',
    columns: [{ accessorKey: 'number', header: 'Number' }],
    enableExport: true,
    toolbar,
  },
  form: { sections: [] },
  dialogs: { create: { title: 'New order' } },
  query: {
    queryKey: ['orders-toolbar-defaults'],
    queryFn: async () => ({ data: [{ id: '1', number: 'A-1' }], total: 1, page: 1, pageSize: 10, totalPages: 1 }),
  },
  mutations: {},
})

async function renderList(toolbar: ToolbarConfig | undefined, wrap: (list: ReactNode) => ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale='en' messages={telamonjsMessages.en}>
        {wrap(<ListPage<Order> config={config(toolbar)} />)}
      </NextIntlClientProvider>
    </QueryClientProvider>
  )
  await screen.findByRole('region', { name: 'Records list' })
  return view
}

const add = () => screen.getByTestId('toolbar-add-button')
const comesAfter = (a: Element, b: Element) =>
  Boolean(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('ListDefaultsProvider toolbar', () => {
  it('applies to a list that says nothing, its other toolbar options kept', async () => {
    await renderList({ showSearch: false }, list => (
      <ListDefaultsProvider toolbar={{ actionsMenu: true, addPosition: 'end', showCounter: false }}>
        {list}
      </ListDefaultsProvider>
    ))
    expect(comesAfter(add(), screen.getByTestId('list-actions-menu'))).toBe(true)
    expect(screen.queryByText('1 result')).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Search...')).not.toBeInTheDocument()
  })

  it("the list's own config wins, field by field, `false` included", async () => {
    await renderList({ actionsMenu: false, showCounter: true }, list => (
      <ListDefaultsProvider toolbar={{ actionsMenu: true, showCounter: false, addPosition: 'end' }}>
        {list}
      </ListDefaultsProvider>
    ))
    expect(screen.queryByTestId('list-actions-menu')).not.toBeInTheDocument()
    expect(screen.getByText('1 result')).toBeInTheDocument()
    expect(comesAfter(add(), screen.getByRole('button', { name: 'Refresh' }))).toBe(true)
  })

  it("addPosition 'start' brings one list back; an undefined field keeps the app's default", async () => {
    await renderList({ addPosition: 'start', showCounter: undefined }, list => (
      <ListDefaultsProvider toolbar={{ addPosition: 'end', showCounter: false }}>{list}</ListDefaultsProvider>
    ))
    expect(comesAfter(screen.getByRole('button', { name: 'Refresh' }), add())).toBe(true)
    expect(screen.queryByText('1 result')).not.toBeInTheDocument()
  })

  it('a nested provider for the row actions keeps the outer toolbar', async () => {
    await renderList(undefined, list => (
      <ListDefaultsProvider toolbar={{ actionsMenu: true }}>
        <ListDefaultsProvider actionsDisplay={{ mode: 'dropdown' }}>{list}</ListDefaultsProvider>
      </ListDefaultsProvider>
    ))
    expect(screen.getByTestId('list-actions-menu')).toBeInTheDocument()
  })

  it('without a provider the create button stays before refresh', async () => {
    await renderList(undefined, list => list)
    expect(comesAfter(screen.getByRole('button', { name: 'Refresh' }), add())).toBe(true)
  })

  it('search.width: the default stays, the app sets one for every list and a list goes back', async () => {
    const box = () => screen.getByPlaceholderText('Search...').parentElement!
    const { unmount } = await renderList(undefined, list => list)
    expect(box()).toHaveClass('md:w-64')
    unmount()
    const wide = await renderList(undefined, list => (
      <ListDefaultsProvider toolbar={{ search: { width: 'lg' } }}>{list}</ListDefaultsProvider>
    ))
    // gives its extra width back before anything else in the row collapses
    expect(box()).toHaveClass('md:w-96', 'md:!min-w-64', 'md:!shrink')
    wide.unmount()
    await renderList({ search: { width: 'md' } }, list => (
      <ListDefaultsProvider toolbar={{ search: { width: 'fill' } }}>{list}</ListDefaultsProvider>
    ))
    expect(box()).toHaveClass('md:w-64')
    expect(box()).not.toHaveClass('md:grow')
  })

  it('filterSeparators and filterIcon: off for the app, back for a list', async () => {
    const filter = (key: string) => ({ key, label: key, displayMode: 'select' as const, options: [{ value: '', label: 'All' }, { value: 'a', label: 'A' }] })
    const filters = [filter('client'), filter('unit')]
    const lines = () => document.querySelectorAll('[data-slot=page-toolbar] .w-px').length
    const funnels = () => document.querySelectorAll('[data-slot=page-toolbar] [data-icon=Filter]').length
    const plain = (list: ReactNode) => (
      <ListDefaultsProvider toolbar={{ filterSeparators: false, filterIcon: false }}>{list}</ListDefaultsProvider>
    )
    const { unmount } = await renderList({ filters }, list => list)
    expect([lines(), funnels()]).toEqual([1, 2])
    unmount()
    const off = await renderList({ filters }, plain)
    expect([lines(), funnels()]).toEqual([0, 0])
    off.unmount()
    await renderList({ filters, filterSeparators: true, filterIcon: true }, plain)
    expect([lines(), funnels()]).toEqual([1, 2])
  })

  it("search.width 'sm', and `search` merges field by field", async () => {
    const box = () => screen.getByPlaceholderText('Search...').parentElement!
    const small = (list: ReactNode) => <ListDefaultsProvider toolbar={{ search: { width: 'sm' } }}>{list}</ListDefaultsProvider>
    // a list that has a `search` but says no width keeps the app's
    for (const search of [undefined, {}, { width: undefined }]) {
      const { unmount } = await renderList({ search }, small)
      expect(box()).toHaveClass('md:w-52')
      unmount()
    }
    const own = await renderList({ search: { width: 'lg' } }, small)
    expect(box()).toHaveClass('md:w-96')
    own.unmount()
    await renderList({ search: { width: 'sm' } }, list => (
      <ListDefaultsProvider toolbar={{ search: {} }}>{list}</ListDefaultsProvider>
    ))
    expect(box()).toHaveClass('md:w-52')
  })

  it("search.width 'fill' takes the free space of the row, without the spacer", async () => {
    await renderList({ search: { width: 'fill' } }, list => list)
    expect(screen.getByPlaceholderText('Search...').parentElement).toHaveClass('md:grow')
    expect(document.querySelector('[data-slot=page-toolbar] .flex-1')).toBeNull()
  })
})
