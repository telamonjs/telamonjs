/**
 * `rowHref`: a row that opens a page behaves like a link (click, Enter,
 * Ctrl/Cmd + click, middle click) and carries a real link for screen readers.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ColumnDef } from '@tanstack/react-table'
import type { ReactNode } from 'react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { InfiniteList } from './InfiniteList'
import { DataTable } from './DataTable'

expect.extend(axeMatchers)

vi.unmock('../ui/button')
vi.unmock('../ui/table')
vi.unmock('../ui/input')
vi.unmock('../ui/label')
vi.unmock('../ui/badge')
vi.unmock('@radix-ui/react-slot')
vi.unmock('@radix-ui/react-label')

// dropdown-menu is swapped by a resolve.alias in vitest.config.ts; use the real module
vi.mock('../ui/dropdown-menu', async () =>
  vi.importActual<typeof import('../ui/dropdown-menu')>(new URL('../ui/dropdown-menu.tsx', import.meta.url).pathname)
)

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, i) => ({ index: i, start: i * 36, end: (i + 1) * 36, size: 36, key: i })),
    getTotalSize: () => count * 36,
    measureElement: () => {},
  }),
}))

const { push } = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

interface Order {
  id: string
  code: string
}
const rows: Order[] = [
  { id: '1', code: 'ORD-1' },
  { id: '2', code: 'ORD-2' },
]
const columns: ColumnDef<Order>[] = [{ accessorKey: 'code', header: 'Code' }]
// ORD-2 has no page: it keeps the row click
const rowHref = (row: Order) => (row.id === '1' ? `/admin/orders/${row.id}` : undefined)

type Surface = (props: { onRowClick?: (row: Order) => void }) => ReactNode
const surfaces: Array<[string, Surface]> = [
  [
    'DataTable',
    ({ onRowClick }) => (
      <DataTable tableId='row-href' columns={columns} data={rows} rowHref={rowHref} onRowClick={onRowClick} />
    ),
  ],
  [
    'InfiniteList',
    ({ onRowClick }) => (
      <InfiniteList
        columns={columns}
        data={rows}
        total={rows.length}
        isLoading={false}
        isFetchingNextPage={false}
        hasNextPage={false}
        fetchNextPage={vi.fn()}
        rowHref={rowHref}
        onRowClick={onRowClick}
      />
    ),
  ],
]

const rowOf = (text: string) => screen.getByText(text).closest('tr')!

beforeEach(() => {
  push.mockClear()
  vi.spyOn(window, 'open').mockImplementation(() => null)
})

describe.each(surfaces)('%s rowHref', (_name, Surface) => {
  describe('Rendering', () => {
    it('puts a real link to the page in the row, for screen readers', () => {
      render(<Surface />)
      const link = within(rowOf('ORD-1')).getByRole('link', { hidden: true })
      expect(link).toHaveAttribute('href', '/admin/orders/1')
      expect(link).toHaveAttribute('tabindex', '-1')
      expect(within(rowOf('ORD-2')).queryByRole('link', { hidden: true })).toBeNull()
    })
  })

  describe('Interactions', () => {
    it('a click navigates in the same tab', async () => {
      render(<Surface />)
      await userEvent.click(screen.getByText('ORD-1'))
      expect(push).toHaveBeenCalledWith('/admin/orders/1')
      expect(window.open).not.toHaveBeenCalled()
    })

    it('Ctrl/Cmd + click and a middle click open a new tab', () => {
      render(<Surface />)
      fireEvent.click(screen.getByText('ORD-1'), { ctrlKey: true })
      fireEvent.click(screen.getByText('ORD-1'), { metaKey: true })
      fireEvent(screen.getByText('ORD-1'), new MouseEvent('auxclick', { bubbles: true, button: 1 }))
      expect(window.open).toHaveBeenCalledTimes(3)
      expect(window.open).toHaveBeenCalledWith('/admin/orders/1', '_blank', 'noopener,noreferrer')
      expect(push).not.toHaveBeenCalled()
    })

    it('wins over onRowClick; a row without a page keeps it', async () => {
      const onRowClick = vi.fn()
      render(<Surface onRowClick={onRowClick} />)
      await userEvent.click(screen.getByText('ORD-1'))
      expect(onRowClick).not.toHaveBeenCalled()
      await userEvent.click(screen.getByText('ORD-2'))
      expect(onRowClick).toHaveBeenCalledWith(rows[1])
    })
  })

  describe('Keyboard', () => {
    it('the row is focusable; Enter navigates, Ctrl + Enter opens a new tab', () => {
      render(<Surface />)
      const row = rowOf('ORD-1')
      expect(row).toHaveAttribute('tabindex', '0')
      fireEvent.keyDown(row, { key: 'Enter' })
      expect(push).toHaveBeenCalledWith('/admin/orders/1')
      fireEvent.keyDown(row, { key: 'Enter', ctrlKey: true })
      expect(window.open).toHaveBeenCalledTimes(1)
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = render(<Surface />)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
