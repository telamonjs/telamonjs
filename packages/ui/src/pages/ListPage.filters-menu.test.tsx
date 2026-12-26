/** `toolbar.filtersMenu`: on a phone one "Filters" button holds every filter, with "Clear" and "Show N" under them. */
import { useState, type ReactNode } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { axe } from 'vitest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { ListDefaultsProvider } from '../providers/ListDefaultsProvider'
import type { CrudConfig, ToolbarConfig } from '../types/crud'
import { ListPage } from './ListPage'

vi.unmock('../ui/button')
vi.unmock('../ui/input')
vi.unmock('../ui/popover')
let phone = true
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => phone }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

type Order = { id: string; number: string; status: string }
const all: Order[] = ['open', 'open', 'open', 'paid', 'late'].map((status, i) => ({ id: String(i), number: `A-${i}`, status }))
const queryFn = vi.fn(async ({ filters: { status, customer } = {} }: { filters?: Record<string, unknown> }) => {
  const data = all.filter(o => (!status || o.status === status) && (!customer || o.number.endsWith(String(customer))))
  return { data, total: data.length, page: 1, pageSize: 10, totalPages: 1 }
})
const onClear = vi.fn()

const config = (toolbar: ToolbarConfig, customer: string): CrudConfig<Order, Order> => ({
  module: { name: 'orders', title: 'Orders', description: 'd', route: '/admin/orders' },
  list: {
    title: 'Orders',
    description: 'd',
    columns: [{ accessorKey: 'number', header: 'Number' }],
    toolbar: {
      ...toolbar,
      filters: [
        {
          key: 'status',
          label: 'Status',
          options: [
            { value: 'all', label: 'All' },
            { value: 'open', label: 'Open', count: 3 },
            { value: 'paid', label: 'Paid', count: 1 },
            { value: 'late', label: 'Late', count: 1, more: true },
          ],
        },
      ],
    },
  },
  form: { sections: [] },
  query: { queryKey: ['orders-filters-menu', customer], queryFn: ({ filters }) => queryFn({ filters: { ...filters, customer } }) as never },
  mutations: {},
})

/** A field of the app's own panel that says its value on blur, as the text filters of `useUrlFilters` do */
function Panel({ onCommit }: { onCommit: (value: string) => void }) {
  return <label>Customer <input onBlur={e => onCommit(e.target.value)} /></label>
}
function List({ toolbar }: { toolbar: ToolbarConfig }) {
  const [customer, setCustomer] = useState('')
  return (
    <ListPage<Order>
      config={config(toolbar, customer)}
      filtersPanel={<Panel onCommit={setCustomer} />}
      onClearFilters={() => { onClear(); setCustomer('') }}
    />
  )
}
async function show(toolbar: ToolbarConfig = { filtersMenu: true }, wrap: (list: ReactNode) => ReactNode = list => list) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NextIntlClientProvider locale='en' messages={telamonjsMessages.en}>
        {wrap(<List toolbar={toolbar} />)}
      </NextIntlClientProvider>
    </QueryClientProvider>
  )
  await screen.findByText('5 results')
}
const open = async () => {
  await userEvent.click(screen.getByTestId('list-filters-trigger'))
  return screen.findByRole('dialog')
}
const status = (value: string) => within(screen.getByRole('dialog')).getByTestId(`list-filter-option-status-${value}`)
const showButton = () => screen.getByTestId('list-filters-show')
const params = () => queryFn.mock.lastCall![0].filters

beforeEach(() => {
  phone = true
  vi.clearAllMocks()
})

describe('toolbar.filtersMenu on a phone', () => {
  it('without it, the status buttons stay in the bar and the sheet has no footer', async () => {
    await show({})
    expect(screen.getByTestId('filter-button-open')).toBeInTheDocument()
    await open()
    expect(screen.queryByTestId('list-filters-show')).toBeNull()
  })

  it('the status buttons, with their counts, are in the sheet and not in the bar', async () => {
    await show()
    expect(screen.queryByTestId('filter-button-open')).toBeNull()
    await open()
    expect(status('open')).toHaveTextContent('Open3')
    expect(status('paid')).toHaveTextContent('Paid1')
    expect(status('late')).toHaveTextContent('Late1')
  })

  it('"Show N" follows the list with the sheet open, one request per choice, and closes it', async () => {
    await show()
    await open()
    expect(showButton()).toHaveTextContent('Show 5 results')
    const before = queryFn.mock.calls.length
    await userEvent.click(status('open'))
    await waitFor(() => expect(showButton()).toHaveTextContent('Show 3 results'))
    expect(queryFn).toHaveBeenCalledTimes(before + 1)
    expect(params()).toMatchObject({ status: 'open' })
    await userEvent.click(showButton())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(queryFn).toHaveBeenCalledTimes(before + 1)
    // what is no longer in sight says that it is cutting the list
    expect(screen.getByTestId('list-active-filters')).toHaveTextContent('Status: Open')
    expect(screen.getByTestId('list-filters-trigger')).toHaveTextContent('1')
  })

  it('closing without the button keeps what was chosen, a field still being typed included', async () => {
    await show()
    await open()
    await userEvent.click(status('open'))
    const calls = queryFn.mock.calls.length
    await userEvent.type(screen.getByLabelText('Customer'), '2')
    expect(queryFn).toHaveBeenCalledTimes(calls)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(params()).toMatchObject({ status: 'open', customer: '2' }))
    expect(await screen.findByText('1 result')).toBeInTheDocument()
  })

  it.each([true, false])('without it too, closing keeps a field still being typed (phone: %s)', async isPhone => {
    phone = isPhone
    await show({})
    await open()
    await userEvent.type(screen.getByLabelText('Customer'), '2')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(params()).toMatchObject({ customer: '2' }))
  })

  it('"Clear" empties every filter of the sheet and leaves it open', async () => {
    await show()
    await open()
    await userEvent.click(status('paid'))
    await waitFor(() => expect(showButton()).toHaveTextContent('Show 1 result'))
    await userEvent.click(screen.getByTestId('list-filters-clear'))
    await waitFor(() => expect(showButton()).toHaveTextContent('Show 5 results'))
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(status('paid')).toHaveAttribute('aria-pressed', 'false')
  })

  it('is one default for every list; a list goes back with `false`', async () => {
    await show({}, list => <ListDefaultsProvider toolbar={{ filtersMenu: true }}>{list}</ListDefaultsProvider>)
    expect(screen.queryByTestId('filter-button-open')).toBeNull()
  })

  it('has no accessibility violations', async () => {
    await show()
    const sheet = await open()
    expect((await axe(sheet)).violations).toEqual([])
  })
})

describe('toolbar.filtersMenu on a desktop', () => {
  beforeEach(() => { phone = false })

  it('the status buttons stay in the row; the panel gets the same footer, which clears only what is in it', async () => {
    await show()
    await userEvent.click(screen.getByTestId('filter-button-open'))
    await userEvent.click(screen.getByTestId('list-filters-trigger'))
    await waitFor(() => expect(showButton()).toHaveTextContent('Show 3 results'))
    await userEvent.click(screen.getByTestId('list-filters-clear'))
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('filter-button-open')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(showButton())
    await waitFor(() => expect(screen.queryByTestId('list-filters-show')).toBeNull())
  })

  it('without it the panel has no footer', async () => {
    await show({})
    await userEvent.click(screen.getByTestId('list-filters-trigger'))
    expect(await screen.findByLabelText('Customer')).toBeInTheDocument()
    expect(screen.queryByTestId('list-filters-show')).toBeNull()
  })
})
