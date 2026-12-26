/** `toolbar.showColumns`: the column chooser of an infinite list, on the same state as the paginated table's. */
import type { ReactNode } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { axe } from 'vitest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { ListDefaultsProvider } from '../providers/ListDefaultsProvider'
import { useDataTableStore } from '../stores/datatable-store'
import type { CrudConfig, ListConfig, ToolbarConfig } from '../types/crud'
import { ListPage } from './ListPage'

vi.unmock('../ui/button')
vi.unmock('../ui/table')
vi.unmock('../ui/checkbox')
vi.unmock('../ui/popover')
let phone = false
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => phone }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () => Array.from({ length: count }, (_, i) => ({ index: i, start: i * 36, end: (i + 1) * 36, size: 36, key: i })),
    getTotalSize: () => count * 36,
    measureElement: () => {},
  }),
}))
const exportToCSV = vi.fn()
vi.mock('../data/exportUtils', () => ({
  exportToCSV: (...args: unknown[]) => exportToCSV(...args),
  exportToExcel: vi.fn(),
  exportToPDF: vi.fn(),
}))

type Order = { id: string; number: string; customer: { name: string }; total: string }
const data: Order[] = [{ id: '1', number: 'A-1', customer: { name: 'Acme' }, total: '10.00' }]
const config = (toolbar?: ToolbarConfig, list?: Partial<ListConfig<Order>>): CrudConfig<Order, Order> => ({
  module: { name: 'orders', title: 'Orders', description: 'd', route: '/admin/orders' },
  list: {
    title: 'Orders',
    description: 'd',
    columns: [
      { accessorKey: 'number', header: 'Number', enableHiding: false },
      { accessorKey: 'customer.name', header: 'Customer' },
      { accessorKey: 'total', header: 'Total' },
      { id: 'taxId', header: 'Tax id', accessorFn: () => '123', meta: { exportOnly: true } },
    ],
    enableExport: true,
    exportFormats: ['csv'],
    enableBulkActions: true,
    toolbar,
    ...list,
  },
  form: { sections: [] },
  actionsConfig: { standard: { edit: { handler: vi.fn() } } },
  query: { queryKey: ['orders-columns'], queryFn: async () => ({ data, total: 1, page: 1, pageSize: 10, totalPages: 1 }) },
  mutations: {},
})
async function show(toolbar?: ToolbarConfig, list?: Partial<ListConfig<Order>>, wrap: (node: ReactNode) => ReactNode = node => node) {
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale='en' messages={telamonjsMessages.en}>
        {wrap(<ListPage<Order> enableBulkActions bulkActions={[{ id: 'a', label: 'Archive', handler: async () => {} }]} config={config(toolbar, list)} />)}
      </NextIntlClientProvider>
    </QueryClientProvider>
  )
  await screen.findByText('A-1')
  return view
}
const chooser = () => screen.getByRole('button', { name: 'Columns' })
const choose = async (name: string) => {
  if (!screen.queryByRole('checkbox', { name })) await userEvent.click(chooser())
  await userEvent.click(await screen.findByRole('checkbox', { name }))
}
const headers = () => screen.getAllByRole('columnheader').map(h => h.textContent)

beforeEach(() => {
  phone = false
  exportToCSV.mockClear()
  useDataTableStore.setState({ tables: {} })
})

describe('toolbar.showColumns', () => {
  it('is off by default', async () => {
    await show()
    expect(screen.queryByRole('button', { name: 'Columns' })).toBeNull()
  })

  it('hides a column and brings it back; the choice stays with the table when the list mounts again', async () => {
    const { unmount } = await show({ showColumns: true })
    await choose('Customer')
    expect(screen.queryByRole('columnheader', { name: /Customer/ })).toBeNull()
    expect(screen.queryByText('Acme')).toBeNull()
    unmount()
    await show({ showColumns: true })
    expect(screen.queryByText('Acme')).toBeNull()
    await choose('Customer')
    expect(screen.getByText('Acme')).toBeInTheDocument()
  })

  it('offers no column that cannot hide: selection, actions, `enableHiding: false`, `exportOnly`', async () => {
    await show({ showColumns: true })
    const before = headers().length
    await userEvent.click(chooser())
    const panel = await screen.findByRole('dialog')
    expect(within(panel).getAllByRole('checkbox').map(c => (c as HTMLInputElement).labels?.[0]?.textContent)).toEqual(['Customer', 'Total'])
    expect((await axe(panel, { rules: { 'aria-dialog-name': { enabled: true } } })).violations).toEqual([])
    await choose('Customer')
    await choose('Total')
    expect(headers()).toHaveLength(before - 2)
    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument()
  })

  it('a hidden column is out of the export, an `exportOnly` one is not', async () => {
    await show({ showColumns: true })
    await choose('Customer')
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByTestId('export-menu-trigger'))
    await userEvent.click(await screen.findByText('CSV (.csv)'))
    await userEvent.click(await screen.findByText('Export all'))
    await waitFor(() => expect(exportToCSV).toHaveBeenCalled())
    expect((exportToCSV.mock.lastCall![1] as { header: string }[]).map(c => c.header)).toEqual(['Number', 'Total', 'Tax id'])
  })

  it('and out of the cards of a phone', async () => {
    phone = true
    await show({ showColumns: true }, { mobile: 'cards' })
    const card = screen.getByTestId('infinite-list-card')
    expect(card).toHaveTextContent('Acme')
    await choose('Customer')
    expect(card).not.toHaveTextContent('Acme')
    expect(card).toHaveTextContent('A-1')
  })

  it('works for a reorderable list, and as a default of the app', async () => {
    await show(undefined, { reorder: { onReorder: async () => {} } }, node => (
      <ListDefaultsProvider toolbar={{ showColumns: true }}>{node}</ListDefaultsProvider>
    ))
    await choose('Total')
    expect(screen.queryByText('10.00')).toBeNull()
  })
})
