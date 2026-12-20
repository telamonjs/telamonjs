/**
 * ListPage toolbar on a phone (< 768px): two rows instead of one per control.
 * Row 1: search + a Filters icon button (count of active filters) that opens a
 * Sheet with every non-status filter (toolbarPrepend, select filters, `more`
 * options, filtersPanel). Row 2: status buttons, then icon-only Export and
 * Refresh and the labelled create button. The counter is small text.
 * Desktop keeps the one-row toolbar (ListPageToolbar.test.tsx).
 */
import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ListPageToolbar } from './ListPageToolbar'
import type { ListConfig } from '../../types/crud'
import { chromeBands, expectChrome, expectSingleBorder } from '../../test/page-chrome'

let mockIsMobile = true
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))

type Row = { id: string; name: string }

const list = {
  searchPlaceholder: 'Search',
  columns: [{ accessorKey: 'name', header: 'Name' }],
  enableExport: true,
  toolbar: {
    filters: [
      {
        key: 'status',
        options: [
          { value: 'all', label: 'All' },
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
        ],
      },
      {
        key: 'region',
        label: 'Region',
        displayMode: 'select',
        options: [
          { value: 'all', label: 'All regions' },
          { value: 'north', label: 'North' },
        ],
      },
    ],
  },
} as unknown as ListConfig<Row>

function renderToolbar(filters: Record<string, string> = {}) {
  return render(
    <ListPageToolbar<Row>
      list={list}
      localSearch=''
      onSearchChange={vi.fn()}
      toolbarFilters={filters}
      onFilterChange={vi.fn()}
      total={42}
      loading={false}
      isFetching={false}
      showAddButton
      onAdd={vi.fn()}
      onRefresh={vi.fn(async () => undefined)}
      toolbarPrepend={<span data-testid='customer-select'>All customers</span>}
      filtersPanel={<span data-testid='panel-field'>Due date</span>}
      exportData={[]}
    />
  )
}

beforeEach(() => {
  mockIsMobile = true
})

describe('ListPageToolbar on mobile', () => {
  it('keeps the non-status filters out of the toolbar until the Filters sheet opens', () => {
    renderToolbar()
    expect(screen.queryByTestId('customer-select')).not.toBeInTheDocument()
    expect(screen.queryByText(/Region/)).not.toBeInTheDocument()
    expect(screen.queryByTestId('panel-field')).not.toBeInTheDocument()

    const trigger = screen.getByTestId('list-filters-trigger')
    expect(trigger).toHaveAttribute('aria-label', 'Filtros')
    expect(trigger).toHaveClass('h-10', 'w-10')
    fireEvent.click(trigger)

    const sheet = screen.getByRole('dialog')
    expect(within(sheet).getByTestId('customer-select')).toBeInTheDocument()
    expect(within(sheet).getByText(/Region/)).toBeInTheDocument()
    expect(within(sheet).getByTestId('panel-field')).toBeInTheDocument()
  })

  it('row 1 is the search and the Filters button', () => {
    renderToolbar()
    const row1 = screen.getByPlaceholderText('Search').closest('[data-slot="list-toolbar-row"]')!
    expect(row1).toContainElement(screen.getByTestId('list-filters-trigger'))
  })

  it('row 2: status buttons inline, icon-only Export/Refresh, the create button keeps its label', () => {
    renderToolbar()
    const status = screen.getByTestId('filter-button-active')
    const row2 = status.closest('[data-slot="list-toolbar-row"]')!
    const exportBtn = screen.getByTestId('export-menu-trigger')
    expect(exportBtn).toHaveAttribute('aria-label', 'Exportar')
    expect(exportBtn).not.toHaveTextContent('Exportar')
    expect(exportBtn).toHaveClass('h-10', 'w-10')
    const refresh = screen.getByRole('button', { name: 'Atualizar' })
    expect(refresh).toHaveClass('h-10', 'w-10')
    const add = screen.getByTestId('toolbar-add-button')
    expect(add).toHaveTextContent('Novo')
    for (const el of [exportBtn, refresh, add]) expect(row2).toContainElement(el)
  })

  it('counts the active filters on the Filters button (select + panel chips)', () => {
    renderToolbar({ region: 'north' })
    expect(within(screen.getByTestId('list-filters-trigger')).getByText('1')).toBeInTheDocument()
  })

  it('the phone toolbar is one chrome band with one bottom border', () => {
    renderToolbar()
    const bands = chromeBands()
    expect(bands.map(b => b.dataset.slot)).toEqual(['page-toolbar'])
    expectSingleBorder(bands[0])
    expectChrome(bands[0])
  })

  it('shows the counter as small text', () => {
    renderToolbar()
    expect(screen.getByText(/42/)).toHaveClass('text-xs')
  })

  it('desktop is unchanged: filters inline, Export with its label', () => {
    mockIsMobile = false
    renderToolbar()
    expect(screen.getByTestId('customer-select')).toBeInTheDocument()
    expect(screen.getByTestId('export-menu-trigger')).toHaveTextContent('Exportar')
    expect(document.querySelector('[data-slot="list-toolbar-row"]')).toBeNull()
  })
})
