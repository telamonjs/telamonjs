/**
 * Characterization tests for ListPageToolbar layout below `lg`.
 *
 * TabToolbar root is `grid grid-cols-2` below `lg` (TabToolbar.tsx). A bare
 * Refresh/Add button placed directly in that grid becomes a stretched grid
 * cell (half the toolbar wide, see consumer audit at 900px). The trailing
 * controls (Spacer, Counter, Add, Refresh) must therefore live in a single
 * `col-span-2 md:contents` flex group, same pattern as the filters row.
 */
import { act, fireEvent, render, screen, cleanup } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { ListPageToolbar } from './ListPageToolbar'
import { msg } from '../../i18n/msg'
import { withAppMessages } from '../../test/intl'
import type { ListConfig } from '../../types/crud'
import { chromeBands, expectChrome, expectSingleBorder } from '../../test/page-chrome'

const list = { searchPlaceholder: 'Buscar' } as ListConfig<unknown>

function renderToolbar(showAddButton = true, l: ListConfig<unknown> = list, wrapper?: ReturnType<typeof withAppMessages>) {
  return render(
    <ListPageToolbar
      list={l}
      localSearch=''
      onSearchChange={vi.fn()}
      toolbarFilters={{}}
      onFilterChange={vi.fn()}
      total={18}
      loading={false}
      isFetching={false}
      showAddButton={showAddButton}
      onAdd={vi.fn()}
      onRefresh={vi.fn(async () => undefined)}
    />,
    { wrapper }
  )
}

describe('ListPageToolbar (search)', () => {
  it('shows the search by default', () => {
    renderToolbar()
    expect(screen.getByPlaceholderText('Buscar')).toBeInTheDocument()
  })

  it('hides the New button with toolbar.showAdd false (the page has its own primary action)', () => {
    renderToolbar(true, { ...list, toolbar: { showAdd: false } })
    expect(screen.queryByTestId('toolbar-add-button')).not.toBeInTheDocument()
  })

  it('shows the New button by default and with toolbar.showAdd true', () => {
    renderToolbar(true, { ...list, toolbar: { showAdd: true } })
    expect(screen.getByTestId('toolbar-add-button')).toBeInTheDocument()
  })

  it('hides the search with toolbar.showSearch false, for lists filtered by selectors', () => {
    renderToolbar(true, { ...list, toolbar: { showSearch: false } })
    expect(screen.queryByPlaceholderText('Buscar')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Atualizar' })).toBeInTheDocument()
  })
})

describe('ListPageToolbar (trailing controls group)', () => {
  it('groups counter, add and refresh in one col-span-2 md:contents flex row', () => {
    renderToolbar()

    const refresh = screen.getByRole('button', { name: 'Atualizar' })
    const add = screen.getByTestId('toolbar-add-button')
    const counter = screen.getByText(/18 resultados/)

    const group = refresh.parentElement!
    expect(group.className).toContain('col-span-2')
    expect(group.className).toContain('md:contents')
    expect(group.className).toContain('flex')
    expect(add.parentElement).toBe(group)
    expect(counter.parentElement).toBe(group)
    // Refresh must never be a direct grid cell of the toolbar root
    expect(group.className).not.toContain('grid')
  })

  it('keeps the group when add button is hidden', () => {
    renderToolbar(false)
    const refresh = screen.getByRole('button', { name: 'Atualizar' })
    expect(refresh.parentElement!.className).toContain('md:contents')
  })
})

describe('ListPageToolbar counterLabel', () => {
  const app = {
    produtos: {
      counter: '{count, plural, one {# asset} other {# assets}}',
      plain: 'assets',
    },
  }
  const withCounter = (counterLabel: NonNullable<ListConfig<unknown>['toolbar']>['counterLabel']) =>
    ({ ...list, toolbar: { counterLabel } }) as ListConfig<unknown>

  it('string literal keeps the "{count} label" prefix (legacy)', () => {
    renderToolbar(false, withCounter('produtos'))
    expect(screen.getByText('18 produtos')).toBeInTheDocument()
  })

  it('function keeps the "{count} label" prefix (legacy)', () => {
    renderToolbar(false, withCounter(n => (n === 1 ? 'produto' : 'produtos')))
    expect(screen.getByText('18 produtos')).toBeInTheDocument()
  })

  it('MessageRef with ICU {count} gets count injected and no prefix', () => {
    renderToolbar(false, withCounter(msg('produtos.counter')), withAppMessages(app))
    expect(screen.getByText('18 assets')).toBeInTheDocument()
  })

  it('MessageRef without {count} keeps the prefix (refs that predate the injection)', () => {
    renderToolbar(false, withCounter(msg('produtos.plain')), withAppMessages(app))
    expect(screen.getByText('18 assets')).toBeInTheDocument()
  })
})

describe('ListPageToolbar export (consumer QA 7.3.1: Export missing in the 7.x toolbar)', () => {
  it('renders the Export menu when list.enableExport', () => {
    renderToolbar(false, { ...list, enableExport: true, columns: [] } as ListConfig<unknown>)
    expect(screen.getByRole('button', { name: /exportar/i })).toBeInTheDocument()
  })

  it('no Export without enableExport', () => {
    renderToolbar(false)
    expect(screen.queryByRole('button', { name: /exportar/i })).not.toBeInTheDocument()
  })

  it('list.onExport alone shows the menu, formats only, and calls the extras from useListPageExport', async () => {
    const { default: userEvent } = await import('@testing-library/user-event')
    const user = userEvent.setup()
    const onServerExport = vi.fn()
    render(
      <ListPageToolbar
        list={{ ...list, columns: [], onExport: vi.fn(), exportFormats: ['excel'] } as ListConfig<unknown>}
        localSearch=''
        onSearchChange={vi.fn()}
        toolbarFilters={{}}
        onFilterChange={vi.fn()}
        total={18}
        loading={false}
        isFetching={false}
        showAddButton={false}
        onAdd={vi.fn()}
        onRefresh={vi.fn(async () => undefined)}
        exportMenu={{ onServerExport }}
      />
    )
    await user.click(screen.getByTestId('export-menu-trigger'))
    expect(screen.queryByText('CSV (.csv)')).not.toBeInTheDocument()
    await user.click(screen.getByText('Excel (.xlsx)'))
    expect(onServerExport).toHaveBeenCalledWith('excel')
  })
})

describe('ListPageToolbar levels (7.14)', () => {
  const statusList = {
    searchPlaceholder: 'Buscar',
    toolbar: {
      filters: [
        {
          key: 'status',
          label: 'Status',
          options: [
            { value: 'todos', label: 'Todas' },
            { value: 'ABERTA', label: 'Em aberto' },
            { value: 'PENDENTE', label: 'A vencer', more: true },
          ],
        },
      ],
    },
  } as unknown as ListConfig<unknown>

  function renderLevels(
    props: Partial<React.ComponentProps<typeof ListPageToolbar>> = {}
  ) {
    const onFilterChange = vi.fn()
    render(
      <ListPageToolbar
        list={statusList}
        localSearch=''
        onSearchChange={vi.fn()}
        toolbarFilters={{}}
        onFilterChange={onFilterChange}
        total={3}
        loading={false}
        isFetching={false}
        showAddButton={false}
        onAdd={vi.fn()}
        onRefresh={vi.fn(async () => undefined)}
        {...props}
      />
    )
    return onFilterChange
  }

  it('`more` options stay out of the buttons; Filters button appears', () => {
    renderLevels()
    expect(screen.getByTestId('filter-button-ABERTA')).toBeInTheDocument()
    expect(screen.queryByTestId('filter-button-PENDENTE')).toBeNull()
    expect(screen.getByTestId('list-filters-trigger')).toBeInTheDocument()
  })

  it.each([
    ['PENDENTE', 'true'],
    ['ABERTA', 'false'],
  ])('a `more` option in the panel says whether it is on (status %s)', (status, pressed) => {
    renderLevels({ toolbarFilters: { status } })
    fireEvent.click(screen.getByTestId('list-filters-trigger'))
    expect(screen.getByTestId('list-filter-option-status-PENDENTE')).toHaveAttribute('aria-pressed', pressed)
  })

  it('active `more` option and activeFilters become removable chips', () => {
    const onClearFilters = vi.fn()
    const onRemove = vi.fn()
    const onFilterChange = renderLevels({
      toolbarFilters: { status: 'PENDENTE' },
      activeFilters: [{ key: 'cliente', label: 'Cliente: ACME', onRemove }],
      onClearFilters,
    })
    const chips = screen.getByTestId('list-active-filters')
    expect(chips).toHaveTextContent('Status: A vencer')
    expect(chips).toHaveTextContent('Cliente: ACME')
    expect(screen.getByTestId('list-filters-trigger')).toHaveTextContent('2')
    screen.getByRole('button', { name: /Limpar filtros$/ }).click()
    expect(onFilterChange).toHaveBeenCalledWith('status', 'todos')
    expect(onClearFilters).toHaveBeenCalled()
  })

  it('the active-filter row is the last toolbar band: opaque, one bottom border, casts the shadow', () => {
    renderLevels({ activeFilters: [{ key: 'cliente', label: 'Cliente: ACME', onRemove: vi.fn() }] })
    const bands = chromeBands()
    expect(bands).toHaveLength(2)
    expect(bands[1]).toBe(screen.getByTestId('list-active-filters'))
    bands.forEach(expectSingleBorder)
    bands.forEach(expectChrome)
    expect(bands[1]).toHaveClass('bg-background')
  })

  it('allValue: the first option is a button and resets go to allValue', () => {
    const allList = {
      searchPlaceholder: 'Buscar',
      toolbar: {
        filters: [
          {
            key: 'status',
            label: 'Status',
            allValue: 'ANY',
            options: [
              { value: 'ABERTA', label: 'Em aberto' },
              { value: 'PENDENTE', label: 'A vencer', more: true },
              { value: 'ANY', label: 'Todas' },
            ],
          },
        ],
      },
    } as unknown as ListConfig<unknown>
    const onFilterChange = renderLevels({
      list: allList,
      toolbarFilters: { status: 'PENDENTE' },
    })
    expect(screen.getByTestId('filter-button-ABERTA')).toBeInTheDocument()
    expect(screen.queryByTestId('filter-button-ANY')).toBeNull()
    screen.getByRole('button', { name: /Limpar filtros$/ }).click()
    expect(onFilterChange).toHaveBeenCalledWith('status', 'ANY')
  })

  it('helpTargets: Filters and Export carry theirs', () => {
    renderLevels({
      list: {
        ...statusList,
        columns: [],
        enableExport: true,
        toolbar: { ...statusList.toolbar, helpTargets: { filters: 'orders-filters', export: 'orders-export' } },
      } as ListConfig<unknown>,
    })
    expect(screen.getByTestId('list-filters-trigger')).toHaveAttribute('data-help-target', 'orders-filters')
    // on the trigger: the menu mock wraps the button instead of merging into it
    expect(screen.getByTestId('export-menu-trigger').closest('[data-help-target="orders-export"]')).not.toBeNull()
  })

  it('helpTargets: the "⋯" menu stands for the Export and Refresh inside it', () => {
    renderLevels({
      list: {
        ...statusList,
        columns: [],
        enableExport: true,
        toolbar: { ...statusList.toolbar, actionsMenu: true, helpTargets: { export: 'orders-export', refresh: 'orders-refresh' } },
      } as ListConfig<unknown>,
    })
    expect(screen.getByTestId('list-actions-menu')).toHaveAttribute('data-help-target', 'orders-export orders-refresh')
  })

  it('actionsMenu: one "⋯" button instead of export + refresh', () => {
    renderLevels({
      list: {
        ...statusList,
        columns: [],
        enableExport: true,
        toolbar: { ...statusList.toolbar, actionsMenu: true },
      } as ListConfig<unknown>,
    })
    expect(screen.getByTestId('list-actions-menu')).toBeInTheDocument()
    expect(screen.queryByTestId('export-menu-trigger')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Atualizar' })).toBeNull()
  })
})

describe('ListPageToolbar (status buttons with counts)', () => {
  const counted = {
    searchPlaceholder: 'Buscar',
    toolbar: {
      filters: [
        {
          key: 'status',
          label: 'Status',
          allValue: 'all',
          showAll: true,
          options: [
            { value: 'draft', label: 'Draft', count: 3, dot: 'bg-muted-foreground' },
            { value: 'sent', label: 'Sent', count: 0 },
            { value: 'void', label: 'Void', count: 1, more: true },
            { value: 'all', label: 'All', count: 4 },
          ],
        },
      ],
    },
  } as ListConfig<unknown>

  it('renders a button per option with its count, the all option last, `more` options out of the bar', () => {
    renderToolbar(false, counted)
    const bar = screen.getAllByRole('button').map(b => b.getAttribute('data-testid'))
    expect(bar.filter(id => id?.startsWith('filter-button-'))).toEqual(['filter-button-draft', 'filter-button-sent', 'filter-button-all'])
    expect(screen.getByTestId('filter-count-draft')).toHaveTextContent('3')
    expect(screen.getByTestId('filter-count-sent')).toHaveTextContent('0')
    expect(screen.getByTestId('filter-count-all')).toHaveTextContent('4')
    expect(screen.queryByTestId('filter-button-void')).not.toBeInTheDocument()
  })
})

describe('ListPageToolbar (row too narrow on desktop)', () => {
  const selectList = {
    searchPlaceholder: 'Buscar',
    toolbar: {
      filters: [
        { key: 'status', label: 'Status', options: [{ value: 'all', label: 'Todas' }, { value: 'open', label: 'Abertas' }] },
        { key: 'region', label: 'Região', displayMode: 'select', options: [{ value: 'all', label: 'Todas' }, { value: 'north', label: 'Norte' }] },
      ],
    },
  } as unknown as ListConfig<unknown>
  // the row's width at each stage (`data-collapsed` of the TabToolbar root); other elements 0
  let widths: Record<string, number> = {}
  let client = 0
  const spies: { mockRestore: () => void }[] = []
  afterEach(() => spies.splice(0).forEach(s => s.mockRestore()))
  function overflow(byStage: Record<string, number>, box: number) {
    widths = byStage
    client = box
    if (spies.length) return
    spies.push(
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
        const stage = this.dataset.collapsed ?? 'none'
        return this.className.includes('lg:flex ') ? (widths[stage] ?? widths.none ?? 0) : 0
      }),
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
        return this.className.includes('lg:flex ') ? client : 0
      })
    )
  }
  function renderSelect(l: ListConfig<unknown> = selectList, props: { toolbarMenu?: ReactNode } = {}) {
    render(
      <ListPageToolbar
        list={l}
        localSearch=''
        onSearchChange={vi.fn()}
        toolbarFilters={{ region: 'north' }}
        onFilterChange={vi.fn()}
        total={3}
        loading={false}
        isFetching={false}
        showAddButton
        onAdd={vi.fn()}
        onRefresh={vi.fn(async () => undefined)}
        {...props}
      />
    )
  }

  it.each([true, false])('a row that collapsed still has one "⋯", with the items of the app last (export: %s)', enableExport => {
    overflow({ none: 1600, filters: 1300, actions: 1000 }, 1100)
    renderSelect({ ...selectList, columns: [], enableExport } as unknown as ListConfig<unknown>, {
      toolbarMenu: <span>Import</span>,
    })
    expect(screen.getAllByTestId('list-actions-menu')).toHaveLength(1)
    const inOrder = screen.getByText('3 resultados').compareDocumentPosition(screen.getByText('Import'))
    expect(inOrder).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(screen.getAllByText('Atualizar')).toHaveLength(1)
  })

  it('moves the select filters into the Filters panel; status buttons and actions stay', () => {
    overflow({ none: 1600, filters: 1000 }, 1100)
    renderSelect()
    const trigger = screen.getByTestId('list-filters-trigger')
    expect(trigger).toHaveTextContent('1')
    expect(screen.getAllByText('Região')[0].closest('[data-testid="popover-content"]')).not.toBeNull()
    expect(screen.getByTestId('filter-button-open')).toBeInTheDocument()
    expect(screen.getByTestId('toolbar-add-button')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Atualizar' })).toBeInTheDocument()
  })

  it('keeps the select in the row when it fits, or with toolbar.collapse false', () => {
    overflow({ none: 800 }, 1100)
    renderSelect()
    expect(screen.queryByTestId('list-filters-trigger')).toBeNull()
    cleanup()
    overflow({ none: 1600 }, 1100)
    renderSelect({ ...selectList, toolbar: { ...selectList.toolbar, collapse: false } } as ListConfig<unknown>)
    expect(screen.queryByTestId('list-filters-trigger')).toBeNull()
  })

  it('without `collapse` the row wraps on a tablet, and scrolls sideways only from lg', () => {
    renderSelect({ ...selectList, toolbar: { ...selectList.toolbar, collapse: false } } as ListConfig<unknown>)
    expect(document.querySelector('[data-slot=page-toolbar]')).toHaveClass(
      'md:max-lg:flex-wrap', 'md:max-lg:overflow-x-visible', 'md:flex-nowrap', 'md:overflow-x-auto'
    )
    cleanup()
    renderSelect(selectList)
    expect(document.querySelector('[data-slot=page-toolbar]')).not.toHaveClass('md:max-lg:flex-wrap')
  })

  it('then moves the counter, Export and Refresh into the "⋯" menu; status buttons and Add stay', async () => {
    overflow({ none: 1600, filters: 1300, actions: 1000 }, 1100)
    renderSelect({ ...selectList, columns: [], enableExport: true } as unknown as ListConfig<unknown>)
    expect(screen.getByTestId('filter-button-open')).toBeInTheDocument()
    expect(screen.getByTestId('toolbar-add-button')).toBeInTheDocument()
    expect(screen.getByTestId('list-actions-menu')).toBeInTheDocument()
    expect(screen.queryByTestId('export-menu-trigger')).toBeNull()
    expect(screen.getByText('3 resultados').closest('[data-testid="dropdown-label"]')).not.toBeNull()
    // the counter left the row: only the menu's copy remains
    expect(screen.getAllByText(/3 resultados/)).toHaveLength(1)
    expect(screen.getByText('Atualizar').closest('[data-testid="dropdown-item"]')).not.toBeNull()
  })

  it('without export the "⋯" menu holds the counter and Refresh', () => {
    overflow({ none: 1600, filters: 1300, actions: 1000 }, 1100)
    renderSelect()
    expect(screen.getByTestId('list-actions-menu')).toBeInTheDocument()
    expect(screen.getByText('3 resultados').closest('[data-testid="dropdown-label"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Atualizar' })).toBeNull()
  })

  it('then turns the status buttons into a dropdown, and wraps as the last resort', () => {
    overflow({ none: 1600, filters: 1300, actions: 1200, status: 1000 }, 1100)
    renderSelect()
    expect(screen.queryByTestId('filter-button-open')).toBeNull()
    const status = screen.getAllByTestId('toolbar-filter-select-trigger').filter(b => b.textContent?.includes('Status:'))
    expect(status).toHaveLength(1)
    cleanup()
    overflow({ none: 1600 }, 1100)
    renderSelect()
    const row = screen.getByPlaceholderText('Buscar').closest('[data-collapsed]')!
    expect(row).toHaveAttribute('data-collapsed', 'wrap')
    expect(row.className).toContain('md:flex-wrap')
  })

  it('is whole again after a phone width in between (a tablet that turns)', () => {
    let phone = false
    const told = new Set<(e: { matches: boolean }) => void>()
    vi.stubGlobal('matchMedia', () => ({
      matches: phone,
      addEventListener: (_: string, cb: (e: { matches: boolean }) => void) => told.add(cb),
      removeEventListener: (_: string, cb: (e: { matches: boolean }) => void) => told.delete(cb),
    }))
    const turn = (to: boolean) =>
      act(() => {
        phone = to
        told.forEach(cb => cb({ matches: to }))
      })
    overflow({ none: 1600, filters: 1300, actions: 1000 }, 1100)
    renderSelect()
    expect(screen.getByTestId('list-actions-menu')).toBeInTheDocument()
    turn(true)
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeInTheDocument()
    overflow({ none: 1000 }, 1100)
    turn(false)
    expect(screen.queryByTestId('list-actions-menu')).toBeNull()
    expect(screen.queryByTestId('list-filters-trigger')).toBeNull()
    expect(screen.getByRole('button', { name: 'Atualizar' })).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  describe('with a title in the row', () => {
    const titled = { ...selectList, toolbar: { ...selectList.toolbar, title: 'Pedidos' } } as ListConfig<unknown>

    it('gives the title its whole width first: the counter leaves before it is cut, the select stays', () => {
      overflow({ none: 1200, actions: 1000 }, 1100)
      renderSelect(titled)
      expect(screen.getByTestId('list-actions-menu')).toBeInTheDocument()
      expect(screen.getByText('3 resultados').closest('[data-testid="dropdown-label"]')).not.toBeNull()
      expect(screen.queryByTestId('list-filters-trigger')).toBeNull()
      expect(screen.getByRole('heading', { name: 'Pedidos' }).className).toContain('md:basis-28')
    })

    it('counts the whole title while nothing left the row', () => {
      overflow({ none: 800 }, 1100)
      renderSelect(titled)
      expect(screen.getByRole('heading', { name: 'Pedidos' }).className).not.toContain('basis-28')
      expect(screen.queryByTestId('list-actions-menu')).toBeNull()
    })

    it('then the select filters move, the actions still in the menu', () => {
      overflow({ none: 1600, actions: 1300, filters: 1000 }, 1100)
      renderSelect(titled)
      expect(screen.getByTestId('list-filters-trigger')).toHaveTextContent('1')
      expect(screen.getByTestId('list-actions-menu')).toBeInTheDocument()
      expect(screen.getByTestId('filter-button-open')).toBeInTheDocument()
    })
  })

  it('measures the row after the actions left it: stops at "actions" when that fits, and comes back', () => {
    // Width from what is really rendered: the actions in the row cost 300, status buttons 400 (130 as a dropdown)
    let box = 900
    const observers: Array<() => void> = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private cb: () => void) {}
        observe() {
          observers.push(this.cb)
        }
        unobserve() {}
        disconnect() {}
      }
    )
    spies.push(
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
        if (!this.className.includes('lg:flex ')) return 0
        const actions = this.querySelector('[data-testid="list-actions-menu"]') ? 40 : 300
        const status = this.querySelector('[data-testid="filter-button-open"]') ? 400 : 130
        return 300 + actions + status
      }),
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
        return this.className.includes('lg:flex ') ? box : 0
      })
    )
    renderSelect({ ...selectList, columns: [], enableExport: true } as unknown as ListConfig<unknown>)
    const row = () => screen.getByPlaceholderText('Buscar').closest('[data-collapsed]')
    expect(row()).toHaveAttribute('data-collapsed', 'actions')
    expect(screen.getByTestId('filter-button-open')).toBeInTheDocument()
    box = 1000
    act(() => observers.forEach(cb => cb()))
    expect(row()).toBeNull()
    expect(screen.getByTestId('export-menu-trigger')).toBeInTheDocument()
    vi.unstubAllGlobals()
  })
})
