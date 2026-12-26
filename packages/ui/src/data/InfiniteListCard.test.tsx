/** The default card of an infinite list, with the real row actions. Its places (`meta.mobile`) and taps: InfiniteList.test. */
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { ColumnDef } from '@tanstack/react-table'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { InfiniteList, type InfiniteListProps } from './InfiniteList'
import { ListDefaultsProvider } from '../providers/ListDefaultsProvider'
import { withAppMessages } from '../test/intl'

expect.extend(axeMatchers)

vi.unmock('../ui/card')
vi.unmock('../ui/button')
vi.unmock('@radix-ui/react-slot')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () => Array.from({ length: count }, (_, i) => ({ index: i, start: i * 112, end: (i + 1) * 112, key: i })),
    getTotalSize: () => count * 112,
    measureElement: () => {},
  }),
}))

beforeEach(() =>
  void vi.mocked(window.matchMedia).mockImplementation(
    query =>
      ({ matches: true, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList
  )
)

type Order = { id: string; number: string; customer: string; city: string | null; due: string }
const order: Order = { id: '1', number: 'A-1', customer: 'Acme', city: null, due: 'Friday' }
const columns: ColumnDef<Order>[] = [
  { accessorKey: 'number', header: 'Number' },
  { accessorKey: 'customer', header: 'Customer', meta: { mobile: 'subtitle' } },
  { accessorKey: 'city', header: 'City', meta: { mobile: 'subtitle' } },
  { accessorKey: 'due', header: 'Due', meta: { mobile: 'subtitle' }, cell: ({ getValue }) => <b>{String(getValue())}</b> },
]
const show = (props: Partial<InfiniteListProps<Order>> = {}, wrap = (list: ReactNode) => list) =>
  render(
    <>
      {wrap(
        <InfiniteList<Order>
          columns={columns}
          data={[order]}
          total={1}
          isLoading={false}
          isFetchingNextPage={false}
          hasNextPage={false}
          fetchNextPage={vi.fn()}
          mobileCards
          {...props}
        />
      )}
    </>,
    { wrapper: withAppMessages({}) }
  )

describe('InfiniteListCard', () => {
  it("every 'subtitle' column is on the line, the empty ones without a separator", () => {
    show()
    const line = screen.getByTestId('infinite-list-card-subtitle')
    expect(line).toHaveTextContent('AcmeFriday')
    const parts = [...line.children]
    expect(parts.map(part => part.matches(':empty'))).toEqual([false, true, false])
    // the separator is drawn by CSS, before a filled part that has another before it
    expect(line).toHaveClass('[&>:not(:empty)~:not(:empty)]:before:inline-block')
    expect(parts[2]).toHaveClass('before:hidden')
    expect(parts.filter(part => part.matches(':not(:empty) ~ :not(:empty)'))).toEqual([parts[2]])
  })

  it('no value is cut: a long one goes to more lines', () => {
    show({
      columns: [
        ...columns,
        { id: 'status', header: 'Status', cell: () => 'Waiting', meta: { mobile: 'badge' } },
        { id: 'note', header: 'Note', cell: () => 'Ring twice', meta: { mobile: 'detail' } },
      ],
    })
    for (const text of ['A-1', 'Acme', 'Waiting', 'Ring twice']) {
      expect(screen.getByText(text).closest('.truncate')).toBeNull()
      expect(screen.getByText(text).closest('[class*="[overflow-wrap:anywhere]"]')).not.toBeNull()
    }
  })

  it('the expand arrow has a wider touch area in the card', () => {
    show({ expand: { render: () => 'items' } })
    expect(screen.getByRole('button', { name: /^Details/ })).toHaveClass('relative', 'max-md:after:absolute')
  })

  describe('display.maxInlineMobile', () => {
    const actionsConfig = { standard: { view: true, edit: true, delete: true } }

    it('by default every action is in the menu', () => {
      show({ actionsConfig })
      expect(screen.getByTestId('row-action-menu')).toBeInTheDocument()
      expect(screen.queryByTestId('row-action-view-1')).not.toBeInTheDocument()
    })

    it('keeps the first ones on the card, the others in the menu, with view among them', () => {
      show({ actionsConfig: { ...actionsConfig, display: { mode: 'auto', maxInline: 3, maxInlineMobile: 1 } } })
      expect(screen.getByTestId('row-action-edit-1')).toBeInTheDocument()
      expect(screen.queryByTestId('row-action-view-1')).not.toBeInTheDocument()
      expect(screen.getByTestId('row-action-menu')).toBeInTheDocument()
    })

    it.each(['view', 'delete'])('%s stays a button when it is the only action', id => {
      show({ actionsConfig: { standard: { [id]: true }, display: { maxInlineMobile: 1 } } })
      expect(screen.getByTestId(`row-action-${id}-1`)).toBeInTheDocument()
      expect(screen.queryByTestId('row-action-menu')).not.toBeInTheDocument()
    })

    it('with only view and delete, only the menu shows', () => {
      show({ actionsConfig: { standard: { view: true, delete: true }, display: { maxInlineMobile: 1 } } })
      expect(screen.getByTestId('row-action-menu')).toBeInTheDocument()
      expect(screen.queryByTestId('row-action-view-1')).not.toBeInTheDocument()
      expect(screen.queryByTestId('row-action-delete-1')).not.toBeInTheDocument()
    })

    describe('the line of the actions', () => {
      const display = { maxInlineMobile: 1 }
      const lineOf = (id: string) => screen.getByTestId(id).closest('[data-slot]')!.getAttribute('data-slot')

      it('is the last one when an action stays visible, so the title keeps the first', () => {
        show({ actionsConfig: { ...actionsConfig, display }, expand: { render: () => 'items' } })
        expect(lineOf('row-action-edit-1')).toBe('card-actions')
        expect(lineOf('row-action-menu')).toBe('card-actions')
        expect(screen.getByRole('button', { name: /^Details/ }).closest('[data-slot=card-top]')).not.toBeNull()
      })

      it('is the first one when only the menu shows', () => {
        show({ actionsConfig })
        expect(lineOf('row-action-menu')).toBe('card-top')
      })

      it('is the first one with maxInlineMobile but only view and delete, which are in the menu', () => {
        show({ actionsConfig: { standard: { view: true, delete: true }, display } })
        expect(lineOf('row-action-menu')).toBe('card-top')
      })

      it('is the last one with a cardComponent too', () => {
        show({ actionsConfig: { ...actionsConfig, display }, cardComponent: () => <p>Mine</p> })
        expect(lineOf('row-action-edit-1')).toBe('card-actions')
      })
    })

    it('mobileFullWidth: the visible actions share the width of the card, here or from the provider; the menu does not', () => {
      const full = '[&>div>*:not([aria-haspopup=menu])]:flex-1'
      const line = () => screen.getByTestId('row-action-edit-1').closest('[data-slot=card-actions]')
      const { unmount } = show({ actionsConfig: { ...actionsConfig, display: { maxInlineMobile: 1 } } })
      expect(line()).not.toHaveClass(full)
      unmount()
      const own = show({ actionsConfig: { ...actionsConfig, display: { maxInlineMobile: 1, mobileFullWidth: true } } })
      expect(line()).toHaveClass(full)
      // the menu's button is a mock here, without its aria-haspopup: seen in a browser
      own.unmount()
      show({ actionsConfig }, list => (
        <ListDefaultsProvider actionsDisplay={{ maxInlineMobile: 1, mobileFullWidth: true }}>{list}</ListDefaultsProvider>
      ))
      expect(line()).toHaveClass(full)
    })

    it("a table row that is not in mode 'auto' keeps its order", () => {
      show({ mobileCards: false, actionsConfig: { ...actionsConfig, display: { mode: 'inline', maxInline: 1, maxInlineMobile: 1 } } })
      expect(screen.getByTestId('row-action-view-1')).toBeInTheDocument()
      expect(screen.queryByTestId('row-action-edit-1')).not.toBeInTheDocument()
    })

    it("also in a table row on a phone, with mode 'auto'", () => {
      show({ mobileCards: false, actionsConfig: { ...actionsConfig, display: { mode: 'auto', maxInlineMobile: 1 } } })
      expect(screen.getByRole('table')).toBeInTheDocument()
      expect(screen.getByTestId('row-action-edit-1')).toBeInTheDocument()
      expect(screen.queryByTestId('row-action-view-1')).not.toBeInTheDocument()
    })

    it('comes from the provider too', () => {
      show({ actionsConfig }, list => (
        <ListDefaultsProvider actionsDisplay={{ mode: 'auto', maxInlineMobile: 1 }}>{list}</ListDefaultsProvider>
      ))
      expect(screen.getByTestId('row-action-edit-1')).toBeInTheDocument()
      expect(screen.queryByTestId('row-action-view-1')).not.toBeInTheDocument()
    })
  })

  it('has no axe violations', async () => {
    const { container } = show({
      expand: { render: () => 'items' },
      actionsConfig: { standard: { view: true, edit: true }, display: { maxInlineMobile: 1 } },
    })
    expect(await axe(container)).toHaveNoViolations()
  })
})
