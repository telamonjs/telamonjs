/**
 * The list toolbar's advanced filter, against the real Dialog/Button/Input:
 * one flat group of conditions, applied as a Prisma `where`.
 */

import { describe, it, expect, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ColumnDef } from '@tanstack/react-table'
import { DataTable } from '../DataTable'
import { renderWithProviders } from '../../test/test-utils'

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/select')
vi.unmock('@radix-ui/react-slot')

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/users',
  useSearchParams: () => new URLSearchParams(),
}))

interface Row {
  id: string
  name: string
}

const columns: ColumnDef<Row>[] = [{ accessorKey: 'name', header: 'Name' }]
const fields = [
  { name: 'name', label: 'Name', type: 'string' as const },
  { name: 'age', label: 'Age', type: 'number' as const },
]

describe('TableToolbar advanced filter', () => {
  it('applies a flat group of conditions as a Prisma where, then clears it', async () => {
    const user = userEvent.setup()
    const onQueryBuilderChange = vi.fn()
    renderWithProviders(
      <DataTable
        tableId='query-builder-apply'
        data={[{ id: '1', name: 'Ana' }]}
        columns={columns}
        totalItems={1}
        enableQueryBuilder
        queryBuilderFields={fields}
        onQueryBuilderChange={onQueryBuilderChange}
      />
    )

    await user.click(screen.getByTestId('toolbar-query-builder-open'))
    await user.click(screen.getByTestId('query-builder-add-condition'))
    await user.type(screen.getByPlaceholderText('Valor'), 'Ana')
    await user.click(screen.getByTestId('query-builder-add-condition'))
    await user.type(screen.getAllByPlaceholderText('Valor')[1], 'Bia')
    expect(screen.getByText('2 condições ativas')).toBeInTheDocument()
    // The toolbar edits one flat group: no subgroups offered
    expect(screen.queryByText('Adicionar grupo')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('query-builder-apply'))

    expect(onQueryBuilderChange).toHaveBeenLastCalledWith({
      AND: [{ name: 'Ana' }, { name: 'Bia' }],
    })
    expect(
      within(screen.getByTestId('toolbar-query-builder-open')).getByText('2')
    ).toBeInTheDocument()

    await user.click(screen.getByTestId('toolbar-query-builder-open'))
    expect(screen.getAllByPlaceholderText('Valor')).toHaveLength(2)
    await user.click(screen.getByTestId('query-builder-clear-all'))
    expect(onQueryBuilderChange).toHaveBeenLastCalledWith(undefined)
    expect(screen.queryByPlaceholderText('Valor')).not.toBeInTheDocument()
  })
})
