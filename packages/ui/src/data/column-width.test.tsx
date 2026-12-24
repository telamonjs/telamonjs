/** `size` and `meta.grow` of a column, in InfiniteList and DataTable. jsdom has no layout: the look is checked in a browser. */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ColumnDef } from '@tanstack/react-table'
import { DataTable } from './DataTable'
import { InfiniteList } from './InfiniteList'
import { SubRow } from './SubRow'
import { withAppMessages } from '../test/intl'

vi.unmock('../ui/table')
vi.unmock('../ui/checkbox')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/items',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () => Array.from({ length: count }, (_, i) => ({ index: i, start: i * 36, end: (i + 1) * 36, key: i })),
    getTotalSize: () => count * 36,
    measureElement: () => {},
  }),
}))

type Item = { id: string; name: string; code: string; place: string }
const data: Item[] = [{ id: '1', name: 'Gauze', code: 'G-1', place: 'Main' }]
const plain: ColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Item' },
  { accessorKey: 'code', header: 'Code' },
  { accessorKey: 'place', header: 'Place' },
]
const sized: ColumnDef<Item>[] = [{ ...plain[0], meta: { grow: true } }, { ...plain[1], size: 90 }, plain[2]]
const actionsConfig = { standard: { edit: { onClick: vi.fn() } } }
const expand = { layout: 'rows' as const, expandedIds: ['1'], render: () => <SubRow cells={{ name: 'Lot 12', code: 'L-12' }} /> }

const lists = {
  InfiniteList: (columns: ColumnDef<Item>[], isLoading: boolean) => (
    <InfiniteList<Item>
      columns={columns}
      data={isLoading ? [] : data}
      total={1}
      isLoading={isLoading}
      isFetchingNextPage={false}
      hasNextPage={false}
      fetchNextPage={vi.fn()}
      enableSelection
      expand={expand}
      actionsConfig={actionsConfig}
    />
  ),
  DataTable: (columns: ColumnDef<Item>[], isLoading: boolean) => (
    <DataTable<Item, unknown>
      tableId={`width-${isLoading}`}
      columns={columns}
      data={isLoading ? [] : data}
      loading={isLoading}
      pageSize={2}
      enableRowSelection
      expand={expand}
      actionsConfig={actionsConfig}
      hideToolbar
    />
  ),
}
const show = (name: string, columns: ColumnDef<Item>[], loading = false) =>
  render(lists[name as keyof typeof lists](columns, loading), { wrapper: withAppMessages({}) })
const cell = (text: string) => screen.getByText(text).closest<HTMLElement>('td, th')!
const styled = () => document.querySelectorAll('th[style], td[style*="width"]')

describe.each(Object.keys(lists))('column widths: %s', name => {
  it('no column has a width by default', () => {
    show(name, plain)
    expect(styled()).toHaveLength(0)
  })

  it('size fixes the column, meta.grow takes the rest and truncates, the others follow their content', () => {
    show(name, sized)
    for (const text of ['Code', 'G-1', 'L-12']) {
      expect(cell(text)).toHaveStyle({ width: '90px', minWidth: '90px', maxWidth: '90px', textOverflow: 'ellipsis' })
    }
    for (const text of ['Item', 'Gauze', 'Lot 12']) {
      expect(cell(text)).toHaveStyle({ width: '100%', maxWidth: '0', minWidth: '128px', textOverflow: 'ellipsis' })
    }
    // header, row and sub-row of the two columns: selection, arrow, actions and Place are untouched
    expect(styled()).toHaveLength(6)
  })

  it('size of the growing column is its minimum', () => {
    show(name, [{ ...sized[0], size: 200 }, ...sized.slice(1)])
    expect(cell('Gauze')).toHaveStyle({ width: '100%', minWidth: '200px' })
  })

  it('the loading rows keep the fixed widths, each under its own header', () => {
    show(name, sized, true)
    const cells = [...document.querySelector('tbody tr')!.children] as HTMLElement[]
    expect(cells.filter(c => c.style.width).map(c => c.style.width)).toEqual(['90px'])
    if (name === 'DataTable') {
      const headers = document.querySelector('thead tr')!.children
      expect(cells).toHaveLength(headers.length)
      expect(headers[cells.findIndex(c => c.style.width)]).toHaveTextContent('Code')
    }
  })
})
