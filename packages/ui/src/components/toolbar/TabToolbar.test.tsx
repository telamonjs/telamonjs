import { createPortal } from 'react-dom'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { TabToolbar } from './TabToolbar'

// The real Radix trigger, so the accessible name is checked on the actual combobox
vi.unmock('../../ui/select')
vi.unmock('../../ui/popover')

describe('TabToolbar.AutoRefresh', () => {
  it('shows "Ao vivo" with the last update time and never spins', () => {
    const { container } = render(
      <TabToolbar.AutoRefresh
        enabled
        onToggle={vi.fn()}
        updatedAt={new Date('2026-10-01T15:21:00-03:00')} // instante fixo: o setup formata em America/Sao_Paulo, o runner do CI roda em UTC
      />
    )
    const btn = screen.getByTestId('toolbar-auto-refresh-toggle')
    expect(btn).toHaveTextContent('Ao vivo')
    expect(btn).toHaveTextContent('15:21')
    expect(btn).toHaveAttribute('aria-pressed', 'true')
    expect(container.querySelector('.animate-spin')).toBeNull()
  })

  it('shows "Pausado" when disabled and toggles on click', () => {
    const onToggle = vi.fn()
    render(<TabToolbar.AutoRefresh enabled={false} onToggle={onToggle} />)
    const btn = screen.getByTestId('toolbar-auto-refresh-toggle')
    expect(btn).toHaveTextContent('Pausado')
    expect(btn).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(btn)
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('omits the time when updatedAt is 0 (react-query before first fetch)', () => {
    render(<TabToolbar.AutoRefresh enabled onToggle={vi.fn()} updatedAt={0} />)
    expect(screen.getByTestId('toolbar-auto-refresh-toggle')).not.toHaveTextContent('·')
  })
})

describe('TabToolbar.FilterSelect', () => {
  it('shows the count next to each option', async () => {
    render(
      <TabToolbar.FilterSelect
        label='Conexão'
        value='todos'
        onChange={vi.fn()}
        options={[
          { value: 'todos', label: 'Todos' },
          { value: 'online', label: 'Online', dot: 'bg-green-500', count: 1015 },
        ]}
      />
    )
    await userEvent.click(screen.getByTestId('toolbar-filter-select-trigger'))
    expect(screen.getByTestId('filter-select-option-online')).toHaveTextContent('1.015')
  })

  it.each([
    ['one option', [{ value: 'open', label: 'Open' }]],
    ['no option', []],
  ])('a neutral option with an empty label reads "Todos" (%s)', async (_, rest) => {
    render(
      <TabToolbar.FilterSelect
        label='Status'
        value='all'
        onChange={vi.fn()}
        options={[{ value: 'all', label: '' }, ...rest]}
      />
    )
    const trigger = screen.getByTestId('toolbar-filter-select-trigger')
    expect(trigger).toHaveTextContent('Status:Todos')
    await userEvent.click(trigger)
    expect(screen.getByTestId('filter-select-option-all')).toHaveTextContent('Todos')
  })
})

describe('TabToolbar.FilterButtons', () => {
  const options = [
    { value: 'ACTIVE', label: 'Active' },
    { value: 'INACTIVE', label: 'Inactive' },
    { value: 'ANY', label: 'Any' },
  ]

  it('without allValue the first option is the hidden reset', () => {
    const onChange = vi.fn()
    render(<TabToolbar.FilterButtons options={options} value='INACTIVE' onChange={onChange} />)
    expect(screen.queryByTestId('filter-button-ACTIVE')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('filter-button-INACTIVE'))
    expect(onChange).toHaveBeenCalledWith('ACTIVE')
  })

  it('with allValue only that option is hidden and an active button toggles back to it', () => {
    const onChange = vi.fn()
    render(
      <TabToolbar.FilterButtons options={options} value='ACTIVE' onChange={onChange} allValue='ANY' />
    )
    expect(screen.queryByTestId('filter-button-ANY')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('filter-button-ACTIVE'))
    expect(onChange).toHaveBeenCalledWith('ANY')
    fireEvent.click(screen.getByTestId('filter-button-INACTIVE'))
    expect(onChange).toHaveBeenLastCalledWith('INACTIVE')
  })

  describe('counts and showAll', () => {
    const counted = [
      { value: 'open', label: 'Open', count: 4 },
      { value: 'closed', label: 'Closed', count: 0 },
      { value: 'all', label: 'All', count: 4 },
      { value: 'none', label: 'None' },
    ]
    const buttons = () => screen.getAllByRole('button').map(b => b.getAttribute('data-testid'))

    it('shows the count after the label, 0 included, nothing without one', () => {
      render(<TabToolbar.FilterButtons options={counted} value='all' onChange={vi.fn()} allValue='all' />)
      expect(screen.getByTestId('filter-count-open')).toHaveTextContent('4')
      expect(screen.getByTestId('filter-count-closed')).toHaveTextContent('0')
      expect(screen.queryByTestId('filter-count-none')).not.toBeInTheDocument()
    })

    it('showAll renders the all option as the LAST button, with its count', () => {
      render(<TabToolbar.FilterButtons options={counted} value='open' onChange={vi.fn()} allValue='all' showAll />)
      expect(buttons()).toEqual(['filter-button-open', 'filter-button-closed', 'filter-button-none', 'filter-button-all'])
      expect(screen.getByTestId('filter-count-all')).toHaveTextContent('4')
    })

    it("showAll='start' renders it as the FIRST button, and the others still toggle back to it", () => {
      const onChange = vi.fn()
      render(<TabToolbar.FilterButtons options={counted} value='open' onChange={onChange} allValue='all' showAll='start' />)
      const buttons = screen.getAllByRole('button')
      expect(buttons[0]).toHaveAttribute('data-testid', 'filter-button-all')
      expect(buttons[0]).toHaveClass('rounded-l-md')
      fireEvent.click(screen.getByTestId('filter-button-open'))
      expect(onChange).toHaveBeenCalledWith('all')
    })

    it('without showAll the all option stays hidden', () => {
      render(<TabToolbar.FilterButtons options={counted} value='open' onChange={vi.fn()} allValue='all' />)
      expect(screen.queryByTestId('filter-button-all')).not.toBeInTheDocument()
    })

    it('the all button selects it; a click on the active one keeps it; the others toggle back to it', () => {
      const onChange = vi.fn()
      const { rerender } = render(
        <TabToolbar.FilterButtons options={counted} value='open' onChange={onChange} allValue='all' showAll />
      )
      fireEvent.click(screen.getByTestId('filter-button-all'))
      expect(onChange).toHaveBeenLastCalledWith('all')
      fireEvent.click(screen.getByTestId('filter-button-open'))
      expect(onChange).toHaveBeenLastCalledWith('all')
      rerender(<TabToolbar.FilterButtons options={counted} value='all' onChange={onChange} allValue='all' showAll />)
      fireEvent.click(screen.getByTestId('filter-button-all'))
      expect(onChange).toHaveBeenLastCalledWith('all')
    })

    it('showAll without allValue moves the first option to the end', () => {
      render(<TabToolbar.FilterButtons options={options} value='ACTIVE' onChange={vi.fn()} showAll />)
      expect(buttons()).toEqual(['filter-button-INACTIVE', 'filter-button-ANY', 'filter-button-ACTIVE'])
    })
  })
})

describe('TabToolbar.StatsPills', () => {
  const Icon = ({ className }: { className?: string }) => <svg className={className} />

  it('formats a number and shows a text value as is, with its title', () => {
    render(
      <TabToolbar.StatsPills
        items={[
          { key: 'queue', label: 'Na fila', value: 1234, icon: Icon, color: 'text-blue-600' },
          { key: 'oldest', label: 'Espera mais antiga', value: '2 h 08 min', title: 'Desde 13:52', icon: Icon, color: 'text-amber-600' },
        ]}
      />
    )
    expect(screen.getByText('1.234')).toBeInTheDocument()
    expect(screen.getByText('2 h 08 min')).toBeInTheDocument()
    expect(screen.getByText('Espera mais antiga').parentElement).toHaveAttribute('title', 'Desde 13:52')
  })

  it('helpTarget marks one box around all the pills; without it they stay loose in the row', () => {
    const items = [
      { key: 'a', label: 'Online', value: 3, icon: Icon, color: '' },
      { key: 'b', label: 'Offline', value: 1, icon: Icon, color: '' },
    ]
    const { container, rerender } = render(<TabToolbar.StatsPills items={items} helpTarget='live.totals' />)
    const box = container.querySelector('[data-help-target="live.totals"]')
    expect(box).toContainElement(screen.getByText('Online'))
    expect(box).toContainElement(screen.getByText('Offline'))
    rerender(<TabToolbar.StatsPills items={items} />)
    expect(screen.getByText('Online').parentElement!.parentElement).toBe(container)
  })

  it('skips an empty text value like a missing number', () => {
    const { container } = render(
      <TabToolbar.StatsPills items={[{ key: 'x', label: 'X', value: '', icon: Icon, color: '' }]} />
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('TabToolbar.Select', () => {
  const options = [
    { value: 'all', label: 'Retirada e entrega' },
    { value: 'pickup', label: 'Retirada' },
  ]

  it('names the combobox with aria-label', () => {
    render(
      <TabToolbar.Select aria-label='Entrega' options={options} value='all' onChange={vi.fn()} />
    )
    expect(screen.getByRole('combobox', { name: 'Entrega' })).toHaveTextContent(
      'Retirada e entrega'
    )
  })

  it('marks the trigger as a help target', () => {
    render(
      <TabToolbar.Select aria-label='Entrega' helpTarget='orders.delivery' options={options} value='all' onChange={vi.fn()} />
    )
    expect(screen.getByRole('combobox', { name: 'Entrega' })).toHaveAttribute('data-help-target', 'orders.delivery')
  })
})

it('PeriodSelector takes a helpTarget, on the group', () => {
  render(<TabToolbar.PeriodSelector aria-label='Period' helpTarget='sales.period' options={[{ value: '7d', label: '7d' }]} value='7d' onChange={vi.fn()} />)
  expect(screen.getByRole('group', { name: 'Period' })).toHaveAttribute('data-help-target', 'sales.period')
})

describe('TabToolbar.PeriodSelector', () => {
  it('has a calendar before the buttons, or no icon with null', () => {
    const show = (icon?: null) =>
      render(
        <TabToolbar.PeriodSelector icon={icon} options={[{ value: '7d', label: '7 dias' }]} value='7d' onChange={vi.fn()} />
      ).container.querySelector('svg')
    expect(show()).toBeInTheDocument()
    expect(show(null)).toBeNull()
  })

  it('names the group with aria-label and marks the chosen period', () => {
    const options = [
      { value: '7d', label: '7 dias' },
      { value: '30d', label: '30 dias' },
    ]
    render(
      <TabToolbar.PeriodSelector aria-label='Período' options={options} value='30d' onChange={vi.fn()} />
    )
    expect(screen.getByRole('group', { name: 'Período' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '30 dias' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '7 dias' })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe("TabToolbar collapse='auto'", () => {
  // `byStage`: the row's width at each stage (`data-collapsed`), else `scroll`
  const box: { scroll: number; client: number; byStage?: Record<string, number> } = { scroll: 0, client: 0 }
  const observed = new Map<Element, () => void>()
  const resize = () => observed.get(screen.getByPlaceholderText('Search').parentElement!.parentElement!)?.()
  beforeEach(() => {
    box.byStage = undefined
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return box.byStage?.[this.dataset.collapsed ?? 'none'] ?? box.scroll
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => box.client)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private cb: () => void) {}
        observe(el: Element) {
          observed.set(el, this.cb)
        }
        unobserve() {}
        disconnect() {}
      }
    )
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const toolbar = (collapse?: 'auto') => (
    <TabToolbar collapse={collapse}>
      <TabToolbar.Search placeholder='Search' value='' onChange={vi.fn()} />
      <TabToolbar.Secondary active={1}>
        <span>Region select</span>
      </TabToolbar.Secondary>
      <TabToolbar.Secondary>
        <span>Pills</span>
      </TabToolbar.Secondary>
      <TabToolbar.Refresh onClick={vi.fn()} />
    </TabToolbar>
  )

  it('keeps every control in the row while it fits', () => {
    box.scroll = 500
    box.client = 800
    render(toolbar('auto'))
    expect(screen.getByText('Region select')).toBeInTheDocument()
    expect(screen.queryByTestId('toolbar-more-filters')).not.toBeInTheDocument()
  })

  it('moves the secondary controls into "Filters (n)" when the row overflows, and back when it fits', async () => {
    box.scroll = 900
    box.client = 600
    render(toolbar('auto'))
    const more = screen.getByTestId('toolbar-more-filters')
    expect(more).toHaveTextContent('Filtros (1)')
    expect(screen.queryByText('Region select')).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument()
    await userEvent.click(more)
    expect(await screen.findByText('Region select')).toBeInTheDocument()
    expect(screen.getByText('Pills')).toBeInTheDocument()

    box.client = 950
    act(() => resize())
    expect(screen.queryByTestId('toolbar-more-filters')).not.toBeInTheDocument()
    expect(screen.getByText('Region select')).toBeInTheDocument()
  })

  it('finds Secondary inside a fragment and reports the state', () => {
    box.byStage = { none: 900, filters: 500 }
    box.client = 600
    const onCollapsedChange = vi.fn()
    render(
      <TabToolbar collapse='auto' onCollapsedChange={onCollapsedChange}>
        <>
          <TabToolbar.Secondary>
            <span>Region select</span>
          </TabToolbar.Secondary>
        </>
        <TabToolbar.Refresh onClick={vi.fn()} />
      </TabToolbar>
    )
    expect(screen.getByTestId('toolbar-more-filters')).toBeInTheDocument()
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true, 'filters')
  })

  const statuses = [
    { value: 'all', label: 'All', count: 9 },
    { value: 'open', label: 'Open', dot: 'bg-green-500', count: 4 },
    { value: 'closed', label: 'Closed', count: 5 },
  ]
  const withStatus = () => (
    <TabToolbar collapse='auto'>
      <TabToolbar.Search placeholder='Search' value='' onChange={vi.fn()} />
      <TabToolbar.FilterButtons label='Status' options={statuses} value='open' onChange={vi.fn()} />
      <TabToolbar.Secondary>
        <span>Region select</span>
      </TabToolbar.Secondary>
      <TabToolbar.Refresh onClick={vi.fn()} />
    </TabToolbar>
  )

  it('keeps the status buttons while the Filters stage is enough', () => {
    box.byStage = { none: 900, filters: 580 }
    box.client = 600
    render(withStatus())
    expect(screen.getByRole('group', { name: 'Status' })).toBeInTheDocument()
    expect(screen.getByTestId('filter-button-open')).toBeInTheDocument()
  })

  it('turns the status buttons into a dropdown, dots and counts kept, when the row still does not fit', async () => {
    box.byStage = { none: 900, filters: 800, actions: 800, status: 560 }
    box.client = 600
    const { container } = render(withStatus())
    expect(container.firstElementChild).toHaveAttribute('data-collapsed', 'status')
    expect(screen.queryByTestId('filter-button-open')).not.toBeInTheDocument()
    const trigger = screen.getByTestId('toolbar-filter-select-trigger')
    expect(trigger).toHaveTextContent('Status:')
    expect(trigger).toHaveTextContent('Open')
    await userEvent.hover(trigger)
    expect(await screen.findByTestId('filter-select-option-all')).toHaveTextContent('9')
    expect(screen.getByTestId('filter-select-option-open')).toHaveTextContent('4')
    // as a dropdown it still says which one is on
    expect(screen.getByRole('listbox', { name: 'Status' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Open/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('option', { name: /All/ })).toHaveAttribute('aria-selected', 'false')
  })

  it('wraps onto a second line as the last stage, children never shrinking', () => {
    box.scroll = 900
    box.client = 600
    const { container } = render(withStatus())
    const row = container.firstElementChild!
    expect(row).toHaveAttribute('data-collapsed', 'wrap')
    expect(row.className).toContain('lg:flex-wrap')
    expect(row.className).toContain('lg:[&>*]:shrink-0')
  })

  it('comes back one stage at a time as the box widens', () => {
    box.byStage = { none: 900, filters: 800, actions: 800, status: 700, wrap: 600 }
    box.client = 600
    const { container } = render(withStatus())
    const row = container.firstElementChild!
    expect(row).toHaveAttribute('data-collapsed', 'wrap')
    box.client = 750
    act(() => resize())
    expect(row).toHaveAttribute('data-collapsed', 'status')
    box.client = 1000
    act(() => resize())
    expect(row).not.toHaveAttribute('data-collapsed')
    expect(screen.getByTestId('filter-button-open')).toBeInTheDocument()
  })

  it('collapses when content grows after mount (counts that load)', () => {
    box.scroll = 500
    box.client = 600
    const { container, rerender } = render(withStatus())
    expect(container.firstElementChild).not.toHaveAttribute('data-collapsed')
    box.byStage = { none: 700, filters: 580 }
    rerender(withStatus())
    expect(container.firstElementChild).toHaveAttribute('data-collapsed', 'filters')
  })

  it('collapses when an action portaled into the row arrives without the toolbar rendering again', async () => {
    box.scroll = 500
    box.client = 600
    const slot = document.createElement('div')
    const { container } = render(
      <TabToolbar collapse='auto'>
        <TabToolbar.Search placeholder='Search' value='' onChange={vi.fn()} />
        <div ref={el => void el?.append(slot)} />
      </TabToolbar>
    )
    const action = render(<>{createPortal(null, slot)}</>)
    expect(container.firstElementChild).not.toHaveAttribute('data-collapsed')
    box.byStage = { none: 700, filters: 580 }
    action.rerender(<>{createPortal(<button type='button'>New</button>, slot)}</>)
    await waitFor(() => expect(container.firstElementChild).toHaveAttribute('data-collapsed', 'filters'))
  })

  it('without collapse the row never collapses', () => {
    box.scroll = 900
    box.client = 600
    render(toolbar())
    expect(screen.queryByTestId('toolbar-more-filters')).not.toBeInTheDocument()
    expect(screen.getByText('Pills')).toBeInTheDocument()
  })
})

describe('TabToolbar.StatsPills', () => {
  it('has the height of the other toolbar controls', () => {
    const Icon = () => null
    render(<TabToolbar.StatsPills items={[{ key: 'a', label: 'Online', value: 3, icon: Icon, color: '' }]} />)
    expect(screen.getByText('Online').parentElement).toHaveClass('h-10', 'md:h-8')
  })
})

describe('TabToolbar control height', () => {
  it('gives every control the same height: h-10 on phones (touch), h-8 from md', () => {
    const Icon = () => null
    const { container } = render(
      <TabToolbar>
        <TabToolbar.Search placeholder='Search' value='' onChange={vi.fn()} />
        <TabToolbar.Select aria-label='Region' options={[{ value: 'a', label: 'A' }]} value='a' onChange={vi.fn()} />
        <TabToolbar.FilterButtons
          label='Status'
          options={[{ value: 'all', label: 'All' }, { value: 'on', label: 'On', count: 2 }]}
          value='all'
          onChange={vi.fn()}
          showAll
        />
        <TabToolbar.FilterSelect label='Kind' options={[{ value: 'all', label: 'All' }, { value: 'x', label: 'X' }]} value='all' onChange={vi.fn()} />
        <TabToolbar.PeriodSelector aria-label='Period' options={[{ value: '7d', label: '7d' }]} value='7d' onChange={vi.fn()} />
        <TabToolbar.StatsPills items={[{ key: 'a', label: 'Online', value: 3, icon: Icon, color: '' }]} />
        <TabToolbar.LiveIndicator connected onlineLabel='Live' />
        <TabToolbar.AutoRefresh enabled onToggle={vi.fn()} />
        <TabToolbar.Fullscreen isFullscreen={false} onToggle={vi.fn()} />
        <TabToolbar.Refresh onClick={vi.fn()} />
        <TabToolbar.AddButton onClick={vi.fn()} label='New' />
      </TabToolbar>
    )
    const controls = [
      ...container.querySelectorAll<HTMLElement>('button, input, [role="combobox"], [role="group"]'),
      screen.getByText('Online').parentElement!,
      screen.getByText('Live'),
    ]
    // the period group is a plain flex row around its buttons, not a control box
    const boxes = controls.filter(el => el.getAttribute('aria-label') !== 'Period')
    expect(boxes.length).toBeGreaterThan(10)
    for (const el of boxes) expect(el, el.outerHTML.slice(0, 100)).toHaveClass('h-10', 'md:h-8')
  })

  it('marks the chosen status button as pressed', () => {
    render(
      <TabToolbar.FilterButtons
        options={[{ value: 'all', label: 'All' }, { value: 'on', label: 'On' }]}
        value='on'
        onChange={vi.fn()}
        showAll
      />
    )
    expect(screen.getByTestId('filter-button-on')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('filter-button-all')).toHaveAttribute('aria-pressed', 'false')
  })
})
