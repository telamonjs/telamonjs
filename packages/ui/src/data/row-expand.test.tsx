/**
 * Rows that open in place (`expand`), against the real primitives, in the three
 * places a row is drawn: InfiniteList, DataTable and their cards. jsdom has no
 * layout: scrolling and the look are checked in a browser.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { DataTable } from './DataTable'
import { InfiniteList } from './InfiniteList'
import { SubRow } from './SubRow'
import type { RowExpandConfig } from './row-expand'
import { withAppMessages } from '../test/intl'

expect.extend(axeMatchers)

vi.unmock('../ui/table')
vi.unmock('../ui/card')
vi.unmock('../ui/button')
vi.unmock('../ui/checkbox')
vi.unmock('@radix-ui/react-slot')
const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/items',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, i) => ({ index: i, start: i * 36, end: (i + 1) * 36, size: 36, key: i })),
    getTotalSize: () => count * 36,
    measureElement: () => {},
  }),
}))

type Item = { id: string; name: string; place: string; balance: number; lots: string[] }
const items: Item[] = [
  { id: '1', name: 'Gauze', place: 'Main', balance: 46, lots: ['12', '13'] },
  { id: '2', name: 'Tape', place: 'Main', balance: 8, lots: ['20'] },
  { id: '3', name: 'Mask', place: 'North', balance: 0, lots: [] },
]
const columns: ColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Item' },
  { accessorKey: 'place', header: 'Place' },
  { accessorKey: 'balance', header: 'Balance' },
]

const setMobile = (mobile: boolean) =>
  vi.mocked(window.matchMedia).mockImplementation(
    query =>
      ({
        matches: mobile,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList
  )
beforeEach(() => setMobile(false))

interface Setup {
  data?: Item[]
  expand?: RowExpandConfig<Item>
  onRowClick?: (row: Item) => void
  rowHref?: (row: Item) => string | undefined
  rowLabel?: (row: Item) => string | undefined
  selection?: boolean
  actions?: boolean
  rowLabelKey?: keyof Item
  cardComponent?: (p: { data: Item; onClick?: (data: Item) => void }) => React.ReactNode
  columns?: ColumnDef<Item>[]
}
const actionsConfig = { standard: { edit: { onClick: vi.fn() } } }
let table = 0
const elements: Record<string, (p: Setup) => () => React.ReactElement> = {
  InfiniteList: () => {
    const List = (p: Setup) => (
      <InfiniteList<Item>
        columns={p.columns ?? columns}
        data={p.data ?? items}
        total={(p.data ?? items).length}
        isLoading={false}
        isFetchingNextPage={false}
        hasNextPage={false}
        fetchNextPage={vi.fn()}
        onRowClick={p.onRowClick}
        rowHref={p.rowHref}
        rowLabel={p.rowLabel}
        enableSelection={p.selection}
        actionsConfig={p.actions ? { ...actionsConfig, rowLabelKey: p.rowLabelKey } : undefined}
        expand={p.expand}
        mobileCards
        cardComponent={p.cardComponent}
      />
    )
    return List as unknown as () => React.ReactElement
  },
  DataTable: () => {
    const tableId = `expand-${++table}`
    const List = (p: Setup) => (
      <DataTable<Item, unknown>
        tableId={tableId}
        columns={p.columns ?? columns}
        data={p.data ?? items}
        onRowClick={p.onRowClick}
        rowHref={p.rowHref}
        rowLabel={p.rowLabel}
        rowClickNavigation={false}
        enableExport={false}
        enableRowSelection={p.selection}
        enableSelection={p.selection}
        actionsConfig={p.actions ? { ...actionsConfig, rowLabelKey: p.rowLabelKey } : undefined}
        expand={p.expand}
        cardComponent={p.cardComponent}
        hideToolbar
      />
    )
    return List as unknown as () => React.ReactElement
  },
}

const content: RowExpandConfig<Item> = { render: row => <p>Details of {row.name}</p> }
const lots: RowExpandConfig<Item> = {
  layout: 'rows',
  render: row => row.lots.map(lot => <SubRow key={lot} cells={{ name: `Lot ${lot}`, balance: 23 }} />),
}
const rowOf = (text: string) => screen.getByText(text).closest('tr')!
const arrows = () => screen.getAllByRole('button', { name: /^Details/ })

describe.each(Object.keys(elements))('expand: %s', name => {
  function setup(props: Setup) {
    const List = elements[name](props) as unknown as (p: Setup) => React.ReactElement
    const view = render(<List {...props} />, { wrapper: withAppMessages({}) })
    return { ...view, update: (p: Setup) => view.rerender(<List {...props} {...p} />) }
  }

  describe('Rendering', () => {
    it('has no arrow without `expand`', () => {
      setup({})
      expect(screen.queryByRole('button', { name: /Details/ })).not.toBeInTheDocument()
      expect(document.querySelectorAll('tbody')).toHaveLength(1)
    })

    it('puts the arrow first, or right after the selection checkbox', () => {
      const { unmount } = setup({ expand: content })
      expect(within(rowOf('Gauze')).getAllByRole('cell')[0]).toContainElement(arrows()[0])
      unmount()
      setup({ expand: content, selection: true })
      const cells = within(rowOf('Gauze')).getAllByRole('cell')
      expect(within(cells[0]).getByRole('checkbox')).toBeInTheDocument()
      expect(cells[1]).toContainElement(arrows()[0])
      expect(cells[2]).toHaveTextContent('Gauze')
    })

    it('has no arrow on a row that cannot open, even if its id is in expandedIds', () => {
      setup({ expand: { ...content, canExpand: row => row.lots.length > 0, expandedIds: ['3'] } })
      expect(arrows()).toHaveLength(2)
      expect(within(rowOf('Mask')).queryByRole('button')).not.toBeInTheDocument()
      expect(screen.queryByText('Details of Mask')).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('opens and closes from the arrow only, and mounts the content only while open', async () => {
      const onRowClick = vi.fn()
      const mounted = vi.fn()
      setup({ onRowClick, expand: { render: row => (mounted(row.id), (<p>Details of {row.name}</p>)) } })
      expect(mounted).not.toHaveBeenCalled()
      await userEvent.click(screen.getByText('Gauze'))
      expect(onRowClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByText('Details of Gauze')).not.toBeInTheDocument()

      await userEvent.click(arrows()[0])
      expect(screen.getByText('Details of Gauze')).toBeInTheDocument()
      expect(new Set(mounted.mock.calls.flat())).toEqual(new Set(['1']))
      expect(onRowClick).toHaveBeenCalledTimes(1)
      await userEvent.click(arrows()[0])
      expect(screen.queryByText('Details of Gauze')).not.toBeInTheDocument()
    })

    it('keeps a click inside the content, plain text included, away from the row', async () => {
      const onRowClick = vi.fn()
      setup({ onRowClick, expand: { ...content, expandedIds: ['1'] } })
      await userEvent.click(screen.getByText('Details of Gauze'))
      expect(onRowClick).not.toHaveBeenCalled()
    })

    it('opens one row at a time with mode single, several otherwise', async () => {
      const { unmount } = setup({ expand: content })
      await userEvent.click(arrows()[0])
      await userEvent.click(arrows()[1])
      expect(screen.getAllByText(/^Details of/)).toHaveLength(2)
      unmount()
      setup({ expand: { ...content, mode: 'single' } })
      await userEvent.click(arrows()[0])
      await userEvent.click(arrows()[1])
      expect(screen.getAllByText(/^Details of/)).toHaveLength(1)
      expect(screen.getByText('Details of Tape')).toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('reports every change, and follows expandedIds when controlled', async () => {
      const onExpandedChange = vi.fn()
      const { update } = setup({ expand: { ...content, expandedIds: [], onExpandedChange } })
      await userEvent.click(arrows()[1])
      expect(onExpandedChange).toHaveBeenLastCalledWith(['2'])
      expect(screen.queryByText('Details of Tape')).not.toBeInTheDocument()
      update({ expand: { ...content, expandedIds: ['2'], onExpandedChange } })
      expect(screen.getByText('Details of Tape')).toBeInTheDocument()
      await userEvent.click(arrows()[1])
      expect(onExpandedChange).toHaveBeenLastCalledWith([])
    })

    it('keeps the row open by id through a refetch that moves it and a new page', async () => {
      const { update } = setup({ expand: content })
      await userEvent.click(arrows()[1])
      update({ data: [{ ...items[2], id: '9', name: 'New' }, ...items.map(i => ({ ...i }))] })
      expect(screen.getAllByText(/^Details of/)).toHaveLength(1)
      expect(screen.getByText('Details of Tape')).toBeInTheDocument()
      expect(arrows()[2]).toHaveAttribute('aria-expanded', 'true')
    })

    it('loads on demand: a query inside the content runs when the row opens', async () => {
      let answer = (_lots: string[]) => {}
      const queryFn = vi.fn(() => new Promise<string[]>(resolve => (answer = resolve)))
      function Lots() {
        const { data } = useQuery({ queryKey: ['lots'], queryFn })
        if (!data) return <SubRow>Loading lots</SubRow>
        return data.map(lot => <SubRow key={lot} cells={{ name: `Lot ${lot}` }} />)
      }
      const List = elements[name]({}) as unknown as (p: Setup) => React.ReactElement
      render(
        <QueryClientProvider client={new QueryClient()}>
          <List expand={{ layout: 'rows', render: () => <Lots /> }} />
        </QueryClientProvider>,
        { wrapper: withAppMessages({}) }
      )
      expect(queryFn).not.toHaveBeenCalled()
      await userEvent.click(arrows()[0])
      expect(screen.getByText('Loading lots')).toBeInTheDocument()
      answer(['12', '13'])
      expect(await screen.findByText('Lot 13')).toBeInTheDocument()
      expect(queryFn).toHaveBeenCalledTimes(1)
    })

    it('leaves selection to the items', async () => {
      setup({ selection: true, expand: { ...lots, expandedIds: ['1'] } })
      expect(screen.getAllByRole('checkbox')).toHaveLength(items.length + 1)
      await userEvent.click(screen.getAllByRole('checkbox')[0])
      expect(within(rowOf('Gauze')).getByRole('checkbox')).toBeChecked()
      expect(within(rowOf('Lot 12')).queryByRole('checkbox')).not.toBeInTheDocument()
    })
  })

  describe('SubRow', () => {
    it('follows the columns of the table: order, blanks, the actions column', () => {
      setup({ selection: true, actions: true, expand: { ...lots, expandedIds: ['1'] } })
      const parent = within(rowOf('Gauze')).getAllByRole('cell')
      const cells = within(rowOf('Lot 12')).getAllByRole('cell')
      expect(cells.map(c => c.textContent)).toEqual(['', '', 'Lot 12', '', '23', ''])
      expect(cells).toHaveLength(parent.length)
      expect(cells[5].className).toBe(parent[5].className)
      expect(cells[4].className).toBe(parent[4].className)
      expect(cells[2]).toHaveClass('pl-8')
    })

    it('is a row of its own: click, keyboard and name', async () => {
      const onRowClick = vi.fn()
      const onClick = vi.fn()
      setup({
        onRowClick,
        expand: {
          layout: 'rows',
          expandedIds: ['1'],
          render: () => (
            <SubRow
              label='Open Lot 12'
              onClick={onClick}
              cells={{ name: 'Lot 12', balance: <button type='button'>Move</button> }}
            />
          ),
        },
      })
      const row = screen.getByRole('row', { name: 'Open Lot 12' })
      await userEvent.click(within(row).getByText('Lot 12'))
      row.focus()
      await userEvent.keyboard('{Enter}')
      expect(onClick).toHaveBeenCalledTimes(2)
      await userEvent.click(within(row).getByRole('button', { name: 'Move' }))
      expect(onClick).toHaveBeenCalledTimes(2)
      expect(onRowClick).not.toHaveBeenCalled()
    })

    it('opens a page as a link', async () => {
      setup({
        expand: {
          layout: 'rows',
          expandedIds: ['1'],
          render: () => <SubRow label='Open Lot 12' href='/lots/12' cells={{ name: 'Lot 12' }} />,
        },
      })
      expect(screen.getByRole('link', { name: 'Open Lot 12' })).toHaveAttribute('href', '/lots/12')
      await userEvent.click(screen.getByText('Lot 12'))
      expect(push).toHaveBeenCalledWith('/lots/12')
    })

    it('is not focusable when it does nothing', () => {
      setup({ expand: { ...lots, expandedIds: ['1'] } })
      expect(rowOf('Lot 12')).not.toHaveAttribute('tabindex')
    })

    it('spans every column with children', () => {
      setup({ expand: { layout: 'rows', expandedIds: ['1'], render: () => <SubRow>No lots</SubRow> } })
      const cells = within(rowOf('No lots')).getAllByRole('cell')
      expect(cells).toHaveLength(1)
      expect(cells[0]).toHaveAttribute('colspan', '4')
    })

    it('warns once about a column id the table does not have', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const id = `typo-${name}`
      setup({
        expand: { layout: 'rows', expandedIds: ['1', '2'], render: () => <SubRow cells={{ name: 'x', [id]: 1 }} /> },
      })
      const calls = warn.mock.calls.filter(([text]) => String(text).includes(id))
      expect(calls).toHaveLength(1)
      warn.mockRestore()
    })
  })

  describe('Edge Cases', () => {
    it('keeps the content within the visible width of a wide table', () => {
      setup({ actions: true, expand: { ...content, expandedIds: ['1'] } })
      const box = screen.getByText('Details of Gauze').closest('td')!.firstElementChild!
      expect(box).toHaveClass('sticky', 'left-0', 'w-[var(--row-box,100%)]')
      expect(screen.getByText('Details of Gauze').closest('td')).toHaveAttribute('colspan', '5')
    })
  })

  describe('Accessibility', () => {
    it('names the arrow by the row and points at what it opened', async () => {
      setup({ rowLabel: row => `Open ${row.name}`, onRowClick: vi.fn(), expand: content })
      const arrow = screen.getByRole('button', { name: 'Details: Gauze' })
      expect(arrow).toHaveAttribute('aria-expanded', 'false')
      expect(arrow).not.toHaveAttribute('aria-controls')
      await userEvent.click(arrow)
      expect(arrow).toHaveAttribute('aria-expanded', 'true')
      const target = document.getElementById(arrow.getAttribute('aria-controls')!)
      expect(target).toHaveTextContent('Details of Gauze')
    })

    it('names the arrow by expand.rowLabel, else the rowLabelKey field, else the name of the row', () => {
      setup({
        data: [items[0], items[1], { ...items[2], name: '', place: '' }],
        rowLabelKey: 'place',
        actions: true,
        expand: { ...content, rowLabel: row => (row.id === '1' ? `Item ${row.name}` : '') },
      })
      expect(arrows().map(arrow => arrow.getAttribute('aria-label'))).toEqual([
        'Details: Item Gauze',
        'Details: Main',
        'Details',
      ])
    })

    it('points at an element with layout rows too', () => {
      setup({ expand: { ...lots, expandedIds: ['1'] } })
      expect(document.getElementById(arrows()[0].getAttribute('aria-controls')!)).toHaveTextContent('Lot 12')
    })

    it.each([
      ['content', content],
      ['rows', lots],
    ])('has no axe violations open, layout %s', async (_layout, expand) => {
      const { container } = setup({
        selection: true,
        onRowClick: vi.fn(),
        expand: { ...expand, expandedIds: ['1'] },
      })
      expect(await axe(container)).toHaveNoViolations()
    })
  })

  describe('Cards', () => {
    beforeEach(() => setMobile(true))

    it('opens inside the card, without triggering it', async () => {
      const onRowClick = vi.fn()
      setup({ onRowClick, expand: content })
      await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument())
      await userEvent.click(arrows()[0])
      expect(onRowClick).not.toHaveBeenCalled()
      const text = screen.getByText('Details of Gauze')
      expect(screen.getByText('Gauze').closest('[tabindex="0"]')).toContainElement(text)
      expect(document.getElementById(arrows()[0].getAttribute('aria-controls')!)).toContainElement(text)
      await userEvent.click(text)
      expect(onRowClick).not.toHaveBeenCalled()
    })

    it('opens with a custom card too', async () => {
      const onRowClick = vi.fn()
      setup({
        onRowClick,
        expand: content,
        cardComponent: ({ data, onClick }) => <div onClick={() => onClick?.(data)}>Card {data.name}</div>,
      })
      await userEvent.click(arrows()[1])
      await userEvent.click(screen.getByText('Details of Tape'))
      expect(onRowClick).not.toHaveBeenCalled()
      await userEvent.click(screen.getByText('Card Tape'))
      expect(onRowClick).toHaveBeenCalledTimes(1)
    })

    it('draws a SubRow as title plus label and value', async () => {
      const onClick = vi.fn()
      const onRowClick = vi.fn()
      setup({
        onRowClick,
        expand: {
          layout: 'rows',
          expandedIds: ['1'],
          render: () => <SubRow label='Open Lot 12' onClick={onClick} cells={{ balance: 23, name: 'Lot 12' }} />,
        },
      })
      const sub = screen.getByLabelText('Open Lot 12')
      expect(sub.tagName).toBe('DIV')
      expect(sub.textContent).toBe('Lot 12Balance23')
      expect(within(sub).getByRole('term')).toHaveTextContent('Balance')
      await userEvent.click(within(sub).getByText('Lot 12'))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onRowClick).not.toHaveBeenCalled()
    })

    it('has no axe violations open', async () => {
      const { container } = setup({ onRowClick: vi.fn(), expand: { ...lots, expandedIds: ['1'] } })
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})

describe('expand: DataTable', () => {
  const base = { columns: columns as ColumnDef<Item, unknown>[], data: items, rowClickNavigation: false, enableExport: false }

  it('hides a hidden column in the sub-rows, without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { useDataTableStore } = await import('../stores/datatable-store')
    render(
      <DataTable<Item, unknown> {...base} tableId='expand-hidden' expand={{ ...lots, expandedIds: ['1'] }} />,
      { wrapper: withAppMessages({}) }
    )
    const { act } = await import('@testing-library/react')
    act(() => useDataTableStore.getState().setColumnVisibility('expand-hidden', { balance: false }))
    expect(within(rowOf('Lot 12')).getAllByRole('cell').map(c => c.textContent)).toEqual(['', 'Lot 12', ''])
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('ignores expand on a reorderable table, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(
      <DataTable<Item, unknown> {...base} tableId='expand-reorder' expand={content} reorder={{ onReorder: vi.fn() }} />,
      { wrapper: withAppMessages({}) }
    )
    expect(screen.queryByRole('button', { name: /^Details/ })).not.toBeInTheDocument()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`expand` is ignored'))
    warn.mockRestore()
  })

  it('keeps the deprecated pair working through the same code', async () => {
    render(
      <DataTable<Item, unknown>
        {...base}
        tableId='expand-legacy'
        enableExpandableRows
        expandableRowContent={row => <p>Old {row.name}</p>}
      />,
      { wrapper: withAppMessages({}) }
    )
    expect(within(rowOf('Gauze')).getAllByRole('cell')[0]).toContainElement(arrows()[0])
    await userEvent.click(arrows()[0])
    expect(arrows()[0]).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Old Gauze')).toBeInTheDocument()
  })
})

describe('SubRow outside a list', () => {
  it('says where it belongs', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<SubRow cells={{}} />)).toThrow(/layout: 'rows'/)
  })
})
