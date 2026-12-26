/**
 * MobileCard and a column's own `cell`: rendered as in the table, with the real
 * TanStack context inside DataTable and an equivalent one when used alone.
 */
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { ColumnDef } from '@tanstack/react-table'
import { useDataTableStore } from '../stores/datatable-store'
import { DataTable } from './DataTable'
import { MobileCard } from './MobileCard'

expect.extend(axeMatchers)
vi.unmock('../ui/badge')
vi.unmock('../ui/button')
vi.unmock('../ui/card')

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(),
}))

interface Order {
  id: string
  code: string
  customer: { name: string }
  status: string
  paid: boolean
  city: string
}
const order: Order = { id: '1', code: 'SO-1', customer: { name: 'Acme' }, status: 'OPEN', paid: true, city: 'Natal' }

const status: ColumnDef<Order> = {
  accessorKey: 'status',
  header: 'Status',
  cell: ({ getValue, row }) => (
    <div data-testid='status'>
      {String(getValue()).toLowerCase()} {row.original.code} {String(row.getValue('code'))}
    </div>
  ),
}
const base: ColumnDef<Order>[] = [
  { accessorKey: 'code', header: 'Code' },
  { accessorKey: 'customer.name', header: 'Customer' },
]

describe('MobileCard with a column cell', () => {
  afterEach(() => vi.restoreAllMocks())

  describe('Rendering', () => {
    it('renders the cell instead of the raw value, and getValue gives the column value', () => {
      render(<MobileCard data={order} columns={[...base, status]} />)
      expect(screen.getByTestId('status')).toHaveTextContent('open SO-1 SO-1')
      expect(screen.getByText(/Status/)).toBeInTheDocument()
      expect(screen.queryByText('OPEN')).not.toBeInTheDocument()
    })

    it('in the title and the subtitle too; a cell may return a block element', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      render(
        <MobileCard
          data={order}
          columns={[{ accessorKey: 'code', header: 'Code', cell: ({ getValue }) => <b>#{String(getValue())}</b> }, status, { ...status, id: 'again' }]}
        />
      )
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('#SO-1')
      for (const el of screen.getAllByTestId('status')) expect(el.closest('p, span')).toBeNull()
      expect(error).not.toHaveBeenCalled()
    })

    it('without a cell the value shows as before, a boolean as Yes/No', () => {
      render(<MobileCard data={order} columns={[...base, { accessorKey: 'city', header: 'City' }, { accessorKey: 'paid', header: 'Paid' }]} />)
      expect(screen.getByText('Acme')).toBeInTheDocument()
      expect(screen.getByText('Natal')).toBeInTheDocument()
      expect(screen.getByText('Sim')).toBeInTheDocument()
    })
  })

  describe('Display column without a header', () => {
    const call: ColumnDef<Order> = {
      id: 'call',
      cell: ({ row }) => <button type='button'>Call {row.original.customer.name}</button>,
    }

    it.each([
      ['within the first four', [...base, call, status]],
      ['after them', [...base, status, { accessorKey: 'city', header: 'City' }, { accessorKey: 'paid', header: 'Paid' }, call]],
    ] as [string, ColumnDef<Order>[]][])('%s: shows at the foot, with no label', (_, columns) => {
      render(<MobileCard data={order} columns={columns} />)
      const foot = document.querySelector<HTMLElement>('[data-slot="mobile-card-footer"]')!
      expect(within(foot).getByRole('button', { name: 'Call Acme' })).toBeInTheDocument()
      expect(foot).toHaveTextContent(/^Call Acme$/)
      expect(screen.queryByText(/Campo|Field/)).not.toBeInTheDocument()
      expect(screen.getByTestId('status')).toBeInTheDocument()
    })

    it('pressing its button does not also select the card', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      const { container } = render(<MobileCard data={order} columns={[...base, call]} onSelect={onSelect} label='Open SO-1' />)
      const button = screen.getByRole('button', { name: 'Call Acme' })
      await user.click(button)
      button.focus()
      await user.keyboard('{Enter}')
      expect(onSelect).not.toHaveBeenCalled()
      await user.click(screen.getByText('SO-1'))
      expect(onSelect).toHaveBeenCalledOnce()
      expect(await axe(container)).toHaveNoViolations()
    })

    it('selection, expand, reorder and actions columns stay out', () => {
      const cell = () => <button type='button'>special</button>
      render(
        <MobileCard
          data={order}
          columns={[{ id: 'reorder', cell }, { id: 'select', cell }, { id: 'expand', cell }, ...base, status, { id: 'actions', cell }]}
        />
      )
      expect(screen.queryByText('special')).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('SO-1')
    })
  })
})

describe('DataTable cards view', () => {
  const phone = () =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
      query => ({ matches: /max-width/.test(query), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList
    )
  let spy: ReturnType<typeof phone> | undefined
  afterEach(() => spy?.mockRestore())

  it('cells get the real row and table; the built-in columns stay out', () => {
    spy = phone()
    const columns: ColumnDef<Order>[] = [
      ...base,
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row, table, getValue, column }) => (
          <div data-testid='ctx'>
            {[row.id, table.getRowModel().rows.length, String(getValue()), column.getIsVisible(), row.getIsSelected()].join('|')}
          </div>
        ),
      },
    ]
    render(<DataTable tableId='cards-cell' data={[order]} columns={columns} totalItems={1} enableMobileCards enableRowSelection />)
    expect(screen.getByTestId('ctx')).toHaveTextContent('1|1|OPEN|true|false')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="mobile-card-footer"]')).toBeNull()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('leaves out the columns hidden in the table: the next ones take their places', () => {
    spy = phone()
    render(
      <DataTable
        tableId='cards-hidden'
        data={[order]}
        columns={[...base, status, { accessorKey: 'city', header: 'City' }]}
        totalItems={1}
        enableMobileCards
      />
    )
    act(() => useDataTableStore.getState().setColumnVisibility('cards-hidden', { code: false, status: false }))
    expect(screen.getByRole('heading', { name: 'Acme' })).toBeInTheDocument()
    expect(screen.getByText('Natal')).toBeInTheDocument()
    expect(screen.queryByText('SO-1')).toBeNull()
    expect(screen.queryByTestId('status')).toBeNull()
  })
})
