/**
 * The header functions of the dialogs get what their type promises, or fail without the list.
 */
import { act, configure, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import type { CrudConfig, DialogConfig } from '../types/crud'
import { createPaginatedResponse } from '../types/pagination'

vi.unmock('../ui/dialog')
vi.unmock('../ui/button')
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => false }))

let search = ''
const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(search),
}))

let listProps: Record<string, any> = {}
vi.mock('../data/InfiniteList', () => ({
  InfiniteList: (props: Record<string, unknown>) => {
    listProps = props
    return <div>The list</div>
  },
}))

interface Order {
  id: string
  code: string
  /** Joined by the list; `getForEdit` answers the form fields only */
  customer: { name: string }
}
const row: Order = { id: '1', code: 'A-1', customer: { name: 'Acme' } }
const queryFn = vi.fn()
let client: QueryClient

configure({ asyncUtilTimeout: 5000 })
// lazy in the page: loaded here, out of the time of the first test
beforeAll(async () => {
  await import('../components/dialog/edit-dialog')
  await import('../components/dialog/view-dialog')
}, 60000)

const byCustomer: Partial<DialogConfig<Order>> = { title: o => `Order of ${o.customer.name}` }

function open(edit: Partial<DialogConfig<Order>>) {
  const config: CrudConfig<Order, { code: string }> = {
    module: { name: 'orders', title: 'Orders', route: '/orders' },
    list: { columns: [{ accessorKey: 'code', header: 'Code' }] },
    form: { sections: [{ title: 'Data', fields: [{ name: 'code', label: 'Code', type: 'text' }] }] },
    query: { queryKey: ['orders-row'], queryFn },
    mutations: {
      create: { mutationFn: vi.fn() },
      update: { mutationFn: vi.fn() },
      delete: { mutationFn: vi.fn() },
      getForEdit: async id => ({ id, code: 'A-1' }) as unknown as Order,
    },
    dialogs: {
      edit: { title: 'Edit order', urlParam: 'edit', ...edit },
      view: { title: 'Order', renderContent: o => <p>Content of {o.code}</p> },
    },
  } as CrudConfig<Order, { code: string }>
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ListPage<Order, { code: string }> config={config} />
    </QueryClientProvider>
  )
}
const editRow = async () => {
  await waitFor(() => expect(listProps.data).toHaveLength(1))
  await act(async () => void (await listProps.actionsConfig.standard.edit.handler(row)))
}
const field = () => screen.findByRole('textbox', { name: /Code/ })

beforeEach(() => {
  search = ''
  listProps = {}
  queryFn.mockResolvedValue(createPaginatedResponse([row], 1, 1, 10))
  // jsdom has no layout: the URL only opens a dialog of a visible list
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
  // React reports what a boundary caught
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

describe('ListPage: the record behind a dialog header', () => {
  it('is still the row while the edit dialog closes', async () => {
    open(byCustomer)
    await editRow()
    await screen.findByRole('dialog', { name: 'Order of Acme' })
    await field()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('The list')).toBeInTheDocument()
    expect(console.error).not.toHaveBeenCalled()
  })

  it.each(['edit', 'view'] as const)('the %s dialog keeps its content while it closes', async kind => {
    // an exit animation, which Radix waits for (jsdom's computed style is not live)
    const real = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) =>
      el.getAttribute('role') === 'dialog'
        ? Object.defineProperty(real(el, pseudo), 'animationName', { get: () => el.getAttribute('data-state') })
        : real(el, pseudo)
    )
    open(byCustomer)
    await waitFor(() => expect(listProps.data).toHaveLength(1))
    await act(async () => void (await listProps.actionsConfig.standard[kind].handler(row)))
    const content = await (kind === 'edit' ? field() : screen.findByText('Content of A-1'))
    await userEvent.keyboard('{Escape}')
    expect(document.querySelector('[role=dialog]')).toHaveAttribute('data-state', 'closed')
    expect(content).toBeInTheDocument()
    await waitFor(() => expect(content).not.toBeInTheDocument())
  })

  it('is still the row when a refetch leaves it out of the loaded page', async () => {
    open(byCustomer)
    await editRow()
    await field()
    queryFn.mockResolvedValue(createPaginatedResponse([{ ...row, id: '2' }], 1, 1, 10))
    await act(() => client.invalidateQueries())
    await waitFor(() => expect(listProps.data[0].id).toBe('2'))
    expect(screen.getByRole('dialog', { name: 'Order of Acme' })).toBeInTheDocument()
  })

  it.each<[string, Partial<DialogConfig<Order>>, string]>([
    ['title', byCustomer, 'Editar'],
    ['headerConfig', { headerConfig: { icon: 'Package', title: 'Order', subtitle: o => o.customer.name } }, 'Edit order'],
    ['renderHeader', { renderHeader: o => <h2>{o.customer.name}</h2> }, 'Edit order'],
  ])('a deep link to a record outside the page: a %s that throws costs only the header', async (_, edit, name) => {
    search = 'edit=9'
    open(edit)
    expect(await field()).toHaveValue('A-1')
    expect(screen.getByRole('dialog', { name })).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { name, hidden: true })
    expect(headings.length).toBeGreaterThan(0)
    // the plain title in place of the rich header leaves the room of the close button at any width
    const bar = headings.map(h => h.parentElement!).find(el => el.classList.contains('border-b'))
    if (bar) {
      expect(bar.className).toContain('pr-[calc(3.5rem+var(--dialog-nav,0px))]')
      expect(bar.className).not.toMatch(/md:p[xr]-/)
    }
    expect(screen.getByText('The list')).toBeInTheDocument()
  })
})
