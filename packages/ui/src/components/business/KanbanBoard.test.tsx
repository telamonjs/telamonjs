/**
 * PRD 068 item 3: only cards were drop targets — an empty column could not
 * receive a card, and dropping over a card reported the CARD id as `toColumn`.
 *
 * v2: renderCard, column summary/totals, async optimistic onCardMove with
 * revert, confirmOnDrop, per-column draggable/droppable, load more.
 * Keyboard moves (real dnd-kit sensor) live in KanbanBoard.keyboard.test.tsx.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReactNode } from 'react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { act, render, screen, within, fireEvent } from '../../test/test-utils'
import { withAppMessages } from '../../test/intl'
import { KanbanBoard, type KanbanBoardProps, type KanbanColumn } from './KanbanBoard'

expect.extend(axeMatchers)

vi.unmock('../../ui/card')
vi.unmock('../../ui/badge')
vi.unmock('../../ui/button')
vi.unmock('@radix-ui/react-slot')

const dnd = vi.hoisted(() => ({
  onDragEnd: undefined as undefined | ((e: unknown) => void),
  droppables: new Map<string, HTMLElement | null>(),
  droppableArgs: new Map<string, { disabled?: boolean }>(),
}))

vi.mock('@dnd-kit/core', async importOriginal => {
  const actual = await importOriginal<typeof import('@dnd-kit/core')>()
  return {
    ...actual,
    DndContext: ({
      children,
      onDragEnd,
    }: {
      children: ReactNode
      onDragEnd: (e: unknown) => void
    }) => {
      dnd.onDragEnd = onDragEnd
      return <>{children}</>
    },
    useDroppable: (args: { id: string; disabled?: boolean }) => {
      dnd.droppableArgs.set(args.id, args)
      return {
        setNodeRef: (node: HTMLElement | null) => dnd.droppables.set(args.id, node),
        isOver: false,
      }
    },
  }
})

const columns: KanbanColumn[] = [
  { id: 'todo', title: 'A fazer', cards: [{ id: 'c1', title: 'Card 1' }] },
  { id: 'doing', title: 'Fazendo', cards: [{ id: 'c2', title: 'Card 2' }] },
  { id: 'done', title: 'Feito', cards: [] },
]

interface Deal {
  id: string
  name: string
  amount: number
}

type Stage = KanbanColumn<Deal> & { isLost?: boolean }

const stages: Stage[] = [
  {
    id: 'lead',
    title: 'Lead',
    cards: [
      { id: 'd1', name: 'Deal 1', amount: 125000 },
      { id: 'd3', name: 'Deal 3', amount: 50000 },
    ],
  },
  { id: 'won', title: 'Won', cards: [{ id: 'd2', name: 'Deal 2', amount: 1000 }] },
  { id: 'lost', title: 'Lost', cards: [], isLost: true },
]

const renderDeal = (d: Deal) => <span>{d.name}</span>

const drop = (active: string, over: string | null) =>
  act(() => {
    dnd.onDragEnd?.({ active: { id: active }, over: over ? { id: over } : null })
  })

const column = (title: string) => screen.getByRole('group', { name: title })
const namesIn = (title: string) =>
  within(column(title))
    .queryAllByText(/^Deal \d$/)
    .map(n => n.textContent)
const cardOf = (text: string) => screen.getByText(text).closest('[aria-roledescription]') as HTMLElement

function deferred<T = void>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  dnd.droppables.clear()
  dnd.droppableArgs.clear()
})

describe('KanbanBoard', () => {
  describe('Rendering', () => {
    it('renders every column and card', () => {
      render(<KanbanBoard columns={columns} onCardMove={vi.fn()} />)
      expect(screen.getByText('Feito')).toBeInTheDocument()
      expect(screen.getByText('Card 2')).toBeInTheDocument()
    })

    it('each column body is a drop target, on the existing min-h container (no new ancestor)', () => {
      render(<KanbanBoard columns={columns} onCardMove={vi.fn()} />)
      expect([...dnd.droppables.keys()]).toEqual(['todo', 'doing', 'done'])
      const body = dnd.droppables.get('done')
      expect(body).toHaveClass('min-h-[200px]')
      // CardContent > min-h body, same structure as before
      expect(body?.parentElement?.parentElement?.firstElementChild?.textContent).toContain('Feito')
    })

    it('renderCard draws the card content from any item type', () => {
      render(<KanbanBoard columns={stages} renderCard={renderDeal} onCardMove={vi.fn()} />)
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 3'])
      expect(namesIn('Won')).toEqual(['Deal 2'])
    })

    it('an empty column says so', () => {
      render(<KanbanBoard columns={columns} onCardMove={vi.fn()} />)
      expect(within(column('Feito')).getByText('Nada nesta coluna')).toBeInTheDocument()
      expect(within(column('A fazer')).queryByText('Nada nesta coluna')).not.toBeInTheDocument()
    })

    it('the summary shows the count and the money sum of the loaded cards, in cents', () => {
      render(
        <KanbanBoard
          columns={stages}
          renderCard={renderDeal}
          columnSummary={{ sum: 'amount', format: 'money' }}
          onCardMove={vi.fn()}
        />
      )
      const lead = column('Lead')
      expect(within(lead).getByText('2')).toBeInTheDocument()
      expect(within(lead).getByText(/R\$\s1\.750,00/)).toBeInTheDocument()
      expect(within(column('Won')).getByText(/R\$\s10,00/)).toBeInTheDocument()
    })

    it("format 'number' sums without currency; column.total overrides the loaded figures", () => {
      const paged: Stage[] = [{ ...stages[0], total: { count: 42, sum: 9876543 } }, stages[1]]
      render(
        <KanbanBoard
          columns={paged}
          renderCard={renderDeal}
          columnSummary={{ sum: 'amount', format: 'number' }}
          onCardMove={vi.fn()}
        />
      )
      const lead = column('Lead')
      expect(within(lead).getByText('42')).toBeInTheDocument()
      expect(within(lead).getByText('9.876.543')).toBeInTheDocument()
      expect(within(column('Won')).getByText('1.000')).toBeInTheDocument()
    })

    it('renderColumnHeader replaces the header and receives the column and its cards', () => {
      const header = vi.fn((col: Stage, cards: Deal[]) => (
        <span>
          {col.title}: {cards.length} deals
        </span>
      ))
      render(
        <KanbanBoard columns={stages} renderCard={renderDeal} renderColumnHeader={header} onCardMove={vi.fn()} />
      )
      expect(screen.getByText('Lead: 2 deals')).toBeInTheDocument()
      expect(header).toHaveBeenCalledWith(stages[0], stages[0].cards)
    })

    it('the board scrolls horizontally with fixed-width columns; each column scrolls vertically', () => {
      render(<KanbanBoard columns={columns} onCardMove={vi.fn()} />)
      const group = column('A fazer')
      expect(group).toHaveClass('w-80', 'flex-shrink-0')
      expect(group.parentElement).toHaveClass('overflow-x-auto')
      expect(dnd.droppables.get('todo')?.parentElement).toHaveClass('overflow-y-auto')
    })
  })

  describe("Rendering: variant 'card' (default) keeps its exact classes", () => {
    it('board, column, card shell, header and body carry the same class strings as before', () => {
      const colored: KanbanColumn[] = [{ ...columns[0], color: '#3b82f6' }, columns[1]]
      const { rerender } = render(<KanbanBoard columns={colored} onCardMove={vi.fn()} />)
      const check = () => {
        const group = column('A fazer')
        expect(group.parentElement?.className).toBe('flex gap-4 overflow-x-auto pb-4')
        expect(group.className).toBe('flex-shrink-0 w-80')
        const card = group.firstElementChild as HTMLElement
        expect(card.className).toBe('rounded-lg border bg-card text-card-foreground shadow-sm')
        const [header, body] = [...card.children] as HTMLElement[]
        expect(header.className).toBe('flex flex-col space-y-1.5 px-6 pt-6 pb-3')
        expect(body.className).toBe('px-6 pb-6 pt-0 max-h-[70vh] overflow-y-auto')
        const dot = within(header).getByText('A fazer').firstElementChild as HTMLElement
        expect(dot.className).toBe('w-3 h-3 rounded-full')
        expect(dot.style.backgroundColor).toBe('rgb(59, 130, 246)')
      }
      check()
      rerender(<KanbanBoard variant='card' columns={colored} onCardMove={vi.fn()} />)
      check()
    })
  })

  describe("Rendering: columnWidth 'fit'", () => {
    it.each(['card', 'flush'] as const)('%s: the columns share the width, 200px at least, and then scroll', variant => {
      render(<KanbanBoard variant={variant} columnWidth='fit' columns={stages} renderCard={renderDeal} onCardMove={vi.fn()} />)
      for (const title of ['Lead', 'Won', 'Lost']) {
        expect(column(title)).toHaveClass('flex-1', 'min-w-[200px]')
        expect(column(title)).not.toHaveClass('w-80')
        expect(column(title)).not.toHaveClass('flex-shrink-0')
      }
      expect(column('Lead').parentElement).toHaveClass('overflow-x-auto')
    })
  })

  describe("Rendering: variant 'flush'", () => {
    const flushCols: Stage[] = [
      { ...stages[0], color: '#3b82f6' },
      { ...stages[1], color: '#10b981' },
      stages[2],
    ]
    const renderFlush = (extra: Partial<KanbanBoardProps<Stage>> = {}) =>
      render(
        <KanbanBoard
          variant='flush'
          className='h-full'
          columns={flushCols}
          renderCard={renderDeal}
          columnSummary={{ sum: 'amount', format: 'money' }}
          onCardMove={vi.fn()}
          {...extra}
        />
      )

    it('the board fills its container with no gaps or bottom padding, and still scrolls sideways', () => {
      renderFlush()
      const board = column('Lead').parentElement
      expect(board).toHaveClass('flex', 'h-full', 'gap-0', 'overflow-x-auto')
      expect(board).not.toHaveClass('gap-4')
      expect(board).not.toHaveClass('pb-4')
    })

    it('columns have no Card: a full-height flex column on bg-muted/30, a right border except the last', () => {
      const { container } = renderFlush()
      const groups = ['Lead', 'Won', 'Lost'].map(column)
      for (const group of groups) {
        expect(group).toHaveClass('flex', 'flex-col', 'h-full', 'w-80', 'flex-shrink-0', 'bg-muted/30')
        expect(group).not.toHaveClass('rounded-lg')
        expect(group.firstElementChild).not.toHaveClass('rounded-lg')
      }
      expect(groups[0]).toHaveClass('border-r')
      expect(groups[1]).toHaveClass('border-r')
      expect(groups[2]).not.toHaveClass('border-r')
      // the only Card shells left are the cards themselves
      expect(container.querySelectorAll('.shadow-sm')).toHaveLength(3)
    })

    it('only the card list scrolls, to the bottom, with no 70vh cap', () => {
      const { container } = renderFlush()
      const list = dnd.droppables.get('lead')?.parentElement as HTMLElement
      expect(list).toHaveClass('flex-1', 'min-h-0', 'overflow-y-auto')
      expect(container.innerHTML).not.toContain('70vh')
      expect(column('Lead')).not.toHaveClass('overflow-y-auto')
    })

    it('the header is sticky and shows a thin strip in column.color instead of the dot', () => {
      renderFlush()
      const group = column('Lead')
      const header = group.firstElementChild as HTMLElement
      expect(header).toHaveClass('sticky', 'top-0')
      const strip = header.firstElementChild as HTMLElement
      expect(strip).toHaveClass('h-[3px]')
      expect(strip).toHaveAttribute('aria-hidden', 'true')
      expect(strip.style.backgroundColor).toBe('rgb(59, 130, 246)')
      expect(group.querySelector('.w-3.h-3.rounded-full')).toBeNull()
      // title, count and summary stay in the header
      expect(within(header).getByText('Lead')).toBeInTheDocument()
      expect(within(header).getByText('2')).toBeInTheDocument()
      expect(within(header).getByText(/R\$\s1\.750,00/)).toBeInTheDocument()
      // no color, no strip
      expect(column('Lost').querySelector(String.raw`.h-\[3px\]`)).toBeNull()
    })

    it('renderColumnHeader replaces the header content inside the sticky header', () => {
      const header = vi.fn((col: Stage, cards: Deal[]) => (
        <span>
          {col.title}: {cards.length} deals
        </span>
      ))
      renderFlush({ renderColumnHeader: header })
      const custom = screen.getByText('Lead: 2 deals')
      expect(custom.closest('.sticky')).toBe(column('Lead').firstElementChild)
      expect(header).toHaveBeenCalledWith(flushCols[0], flushCols[0].cards)
      expect(within(column('Lead')).queryByText(/R\$/)).not.toBeInTheDocument()
    })

    it('load more and the empty state work inside the scrolling list', async () => {
      const load = deferred()
      const onLoadMore = vi.fn(() => load.promise)
      renderFlush({ columns: [{ ...flushCols[0], hasMore: true }, flushCols[1], flushCols[2]], onLoadMore })
      expect(within(column('Lost')).getByText('Nada nesta coluna')).toBeInTheDocument()
      const button = within(column('Lead')).getByRole('button', { name: 'Carregar mais' })
      expect(dnd.droppables.get('lead')?.parentElement).toContainElement(button)
      fireEvent.click(button)
      expect(onLoadMore).toHaveBeenCalledWith('lead')
      expect(within(column('Lead')).getByRole('button', { name: 'Carregando...' })).toBeDisabled()
      await act(async () => load.resolve())
      expect(within(column('Lead')).getByRole('button', { name: 'Carregar mais' })).toBeEnabled()
    })

    it('drops, droppable: false and draggable: false behave as in the card variant', () => {
      const onCardMove = vi.fn()
      renderFlush({
        onCardMove,
        columns: [{ ...flushCols[0], draggable: false }, { ...flushCols[1], droppable: false }, flushCols[2]],
      })
      expect(dnd.droppableArgs.get('won')?.disabled).toBe(true)
      expect(cardOf('Deal 1')).toHaveAttribute('aria-disabled', 'true')
      drop('d1', 'lost')
      drop('d2', 'lead')
      expect(onCardMove).toHaveBeenCalledTimes(1)
      expect(onCardMove).toHaveBeenCalledWith('d2', 'won', 'lead')
    })

    it('has no axe violations (strip, summary, empty column, load more)', async () => {
      const { container } = renderFlush({
        columns: [{ ...flushCols[0], hasMore: true }, flushCols[1], flushCols[2]],
        onLoadMore: vi.fn(),
      })
      expect(await axe(container)).toHaveNoViolations()
    })
  })

  describe('Interactions', () => {
    it('dropping on an empty column moves the card there', () => {
      const onCardMove = vi.fn()
      render(<KanbanBoard columns={columns} onCardMove={onCardMove} />)
      drop('c1', 'done')
      expect(onCardMove).toHaveBeenCalledWith('c1', 'todo', 'done')
    })

    it("dropping over a card reports that card's column", () => {
      const onCardMove = vi.fn()
      render(<KanbanBoard columns={columns} onCardMove={onCardMove} />)
      drop('c1', 'c2')
      expect(onCardMove).toHaveBeenCalledWith('c1', 'todo', 'doing')
    })

    it('load more: a button per column with more, onLoadMore(columnId), loading state while it runs', async () => {
      const load = deferred()
      const onLoadMore = vi.fn(() => load.promise)
      const paged: Stage[] = [{ ...stages[0], hasMore: true }, stages[1]]
      render(
        <KanbanBoard columns={paged} renderCard={renderDeal} onCardMove={vi.fn()} onLoadMore={onLoadMore} />
      )
      expect(within(column('Won')).queryByRole('button', { name: 'Carregar mais' })).not.toBeInTheDocument()
      fireEvent.click(within(column('Lead')).getByRole('button', { name: 'Carregar mais' }))
      expect(onLoadMore).toHaveBeenCalledWith('lead')
      const busy = within(column('Lead')).getByRole('button', { name: 'Carregando...' })
      expect(busy).toBeDisabled()
      fireEvent.click(busy)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      await act(async () => load.resolve())
      expect(within(column('Lead')).getByRole('button', { name: 'Carregar mais' })).toBeEnabled()
    })
  })

  describe('State Management', () => {
    it('the move is optimistic and pending; a second move of that card is blocked; resolve keeps it', async () => {
      const move = deferred()
      const onCardMove = vi.fn(() => move.promise)
      render(<KanbanBoard columns={stages} renderCard={renderDeal} onCardMove={onCardMove} />)
      drop('d1', 'won')
      await act(async () => {})
      expect(namesIn('Won')).toEqual(['Deal 2', 'Deal 1'])
      expect(namesIn('Lead')).toEqual(['Deal 3'])
      expect(cardOf('Deal 1')).toHaveAttribute('aria-busy', 'true')

      drop('d1', 'lost')
      await act(async () => {})
      expect(onCardMove).toHaveBeenCalledTimes(1)

      await act(async () => move.resolve())
      expect(namesIn('Won')).toEqual(['Deal 2', 'Deal 1'])
      expect(cardOf('Deal 1')).not.toHaveAttribute('aria-busy', 'true')
    })

    it('dropping over a card inserts at that position', async () => {
      render(<KanbanBoard columns={stages} renderCard={renderDeal} onCardMove={() => new Promise(() => {})} />)
      drop('d2', 'd3')
      await act(async () => {})
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 2', 'Deal 3'])
    })

    it('a rejected onCardMove returns the card to its original column and position', async () => {
      const move = deferred()
      render(<KanbanBoard columns={stages} renderCard={renderDeal} onCardMove={() => move.promise} />)
      drop('d1', 'won')
      await act(async () => {})
      expect(namesIn('Lead')).toEqual(['Deal 3'])
      await act(async () => move.reject(new Error('nope')))
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 3'])
      expect(namesIn('Won')).toEqual(['Deal 2'])
      expect(cardOf('Deal 1')).not.toHaveAttribute('aria-busy', 'true')
    })

    it('a settled move gives way once the columns prop shows the card elsewhere', async () => {
      const { rerender } = render(
        <KanbanBoard columns={stages} renderCard={renderDeal} onCardMove={() => Promise.resolve()} />
      )
      drop('d1', 'won')
      await act(async () => {})
      expect(namesIn('Won')).toEqual(['Deal 2', 'Deal 1'])
      // server truth: the card ended up in "lost"
      const fresh: Stage[] = [
        { ...stages[0], cards: [stages[0].cards[1]] },
        stages[1],
        { ...stages[2], cards: [stages[0].cards[0]] },
      ]
      rerender(<KanbanBoard columns={fresh} renderCard={renderDeal} onCardMove={() => Promise.resolve()} />)
      await act(async () => {})
      expect(namesIn('Lost')).toEqual(['Deal 1'])
      expect(namesIn('Won')).toEqual(['Deal 2'])
    })

    it('columns that caught up before the promise resolved leave no override behind', async () => {
      const move = deferred()
      const onCardMove = () => move.promise
      const { rerender } = render(<KanbanBoard columns={stages} renderCard={renderDeal} onCardMove={onCardMove} />)
      drop('d1', 'won')
      await act(async () => {})
      const moved: Stage[] = [
        { ...stages[0], cards: [stages[0].cards[1]] },
        { ...stages[1], cards: [...stages[1].cards, stages[0].cards[0]] },
        stages[2],
      ]
      rerender(<KanbanBoard columns={moved} renderCard={renderDeal} onCardMove={onCardMove} />)
      await act(async () => move.resolve())
      // later the server puts it back: the board follows
      rerender(<KanbanBoard columns={[...stages]} renderCard={renderDeal} onCardMove={onCardMove} />)
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 3'])
      expect(namesIn('Won')).toEqual(['Deal 2'])
    })

    it('confirmOnDrop false cancels: onCardMove never runs and the card stays', async () => {
      const onCardMove = vi.fn()
      const confirmOnDrop = vi.fn(() => false)
      render(
        <KanbanBoard columns={stages} renderCard={renderDeal} onCardMove={onCardMove} confirmOnDrop={confirmOnDrop} />
      )
      drop('d1', 'lost')
      await act(async () => {})
      expect(confirmOnDrop).toHaveBeenCalledWith(stages[0], stages[2], stages[0].cards[0])
      expect(onCardMove).not.toHaveBeenCalled()
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 3'])
    })

    it('confirmOnDrop resolving true runs onCardMove; the card is pending while it decides', async () => {
      const decision = deferred<boolean>()
      const onCardMove = vi.fn(() => Promise.resolve())
      render(
        <KanbanBoard
          columns={stages}
          renderCard={renderDeal}
          onCardMove={onCardMove}
          confirmOnDrop={(_from, to) => (to.isLost ? decision.promise : true)}
        />
      )
      drop('d1', 'lost')
      await act(async () => {})
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 3'])
      expect(cardOf('Deal 1')).toHaveAttribute('aria-busy', 'true')
      expect(onCardMove).not.toHaveBeenCalled()
      await act(async () => decision.resolve(true))
      expect(onCardMove).toHaveBeenCalledWith('d1', 'lead', 'lost')
      expect(namesIn('Lost')).toEqual(['Deal 1'])
    })

    it('a rejected confirmOnDrop cancels the move', async () => {
      const onCardMove = vi.fn()
      render(
        <KanbanBoard
          columns={stages}
          renderCard={renderDeal}
          onCardMove={onCardMove}
          confirmOnDrop={() => Promise.reject(new Error('dismissed'))}
        />
      )
      drop('d1', 'lost')
      await act(async () => {})
      expect(onCardMove).not.toHaveBeenCalled()
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 3'])
      expect(cardOf('Deal 1')).not.toHaveAttribute('aria-busy', 'true')
    })
  })

  describe('Edge Cases', () => {
    it('dropping in the same column or outside does nothing', () => {
      const onCardMove = vi.fn()
      render(<KanbanBoard columns={columns} onCardMove={onCardMove} />)
      drop('c1', 'todo')
      drop('c1', 'c1')
      drop('c1', null)
      expect(onCardMove).not.toHaveBeenCalled()
    })

    it('a droppable: false column is not a drop target and ignores drops', () => {
      const onCardMove = vi.fn()
      const closed: Stage[] = [stages[0], { ...stages[1], droppable: false }]
      render(<KanbanBoard columns={closed} renderCard={renderDeal} onCardMove={onCardMove} />)
      expect(dnd.droppableArgs.get('won')?.disabled).toBe(true)
      expect(dnd.droppableArgs.get('lead')?.disabled).toBe(false)
      drop('d1', 'won')
      drop('d1', 'd2')
      expect(onCardMove).not.toHaveBeenCalled()
    })

    it('cards of a draggable: false column cannot be picked up', () => {
      const onCardMove = vi.fn()
      const locked: Stage[] = [{ ...stages[0], draggable: false }, stages[1]]
      render(<KanbanBoard columns={locked} renderCard={renderDeal} onCardMove={onCardMove} />)
      expect(cardOf('Deal 1')).toHaveAttribute('aria-disabled', 'true')
      expect(cardOf('Deal 2')).toHaveAttribute('aria-disabled', 'false')
      drop('d1', 'won')
      expect(onCardMove).not.toHaveBeenCalled()
    })

    it('a void onCardMove keeps the board controlled: the card stays until columns change', async () => {
      const onCardMove = vi.fn()
      render(<KanbanBoard columns={stages} renderCard={renderDeal} onCardMove={onCardMove} />)
      drop('d1', 'won')
      await act(async () => {})
      expect(onCardMove).toHaveBeenCalledWith('d1', 'lead', 'won')
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 3'])
      expect(cardOf('Deal 1')).not.toHaveAttribute('aria-busy', 'true')
    })

    it('a synchronous throw in onCardMove leaves the card where it was', async () => {
      render(
        <KanbanBoard
          columns={stages}
          renderCard={renderDeal}
          onCardMove={() => {
            throw new Error('sync')
          }}
        />
      )
      drop('d1', 'won')
      await act(async () => {})
      expect(namesIn('Lead')).toEqual(['Deal 1', 'Deal 3'])
    })
  })

  describe('Accessibility', () => {
    it('column count badge counts the cards', () => {
      render(<KanbanBoard columns={columns} onCardMove={vi.fn()} />)
      expect(screen.getAllByText('0')).toHaveLength(1)
    })

    it('library texts follow the locale', () => {
      render(
        <KanbanBoard columns={[{ ...columns[2], hasMore: true }]} onCardMove={vi.fn()} onLoadMore={vi.fn()} />,
        { wrapper: withAppMessages({}) }
      )
      expect(screen.getByText('No cards')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Load more' })).toBeInTheDocument()
    })

    it('has no axe violations (summary, empty column, load more)', async () => {
      const { container } = render(
        <KanbanBoard
          columns={[{ ...stages[0], hasMore: true }, stages[1], stages[2]]}
          renderCard={renderDeal}
          columnSummary={{ sum: 'amount', format: 'money' }}
          onCardMove={vi.fn()}
          onLoadMore={vi.fn()}
        />
      )
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
