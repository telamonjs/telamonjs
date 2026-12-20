import { describe, it, expect, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { FlatTable, type FlatTableColumn } from './flat-table'
import { msg } from '../../i18n/msg'

expect.extend(axeMatchers)

type Row = { id: string; name: string; qty: number; customer: { name: string } }
const rows: Row[] = [
  { id: 'a', name: 'Widget', qty: 3, customer: { name: 'Acme' } },
  { id: 'b', name: 'Gadget', qty: 0, customer: { name: 'Globex' } },
]
const columns: Array<FlatTableColumn<Row> | false> = [
  { key: 'name', header: 'Item' },
  { key: 'customer.name', header: msg('telamonjs.common.save') },
  { key: 'qty', header: 'Quantity', className: 'text-right', render: (r) => `${r.qty} pcs` },
  false,
]

describe('FlatTable', () => {
  describe('Rendering', () => {
    it('renders headers, row[key], dot paths and render()', () => {
      render(<FlatTable data={rows} columns={columns} rowKey={(r) => r.id} />)
      expect(screen.getAllByRole('columnheader')).toHaveLength(3)
      expect(screen.getByRole('columnheader', { name: 'Quantity' })).toHaveClass('text-right')
      expect(screen.getByRole('cell', { name: 'Widget' })).toBeInTheDocument()
      expect(screen.getByRole('cell', { name: 'Globex' })).toBeInTheDocument() // dot path
      expect(screen.getByRole('cell', { name: '3 pcs' })).toHaveClass('text-right')
    })

    it('resolves a msg() header', () => {
      render(<FlatTable data={rows} columns={columns} />)
      expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent('Salvar')
    })

    it('sticky header by default, off with stickyHeader={false}', () => {
      const { container, rerender } = render(<FlatTable data={rows} columns={columns} />)
      expect(container.querySelector('thead')).toHaveClass('sticky', 'top-0')
      rerender(<FlatTable data={rows} columns={columns} stickyHeader={false} />)
      expect(container.querySelector('thead')).not.toHaveClass('sticky')
    })

    it('headerClassName goes on the th only', () => {
      render(<FlatTable data={rows} columns={[{ key: 'name', header: 'Item', className: 'left-0', headerClassName: 'bg-muted' }]} />)
      expect(screen.getByRole('columnheader')).toHaveClass('left-0', 'bg-muted')
      expect(screen.getByRole('cell', { name: 'Widget' })).not.toHaveClass('bg-muted')
    })

    it('renders the footer inside the box', () => {
      render(<FlatTable data={rows} columns={columns} footer={<p>truncated</p>} />)
      expect(screen.getByText('truncated')).toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('a row click calls onRowClick; a click on a button inside the row does not', () => {
      const open = vi.fn()
      render(
        <FlatTable
          data={rows}
          columns={[{ key: 'name', header: 'Item' }, { key: 'x', header: 'Actions', render: () => <button type='button'>act</button> }]}
          onRowClick={open}
        />
      )
      fireEvent.click(screen.getByRole('cell', { name: 'Widget' }))
      expect(open).toHaveBeenCalledWith(rows[0])
      fireEvent.click(screen.getAllByRole('button', { name: 'act' })[1])
      expect(open).toHaveBeenCalledTimes(1)
    })

    it('Enter and Space on a focused row activate it', () => {
      const open = vi.fn()
      render(<FlatTable data={rows} columns={columns} onRowClick={open} rowLabel={(r) => `Open ${r.name}`} />)
      const row = screen.getByLabelText('Open Gadget')
      expect(row).toHaveAttribute('tabindex', '0')
      fireEvent.keyDown(row, { key: 'Enter' })
      fireEvent.keyDown(row, { key: ' ' })
      fireEvent.keyDown(row, { key: 'a' })
      expect(open).toHaveBeenCalledTimes(2)
    })

    it('rows are not focusable without onRowClick', () => {
      render(<FlatTable data={rows} columns={columns} />)
      const body = screen.getAllByRole('rowgroup')[1]
      for (const tr of within(body).getAllByRole('row')) expect(tr).not.toHaveAttribute('tabindex')
    })
  })

  describe('Edge Cases', () => {
    it('no rows: the EmptyState with `empty`, nothing without it', () => {
      const { container, rerender } = render(<FlatTable data={[] as Row[]} columns={columns} empty={{ title: 'No items', description: 'Add one' }} />)
      expect(screen.getByText('No items')).toBeInTheDocument()
      expect(container.querySelector('table')).toBeNull()
      rerender(<FlatTable data={[] as Row[]} columns={columns} />)
      expect(container.innerHTML).toBe('')
    })

    it('a missing value shows "-"', () => {
      render(<FlatTable data={[{ id: 'x' }]} columns={[{ key: 'missing', header: 'M' }]} />)
      expect(screen.getByRole('cell', { name: '-' })).toBeInTheDocument()
    })
  })

  describe('Selected row', () => {
    it('isRowSelected marks that row only', () => {
      render(<FlatTable data={rows} columns={columns} rowKey={(r) => r.id} isRowSelected={(r) => r.id === rows[1].id} />)
      const body = screen.getAllByRole('rowgroup')[1]
      const [first, second] = within(body).getAllByRole('row')
      expect(second).toHaveAttribute('aria-selected', 'true')
      expect(second).toHaveAttribute('data-state', 'selected')
      expect(second.className).toContain('bg-primary/10')
      expect(first).not.toHaveAttribute('aria-selected')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations with clickable rows', async () => {
      const { container } = render(<FlatTable data={rows} columns={columns} onRowClick={() => {}} rowLabel={(r) => r.name} />)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
