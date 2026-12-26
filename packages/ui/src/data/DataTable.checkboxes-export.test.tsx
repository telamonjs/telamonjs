/** The checkboxes of `enableRowSelection` alone, and the columns of DataTable's own export. */
import { act, render } from '../test/test-utils'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ColumnDef } from '@tanstack/react-table'
import { useDataTableStore } from '../stores/datatable-store'
import { DataTable } from './DataTable'

vi.unmock('../ui/checkbox')
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/orders' }))
const exported = vi.fn()
vi.mock('./ExportMenu', () => ({
  ExportMenu: ({ columns }: { columns: { accessorKey: string }[] }) => {
    exported(columns.map(c => c.accessorKey))
    return null
  },
}))

type Order = { id: string; code: string; customer: { name: string } }
const data: Order[] = [{ id: '1', code: 'A-1', customer: { name: 'Acme' } }, { id: '2', code: 'A-2', customer: { name: 'Acme' } }]
const columns: ColumnDef<Order>[] = [{ accessorKey: 'code', header: 'Code' }, { accessorKey: 'customer.name', header: 'Customer' }]

beforeEach(() => vi.clearAllMocks())

it('enableRowSelection alone: a checkbox selects its row', async () => {
  const { container } = render(<DataTable tableId='boxes' data={data} columns={columns} enableRowSelection />)
  const [first, second] = container.querySelectorAll<HTMLElement>('tbody [role=checkbox]')
  await userEvent.click(first!)
  expect(first).toBeChecked()
  expect(second).not.toBeChecked()
})

it('the export leaves out a column hidden in the chooser', () => {
  render(<DataTable tableId='exported' data={data} columns={columns} enableExport />)
  expect(exported).toHaveBeenLastCalledWith(['code', 'customer.name'])
  act(() => useDataTableStore.getState().setColumnVisibility('exported', { customer_name: false }))
  expect(exported).toHaveBeenLastCalledWith(['code'])
})
