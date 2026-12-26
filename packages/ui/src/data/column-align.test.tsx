/** `meta.align` of a column, in every table. jsdom has no layout: the look is checked in a browser. */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ColumnDef } from '@tanstack/react-table'
import { DataTable } from './DataTable'
import { InfiniteList } from './InfiniteList'
import { VirtualDataTable } from './VirtualDataTable'
import { SubList } from '../components/crud/sub-list'
import { withAppMessages } from '../test/intl'

vi.unmock('../ui/table')
vi.unmock('../ui/button')
vi.unmock('@radix-ui/react-slot')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () => Array.from({ length: count }, (_, i) => ({ index: i, start: i * 36, end: (i + 1) * 36, key: i })),
    getTotalSize: () => count * 36,
    measureElement: () => {},
  }),
}))

type Order = { id: string; code: string; total: string; status: string }
const data: Order[] = [{ id: '1', code: 'A-1', total: '9.00', status: 'Open' }]
const columns = [
  { accessorKey: 'code', header: 'Code' },
  { accessorKey: 'total', header: 'Total', meta: { align: 'right' as const } },
  { accessorKey: 'status', header: 'Status', meta: { align: 'center' as const } },
]
const defs: ColumnDef<Order>[] = columns

const tables = {
  InfiniteList: (
    <InfiniteList<Order>
      tableId='align-infinite'
      columns={defs}
      data={data}
      total={1}
      isLoading={false}
      isFetchingNextPage={false}
      hasNextPage={false}
      fetchNextPage={vi.fn()}
    />
  ),
  DataTable: <DataTable<Order, unknown> tableId='align-table' columns={defs} data={data} hideToolbar />,
  VirtualDataTable: <VirtualDataTable<Order, unknown> columns={defs} data={data} />,
  SubList: <SubList<Order> listFields={columns} data={data} />,
}
// SubList draws its phone cards too: only the table counts
const cell = (text: string) =>
  screen.getAllByText(text).map(el => el.closest<HTMLElement>('td, th')).find(Boolean) as HTMLElement

describe.each(Object.keys(tables) as (keyof typeof tables)[])('meta.align: %s', name => {
  it("'right' aligns the header and the cell, with figures of one width", () => {
    render(tables[name], { wrapper: withAppMessages({}) })
    expect(cell('9.00')).toHaveClass('text-right', 'tabular-nums')
    expect(cell('Total')).toHaveClass('text-right')
    expect(cell('Total')).not.toHaveClass('text-left')
  })

  it("'center' aligns both; without it nothing changes", () => {
    render(tables[name], { wrapper: withAppMessages({}) })
    expect(cell('Open')).toHaveClass('text-center')
    expect(cell('Status')).toHaveClass('text-center')
    expect(cell('A-1').className).not.toMatch(/text-(right|center)/)
    expect(cell('Code')).toHaveClass('text-left')
  })
})

describe('meta.align and the sort arrow', () => {
  it.each(['InfiniteList', 'DataTable'] as const)('%s: right puts the arrow before the text, which ends where the numbers do', name => {
    render(tables[name], { wrapper: withAppMessages({}) })
    expect(cell('Total').firstElementChild).toHaveClass('flex', 'flex-row-reverse')
    expect(cell('Status').firstElementChild).toHaveClass('flex', 'justify-center')
    expect(cell('Code').firstElementChild?.className).not.toMatch(/reverse|justify/)
  })
})

describe('SubList phone cards', () => {
  it('no value is cut: a long one goes to more lines', () => {
    render(tables.SubList, { wrapper: withAppMessages({}) })
    const card = document.querySelector<HTMLElement>("[data-view='mobile'] .rounded-lg")!
    expect(card).toHaveTextContent('A-1')
    expect(card).toHaveTextContent('9.00')
    expect(card.querySelector('.truncate')).toBeNull()
  })
})
