/**
 * DataTable `reorder` against the real table, buttons and dropdown menu.
 * Pointer drags go through dnd-kit and are not reproduced in jsdom; the
 * handle's keyboard, the menu's move actions and the turn-off rules are.
 */
import { describe, it, expect, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ColumnDef } from '@tanstack/react-table'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { DataTable } from './DataTable'
import type { DataTableProps } from './datatable/types'

expect.extend(axeMatchers)

vi.unmock('../ui/button')
vi.unmock('../ui/table')
vi.unmock('../ui/badge')
vi.unmock('../ui/input')
vi.unmock('@radix-ui/react-slot')
vi.mock('../ui/dropdown-menu', async () => {
  return await vi.importActual<typeof import('../ui/dropdown-menu')>(
    new URL('../ui/dropdown-menu.tsx', import.meta.url).pathname
  )
})
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/stages',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

interface Stage {
  id: string
  name: string
}
const stages: Stage[] = [
  { id: 'a', name: 'Lead' },
  { id: 'b', name: 'Proposal' },
  { id: 'c', name: 'Won' },
]
const columns: ColumnDef<Stage, unknown>[] = [{ accessorKey: 'name', header: 'Name' }]

let table = 0
function setup(props: Partial<DataTableProps<Stage, unknown>> = {}) {
  const onReorder = vi.fn((_ids: string[]) => Promise.resolve())
  render(
    <DataTable<Stage, unknown>
      tableId={`reorder-${++table}`}
      columns={columns}
      data={stages}
      enableExport={false}
      rowClickNavigation={false}
      reorder={{ onReorder, getLabel: s => s.name }}
      {...props}
    />
  )
  return { onReorder }
}

const names = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map(r => within(r).getAllByRole('cell').at(1)?.textContent)
const handle = (name: string) => screen.getByRole('button', { name: `Mover ${name}` })

describe('DataTable reorder', () => {
  describe('Rendering', () => {
    it('adds a first column with a drag handle per row', () => {
      setup()
      expect(handle('Lead')).toBeInTheDocument()
      expect(within(screen.getAllByRole('row')[1]).getAllByRole('cell')[0]).toContainElement(handle('Lead'))
    })

    it('no handles without `reorder`', () => {
      setup({ reorder: undefined })
      expect(screen.queryByRole('button', { name: /^Mover / })).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('ArrowDown on a handle moves the row and saves every id in the new order', async () => {
      const { onReorder } = setup()
      await act(async () => {
        fireEvent.keyDown(handle('Lead'), { key: 'ArrowDown' })
      })
      expect(names()).toEqual(['Proposal', 'Lead', 'Won'])
      expect(onReorder).toHaveBeenCalledWith(['b', 'a', 'c'])
    })

    it('a keyboard move keeps the focus on the same handle, with the row menu on (the columns rebuild)', async () => {
      setup({ actionsConfig: { standard: { view: false, edit: false, delete: false } } })
      const lead = handle('Lead')
      lead.focus()
      await act(async () => {
        fireEvent.keyDown(lead, { key: 'ArrowDown' })
      })
      expect(names()).toEqual(['Proposal', 'Lead', 'Won'])
      expect(handle('Lead')).toBe(lead)
      expect(lead).toHaveFocus()
    })

    it('the row menu offers Move up and Move down, the first row no Move up', async () => {
      const user = userEvent.setup()
      const { onReorder } = setup({ actionsConfig: { standard: { view: false, edit: false, delete: false } } })
      const rows = screen.getAllByRole('row')
      await user.click(within(rows[1]).getByRole('button', { name: 'Mais ações' }))
      expect(screen.queryByRole('menuitem', { name: 'Subir' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('menuitem', { name: 'Descer' }))
      expect(onReorder).toHaveBeenCalledWith(['b', 'a', 'c'])
    })
  })

  describe('Edge Cases', () => {
    it('a search turns the handles off and says why', async () => {
      const user = userEvent.setup()
      const { onReorder } = setup()
      await user.type(screen.getByRole('textbox'), 'Le')
      expect(handle('Lead')).toHaveAttribute('aria-disabled', 'true')
      expect(handle('Lead')).toHaveAttribute('title', 'Limpe a busca para ordenar')
      fireEvent.keyDown(handle('Lead'), { key: 'ArrowDown' })
      expect(onReorder).not.toHaveBeenCalled()
    })

    it('`partial`: a search or a partial page keeps dragging on (the server keeps the hidden rows)', async () => {
      const user = userEvent.setup()
      setup({
        reorder: { onReorder: vi.fn(), getLabel: s => s.name, partial: true },
        manualPagination: true,
        totalItems: 30,
        pageCount: 3,
        currentPage: 1,
      })
      await user.type(screen.getByRole('textbox'), 'Le')
      expect(handle('Lead')).not.toHaveAttribute('aria-disabled')
    })

    it('a page that does not hold every row turns them off', () => {
      setup({ manualPagination: true, totalItems: 30, pageCount: 3, currentPage: 1 })
      expect(handle('Lead')).toHaveAttribute('title', 'Mostre todas as linhas numa página para ordenar')
    })

    it("the caller's reason wins, and the move actions leave the menu", () => {
      setup({
        reorder: { onReorder: vi.fn(), getLabel: s => s.name, disabled: 'Filter by pipeline to reorder' },
        actionsConfig: { standard: { view: false, edit: false, delete: false } },
      })
      expect(handle('Lead')).toHaveAttribute('title', 'Filter by pipeline to reorder')
      // without the move actions there is nothing left in the row menu, so no actions column
      expect(within(screen.getAllByRole('row')[1]).queryByRole('button', { name: 'Mais ações' })).not.toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('the handle column has a screen-reader header; no axe violations', async () => {
      setup()
      expect(screen.getByRole('columnheader', { name: 'Ordem' })).toBeInTheDocument()
      expect(await axe(screen.getByRole('table'))).toHaveNoViolations()
    })
  })
})
