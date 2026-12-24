import { useState } from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { CalendarDragItem, CalendarDragProvider, CalendarWithEvents, type CalendarWithEventsProps } from './index'
import { announcements, dayCell, dragTo, key, mockLayout } from './calendar/drag-test-utils'

vi.unmock('../../ui/popover')
vi.unmock('../../ui/button')
expect.extend(axeMatchers)

const kickoff = { id: 'a', title: 'Kickoff', date: new Date(2026, 0, 15, 14, 30) }

function Plan({
  ids = ['a', 'b'],
  onPlan,
  disabled,
  ...props
}: Partial<CalendarWithEventsProps> & { ids?: string[]; onPlan?: () => void; disabled?: boolean }) {
  return (
    <CalendarDragProvider>
      {ids.map(id => (
        <CalendarDragItem key={id} id={id} label={`Order ${id}`} disabled={disabled}>
          <span>Order {id}</span>
          <button onClick={onPlan}>Plan {id}</button>
        </CalendarDragItem>
      ))}
      <CalendarWithEvents defaultDate={kickoff.date} events={[kickoff]} {...props} />
    </CalendarDragProvider>
  )
}
const item = (id: string) => screen.getByRole('group', { name: `Order ${id}` })

beforeEach(() => void mockLayout())
afterEach(() => vi.restoreAllMocks())

describe('CalendarDragItem', () => {
  describe('Rendering', () => {
    it('without a provider, or disabled, it is what is inside and nothing else', () => {
      const { rerender } = render(
        <CalendarDragItem id='a' label='Order a'>
          <button>Plan a</button>
        </CalendarDragItem>
      )
      expect(screen.queryByRole('group')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Plan a' })).toBeInTheDocument()
      rerender(<Plan disabled onItemDrop={vi.fn()} />)
      expect(screen.queryByRole('group', { name: 'Order a' })).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('dropped on a day: its id and that day at local midnight', async () => {
      const onItemDrop = vi.fn()
      const onEventDrop = vi.fn()
      render(<Plan onItemDrop={onItemDrop} onEventDrop={onEventDrop} />)
      await dragTo(item('b'), dayCell('2026-01-20'))
      expect(onItemDrop).toHaveBeenCalledExactlyOnceWith('b', new Date(2026, 0, 20))
      expect(onEventDrop).not.toHaveBeenCalled()
    })

    it('the events move in the same context, also one with the id of an item', async () => {
      const onItemDrop = vi.fn()
      const onEventDrop = vi.fn()
      render(<Plan onItemDrop={onItemDrop} onEventDrop={onEventDrop} />)
      await dragTo(screen.getByRole('button', { name: 'Kickoff' }), dayCell('2026-01-20'))
      expect(onEventDrop).toHaveBeenCalledExactlyOnceWith(kickoff, new Date(2026, 0, 20, 14, 30))
      expect(onItemDrop).not.toHaveBeenCalled()
    })

    it('with onItemDrop alone the events stay still, and with onEventDrop alone a day takes no item', async () => {
      const onEventDrop = vi.fn()
      const { rerender } = render(<Plan onItemDrop={vi.fn()} />)
      expect(screen.getByText('Kickoff')).not.toHaveAttribute('aria-roledescription')
      rerender(<Plan onEventDrop={onEventDrop} />)
      await dragTo(item('a'), dayCell('2026-01-20'), { drop: false })
      expect(dayCell('2026-01-20').className).not.toMatch(/ring-primary/)
    })

    it('a button inside keeps its click and its keys', async () => {
      const onPlan = vi.fn()
      const onItemDrop = vi.fn()
      render(<Plan onPlan={onPlan} onItemDrop={onItemDrop} />)
      await userEvent.click(screen.getByRole('button', { name: 'Plan a' }))
      screen.getByRole('button', { name: 'Plan a' }).focus()
      await userEvent.keyboard('[Space]')
      await userEvent.keyboard('{Enter}')
      expect(onPlan).toHaveBeenCalledTimes(3)
      expect(item('a')).not.toHaveClass('opacity-50')
    })
  })

  describe('State Management', () => {
    it('a promise keeps it pending until it settles, also when it rejects', async () => {
      let reject!: (e: Error) => void
      const onItemDrop = vi.fn(() => new Promise<void>((_, r) => (reject = r)))
      render(<Plan onItemDrop={onItemDrop} />)
      await dragTo(item('a'), dayCell('2026-01-20'))
      expect(item('a')).toHaveAttribute('aria-busy', 'true')
      await dragTo(item('a'), dayCell('2026-01-21'))
      expect(onItemDrop).toHaveBeenCalledTimes(1)
      await act(async () => reject(new Error('409')))
      expect(item('a')).not.toHaveAttribute('aria-busy')
    })
  })

  describe('Accessibility', () => {
    it('by keyboard: the first arrow goes to the first day (or today), then as the events do', async () => {
      const onItemDrop = vi.fn()
      render(<Plan onItemDrop={onItemDrop} />)
      const said = announcements()
      item('a').focus()
      await key('Space')
      await key('ArrowRight')
      expect(said).toContain('Order a em domingo, 28 de dezembro de 2025.')
      await key('ArrowDown')
      await key('ArrowRight')
      await key('Space')
      expect(onItemDrop).toHaveBeenCalledExactlyOnceWith('a', new Date(2026, 0, 5))
      expect(said.at(-1)).toBe('Order a foi para segunda-feira, 5 de janeiro de 2026.')
    })

    it('a planned item leaves the list and the next one takes the focus', async () => {
      const App = () => {
        const [ids, setIds] = useState(['a', 'b', 'c'])
        return <Plan ids={ids} onItemDrop={id => setIds(l => l.filter(x => x !== id))} />
      }
      render(<App />)
      item('b').focus()
      await key('Space')
      await key('ArrowRight')
      await key('Space')
      expect(screen.queryByRole('group', { name: 'Order b' })).not.toBeInTheDocument()
      expect(item('c')).toHaveFocus()
    })

    it('has no axe violations', async () => {
      const { baseElement } = render(<Plan onItemDrop={vi.fn()} onEventDrop={vi.fn()} />)
      expect(item('a')).toHaveAccessibleDescription(/^Para mover, pressione espaço/)
      expect(await axe(baseElement, { rules: { region: { enabled: false } } })).toHaveNoViolations()
    })
  })
})
