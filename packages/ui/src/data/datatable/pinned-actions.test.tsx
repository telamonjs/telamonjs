/**
 * The library's actions column pinned to the right edge while the table is
 * wider than its box, against the real table primitives. jsdom has no layout:
 * the box sizes are stubbed, and the look is checked in a browser.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ColumnDef } from '@tanstack/react-table'
import { DataTable } from '../DataTable'
import { InfiniteList } from '../InfiniteList'

vi.unmock('../../ui/table')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, i) => ({ index: i, start: i * 36, end: (i + 1) * 36, size: 36, key: i })),
    getTotalSize: () => count * 36,
    measureElement: () => {},
  }),
}))

type Order = { id: string; code: string }
const data: Order[] = [
  { id: '1', code: 'A-1' },
  { id: '2', code: 'A-2' },
]
const columns: ColumnDef<Order>[] = [{ accessorKey: 'code', header: 'Code' }]
const actionsConfig = { standard: { edit: { onClick: vi.fn() } } }

const size = { box: 1000, table: 1400, actions: 80 }
beforeEach(() => void Object.assign(size, { box: 1000, table: 1400, actions: 80 }))
beforeAll(() => {
  const define = (key: string, get: () => number) =>
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get })
  define('clientWidth', () => size.box)
  define('scrollWidth', () => size.table)
  define('offsetWidth', () => size.actions)
})

type Props = { columns?: ColumnDef<Order>[]; reorder?: boolean }
const views: Record<string, (p?: Props) => void> = {
  InfiniteList: p =>
    void render(
      <InfiniteList<Order>
        columns={p?.columns ?? columns}
        data={data}
        total={2}
        isLoading={false}
        isFetchingNextPage={false}
        hasNextPage={false}
        fetchNextPage={vi.fn()}
        actionsConfig={actionsConfig}
      />
    ),
  DataTable: p => void render(<DataTable<Order, unknown> columns={p?.columns ?? columns} data={data} actionsConfig={actionsConfig} />),
  'DataTable reorder': p =>
    void render(
      <DataTable<Order, unknown>
        columns={p?.columns ?? columns}
        data={data}
        actionsConfig={actionsConfig}
        reorder={{ onReorder: () => Promise.resolve(), getLabel: o => o.code }}
      />
    ),
}

const PINNED = 'group-data-[pin-actions]/table:sticky'
const box = () => screen.getByRole('table').parentElement!
const scrollTo = (left: number) => {
  box().scrollLeft = left
  fireEvent.scroll(box())
}

describe.each(Object.keys(views))('pinned actions: %s', name => {
  const setup = views[name]

  it('pins the last header and body cell, and no other', () => {
    setup()
    for (const row of screen.getAllByRole('row')) {
      const cells = [...row.children]
      if (cells.length === 1) continue // the virtualizer's padding
      expect(cells.at(-1)).toHaveClass(PINNED)
      cells.slice(0, -1).forEach(cell => expect(cell).not.toHaveClass(PINNED))
    }
  })

  it('is on while the table is wider than its box, with the edge until the end of the scroll', () => {
    setup()
    expect(box()).toHaveAttribute('data-pin-actions')
    expect(box()).toHaveAttribute('data-more-columns')
    scrollTo(400)
    expect(box()).toHaveAttribute('data-pin-actions')
    expect(box()).not.toHaveAttribute('data-more-columns')
    scrollTo(100)
    expect(box()).toHaveAttribute('data-more-columns')
  })

  it('is off when the table fits', () => {
    size.table = 1000
    setup()
    expect(box()).not.toHaveAttribute('data-pin-actions')
    expect(box()).not.toHaveAttribute('data-more-columns')
  })

  it('is off when the column would cover more than half of the box', () => {
    Object.assign(size, { box: 300, actions: 160 })
    setup()
    expect(box()).not.toHaveAttribute('data-pin-actions')
    expect(box()).not.toHaveAttribute('data-more-columns')
  })

  it("leaves an app's own `actions` column where it is", () => {
    setup({ columns: [...columns, { id: 'actions', header: 'Mine', cell: () => 'own' }] })
    expect(within(screen.getByRole('table')).getAllByText('own')[0].closest('td')).not.toHaveClass(PINNED)
    expect(box()).not.toHaveAttribute('data-pin-actions')
  })
})
