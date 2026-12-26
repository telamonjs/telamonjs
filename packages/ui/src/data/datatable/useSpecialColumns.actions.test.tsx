/** What a row action opened (the "⋯" menu, a confirmation) outlives a rebuilt config */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ColumnDef } from '@tanstack/react-table'
import type { DataTableActionsConfig } from '../../types/actions'
import { SubList } from '../../components/crud/sub-list'
import { DataTable } from '../DataTable'
import { InfiniteList } from '../InfiniteList'

// The real primitives: the mocks have no open state to lose
vi.unmock('../../ui/button')
vi.unmock('../../ui/alert-dialog')
vi.unmock('@radix-ui/react-slot')
vi.mock('../../ui/dropdown-menu', () =>
  vi.importActual(new URL('../../ui/dropdown-menu.tsx', import.meta.url).pathname)
)
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(),
}))
const mobile = vi.hoisted(() => ({ on: false }))
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => mobile.on }))
// jsdom has no layout: every row is in view
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({ index, key: index, start: index * 36, end: (index + 1) * 36 })),
    getTotalSize: () => count * 36,
    measureElement: () => {},
  }),
}))

type Row = { id: string; code: string }
const data: Row[] = [{ id: '1', code: 'ORD-1' }]
const archive = vi.fn(async () => ({ success: true }))
/** New objects each time, as a page whose counts arrived late builds them */
const columns = (): ColumnDef<Row>[] => [{ accessorKey: 'code', header: 'Code' }]
const actions = (count: number): DataTableActionsConfig<Row> => ({
  display: { mode: 'dropdown' },
  custom: [
    { id: 'invoice', label: `Invoice (${count})`, handler: archive },
    { id: 'archive', label: 'Archive', confirmDialog: { title: 'Archive it?' }, handler: archive },
  ],
})
const infinite = (count: number, cards = false) => (
  <InfiniteList
    data={data}
    columns={columns()}
    actionsConfig={actions(count)}
    mobileCards={cards}
    total={1}
    isLoading={false}
    isFetchingNextPage={false}
    hasNextPage={false}
    fetchNextPage={() => {}}
  />
)

beforeEach(() => {
  mobile.on = false
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('row actions while the config is rebuilt', () => {
  describe.each([
    ['InfiniteList', false, (count: number) => infinite(count)],
    ['a card of InfiniteList', true, (count: number) => infinite(count, true)],
    ['DataTable', false, (count: number) => <DataTable tableId='orders' data={data} columns={columns()} actionsConfig={actions(count)} />],
  ])('%s', (_, onPhone, ui) => {
    it('the open menu stays, with what is new in it', async () => {
      mobile.on = onPhone
      const { rerender } = render(ui(0))
      await userEvent.click(screen.getByTestId('row-action-menu'))
      const menu = screen.getByRole('menu')
      rerender(ui(3))
      expect(screen.getByRole('menu')).toBe(menu)
      expect(within(menu).getByText('Invoice (3)')).toBeInTheDocument()
    })

    it('the confirmation opened from the menu stays, and still confirms', async () => {
      mobile.on = onPhone
      const { rerender } = render(ui(0))
      await userEvent.click(screen.getByTestId('row-action-menu'))
      await userEvent.click(screen.getByRole('menuitem', { name: 'Archive' }))
      const dialog = screen.getByRole('alertdialog')
      rerender(ui(3))
      expect(screen.getByRole('alertdialog')).toBe(dialog)
      await userEvent.click(within(dialog).getByTestId('modal-confirm'))
      expect(archive).toHaveBeenCalledTimes(1)
    })
  })

  it.each([
    ['InfiniteList', () => <InfiniteList {...infinite(0).props} columns={columns()} enableSelection />],
    ['DataTable', () => <DataTable tableId='orders-select' data={data} columns={columns()} enableRowSelection enableSelection />],
  ])('%s: the selection checkbox in focus stays, and still selects', async (_, ui) => {
    const { rerender, container } = render(ui())
    const all = container.querySelector<HTMLElement>('thead [role=checkbox]')!
    const one = container.querySelector<HTMLElement>('tbody [role=checkbox]')!
    for (const box of [all, one]) {
      box.focus()
      rerender(ui())
      expect(box).toHaveFocus()
    }
    await userEvent.click(one)
    expect(one).toBeChecked()
    expect(all).toBeChecked()
  })

  it('SubList: the sort button in focus stays, and still sorts', async () => {
    const rows = [...data, { id: '2', code: 'ORD-0' }]
    const list = () => <SubList data={rows} listFields={[{ accessorKey: 'code', header: 'Code' }]} />
    const { rerender, container } = render(list())
    const sort = screen.getByTestId('sub-list-sort-code')
    sort.focus()
    rerender(list())
    expect(sort).toHaveFocus()
    await userEvent.click(sort)
    expect(container.querySelector('[data-view=desktop] tbody tr')).toHaveTextContent('ORD-0')
  })

  it('SubList: the button in focus stays', () => {
    const list = () => (
      <SubList data={data} listFields={[{ accessorKey: 'code', header: 'Code' }]} loadFn={() => {}} deleteFn={() => {}} />
    )
    const { rerender, container } = render(list())
    const edit = within(container.querySelector<HTMLElement>('[data-view=desktop]')!).getByTestId('row-action-edit-1')
    edit.focus()
    rerender(list())
    expect(edit).toHaveFocus()
  })
})
