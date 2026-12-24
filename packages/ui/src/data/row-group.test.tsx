/**
 * Rows under a heading (`groupBy`), against the real table primitives. jsdom has no
 * layout: the sticky heading and the scroll are checked in a browser.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ColumnDef } from '@tanstack/react-table'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { InfiniteList, type InfiniteListProps } from './InfiniteList'
import { msg } from '../i18n/msg'
import { withAppMessages } from '../test/intl'

expect.extend(axeMatchers)

vi.unmock('../ui/table')
vi.unmock('../ui/card')
vi.unmock('../ui/button')
vi.unmock('../ui/checkbox')
vi.unmock('@radix-ui/react-slot')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))
const estimates = vi.hoisted(() => ({ of: (_: number) => 0, from: 0 }))
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count, estimateSize }: { count: number; estimateSize: (i: number) => number }) => {
    estimates.of = estimateSize
    return {
      getVirtualItems: () =>
        Array.from({ length: count - estimates.from }, (_, n) => {
          const i = n + estimates.from
          return { index: i, start: i * 36, end: (i + 1) * 36, size: 36, key: i }
        }),
      getTotalSize: () => count * 36,
      measureElement: () => {},
    }
  },
}))

type Order = { id: string; code: string; week: string }
const orders: Order[] = [
  { id: '1', code: 'A-1', week: '10' },
  { id: '2', code: 'A-2', week: '10' },
  { id: '3', code: 'A-3', week: '11' },
  { id: '4', code: 'A-4', week: '10' },
]
const columns: ColumnDef<Order>[] = [
  { accessorKey: 'code', header: 'Code' },
  { accessorKey: 'week', header: 'Week' },
]
const byWeek = { key: (o: Order) => o.week, label: (key: string) => `Week ${key}` }

const setMobile = (mobile: boolean) =>
  vi.mocked(window.matchMedia).mockImplementation(
    query =>
      ({ matches: mobile, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList
  )
beforeEach(() => {
  setMobile(false)
  estimates.from = 0
})

const List = (props: Partial<InfiniteListProps<Order>>) => (
  <InfiniteList<Order>
    columns={columns}
    data={orders}
    total={orders.length}
    isLoading={false}
    isFetchingNextPage={false}
    hasNextPage={false}
    fetchNextPage={vi.fn()}
    groupBy={byWeek}
    {...props}
  />
)
const setup = (props: Partial<InfiniteListProps<Order>> = {}) => ({
  user: userEvent.setup(),
  ...render(<List {...props} />, { wrapper: withAppMessages({ weeks: { of: 'Semana {n}' } }) }),
})
/** Text of each body row, headings included, without the virtualizer's spacers. */
const lines = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map(r => r.textContent)
    .filter(Boolean)

describe('InfiniteList groupBy', () => {
  describe('Rendering', () => {
    it('puts a heading whenever the key changes, in the order of the rows', () => {
      setup()
      expect(lines()).toEqual(['Week 10', 'A-110', 'A-210', 'Week 11', 'A-311', 'Week 10', 'A-410'])
    })

    it('gives `label` the key and the loaded rows of that group; a `msg()` or a node may come back', () => {
      const label = vi.fn((key: string, rows: Order[]) =>
        key === '11' ? <b>{rows.map(o => o.code).join('+')}</b> : msg('weeks.of', { n: key })
      )
      setup({ groupBy: { key: byWeek.key, label } })
      expect(screen.getAllByRole('rowheader').map(h => h.textContent)).toEqual(['Semana 10', 'A-3', 'Semana 10'])
      expect(label.mock.calls.slice(0, 3).map(([key, rows]) => [key, rows.map(o => o.id)])).toEqual([
        ['10', ['1', '2']],
        ['11', ['3']],
        ['10', ['4']],
      ])
    })

    it('has no heading without it', () => {
      setup({ groupBy: undefined })
      expect(screen.queryByRole('rowheader')).not.toBeInTheDocument()
    })

    it('spans every column, the special ones included', () => {
      setup({ enableSelection: true, expand: { render: () => 'open' }, actionsConfig: { standard: { edit: { onClick: vi.fn() } } } })
      const cells = within(screen.getAllByRole('row')[0]).getAllByRole('columnheader')
      expect(cells).toHaveLength(5)
      expect(screen.getAllByRole('rowheader')[0]).toHaveAttribute('colspan', '5')
    })

    it('stripes the rows by their place in the list, not by the headings', () => {
      setup()
      const striped = screen.getAllByRole('row').filter(r => r.classList.contains('bg-muted/40'))
      expect(striped.map(r => r.textContent)).toEqual(['A-210', 'A-410'])
    })

    it('shows the headings over the mobile cards', () => {
      setMobile(true)
      setup({ mobileCards: true })
      expect(screen.getAllByRole('heading').map(h => h.textContent)).toEqual(['Week 10', 'Week 11', 'Week 10'])
      expect(screen.getAllByTestId('infinite-list-card')).toHaveLength(4)
    })
  })

  describe('Interactions', () => {
    it('a click on a heading is not a click on a row', async () => {
      const onRowClick = vi.fn()
      const { user } = setup({ onRowClick })
      await user.click(screen.getByText('Week 11'))
      expect(onRowClick).not.toHaveBeenCalled()
      await user.click(screen.getByText('A-3'))
      expect(onRowClick).toHaveBeenCalledWith(orders[2])
    })

    it('a row opens under itself, below its heading', async () => {
      const { user } = setup({ expand: { render: o => `Items of ${o.code}` } })
      await user.click(screen.getAllByRole('button')[2])
      expect(lines()).toEqual(['Week 10', 'A-110', 'A-210', 'Week 11', 'A-311', 'Items of A-3', 'Week 10', 'A-410'])
    })
  })

  describe('State Management', () => {
    it('a next page of the same group goes on under the same heading', () => {
      const { rerender } = setup({ data: orders.slice(0, 1) })
      expect(lines()).toEqual(['Week 10', 'A-110'])
      rerender(<List data={orders.slice(0, 2)} />)
      expect(lines()).toEqual(['Week 10', 'A-110', 'A-210'])
    })

    it('a group whose first row is scrolled away does not get a second heading', () => {
      estimates.from = 1
      setup()
      expect(lines()).toEqual(['A-210', 'Week 11', 'A-311', 'Week 10', 'A-410'])
    })

    it('counts the heading in the estimated height of its row', () => {
      setup()
      expect(estimates.of(0)).toBeGreaterThan(estimates.of(1))
      expect(estimates.of(2)).toBe(estimates.of(0))
    })
  })

  describe('Accessibility', () => {
    it.each([false, true])('has no violations (cards: %s)', async cards => {
      setMobile(cards)
      const { container } = setup({ mobileCards: cards, expand: { render: () => 'open' }, onRowClick: vi.fn() })
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
