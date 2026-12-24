/**
 * Keyboard moves through the real dnd-kit KeyboardSensor (no DndContext mock).
 * jsdom has no layout, so element rects come from the board structure:
 * column i sits at x = i * 320; card j of a column at y = 60 + j * 60.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, fireEvent } from '../../test/test-utils'
import { withAppMessages } from '../../test/intl'
import { KanbanBoard, type KanbanColumn } from './KanbanBoard'

// The global mock drops className
vi.unmock('../../ui/card')

const columns: KanbanColumn[] = [
  { id: 'todo', title: 'To do', cards: [{ id: 'c1', title: 'Card 1' }] },
  { id: 'doing', title: 'Doing', cards: [{ id: 'c2', title: 'Card 2' }] },
  { id: 'done', title: 'Done', cards: [] },
]

function rectFor(el: HTMLElement): DOMRect {
  const zero = { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }
  const group = el.closest('[role="group"]')
  if (!group) return { ...zero, toJSON: () => zero }
  const col = [...document.querySelectorAll('[role="group"]')].indexOf(group)
  const left = col * 320
  let top = 0
  let height = 600
  if (el.hasAttribute('aria-roledescription')) {
    const row = [...group.querySelectorAll('[aria-roledescription]')].indexOf(el)
    top = 60 + row * 60
    height = 50
  }
  const r = { x: left, y: top, left, top, width: 300, height, right: left + 300, bottom: top + height }
  return { ...r, toJSON: () => r }
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return rectFor(this)
  })
})
afterEach(() => vi.restoreAllMocks())

const key = async (code: string) => {
  await act(async () => {
    fireEvent.keyDown(document.activeElement ?? document.body, { code, key: code })
    await new Promise(r => setTimeout(r, 0))
  })
}

/** Every text the live region announces, in order. */
function announcements() {
  const said: string[] = []
  const region = screen.getByRole('status')
  new MutationObserver(() => said.push(region.textContent ?? '')).observe(region, {
    childList: true,
    characterData: true,
    subtree: true,
  })
  return said
}

describe('KanbanBoard (keyboard)', () => {
  describe('Interactions', () => {
    it('space picks a card up, arrow right moves it to the next column, space drops it', async () => {
      const onCardMove = vi.fn()
      render(<KanbanBoard columns={columns} onCardMove={onCardMove} />, { wrapper: withAppMessages({}) })
      const said = announcements()
      const card = screen.getByText('Card 1').closest('[aria-roledescription]') as HTMLElement
      card.focus()
      await key('Space')
      // dnd-kit announces the pick-up and the first "over" in the same render
      expect(said).toContain('Card Card 1 is over column To do.')
      await key('ArrowRight')
      expect(said).toContain('Card Card 1 is over column Doing.')
      await key('Space')
      expect(onCardMove).toHaveBeenCalledWith('c1', 'todo', 'doing')
      expect(said.at(-1)).toBe('Card Card 1 was dropped in column Doing.')
    })

    it("works the same in variant 'flush'", async () => {
      const onCardMove = vi.fn()
      render(<KanbanBoard variant='flush' columns={columns} onCardMove={onCardMove} />, {
        wrapper: withAppMessages({}),
      })
      const said = announcements()
      ;(screen.getByText('Card 1').closest('[aria-roledescription]') as HTMLElement).focus()
      await key('Space')
      await key('ArrowRight')
      expect(said).toContain('Card Card 1 is over column Doing.')
      await key('Space')
      expect(onCardMove).toHaveBeenCalledWith('c1', 'todo', 'doing')
      expect(said.at(-1)).toBe('Card Card 1 was dropped in column Doing.')
    })

    it.each([
      ['fixed', 'w-80'],
      ['fit', 'w-full'],
    ] as const)("columnWidth '%s': the dragged card has the column's width", async (columnWidth, width) => {
      render(<KanbanBoard columnWidth={columnWidth} columns={columns} onCardMove={vi.fn()} />)
      ;(screen.getByText('Card 1').closest('[aria-roledescription]') as HTMLElement).focus()
      await key('Space')
      const dragged = screen.getAllByText('Card 1').find(el => !el.closest('[role="group"]'))!
      // dnd-kit gives the wrapper the width of the card picked up (300 here)
      const wrapper = dragged.closest<HTMLElement>('[style*="width: 300px"]')!
      expect(wrapper.firstElementChild).toHaveClass(width)
      await key('Escape')
    })

    it('escape cancels the move', async () => {
      const onCardMove = vi.fn()
      render(<KanbanBoard columns={columns} onCardMove={onCardMove} />, { wrapper: withAppMessages({}) })
      ;(screen.getByText('Card 1').closest('[aria-roledescription]') as HTMLElement).focus()
      await key('Space')
      await key('ArrowRight')
      await key('Escape')
      expect(onCardMove).not.toHaveBeenCalled()
      expect(screen.getByRole('status')).toHaveTextContent('Moving card Card 1 was cancelled.')
    })
  })

  describe('Accessibility', () => {
    it('cards describe the keyboard instructions in the active locale', () => {
      render(<KanbanBoard columns={columns} onCardMove={vi.fn()} />)
      const card = screen.getByText('Card 1').closest('[aria-roledescription]') as HTMLElement
      const describedBy = document.getElementById(card.getAttribute('aria-describedby') ?? '')
      expect(describedBy).toHaveTextContent(/pressione espaço ou enter/)
    })
  })
})
