import { useState } from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { CalendarWithEvents, type CalendarEvent, type CalendarWithEventsProps } from './CalendarWithEvents'
import { announcements, dayCell, dragTo, key, mockLayout } from './calendar/drag-test-utils'

vi.unmock('../../ui/popover')
vi.unmock('../../ui/button')
expect.extend(axeMatchers)

const kickoff: CalendarEvent = { id: '1', title: 'Kickoff', date: new Date(2026, 0, 15, 14, 30) }
const calendar = (props: Partial<CalendarWithEventsProps> = {}) => (
  <CalendarWithEvents defaultDate={kickoff.date} events={[kickoff]} onEventDrop={vi.fn()} {...props} />
)
const chip = (name = 'Kickoff') => screen.getByRole('button', { name })
const isOn = (iso: string, name = 'Kickoff') => within(dayCell(iso)).queryByRole('button', { name }) !== null

function deferred() {
  let resolve!: () => void
  let reject!: (e: Error) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => void mockLayout())
afterEach(() => vi.restoreAllMocks())

describe('CalendarWithEvents onEventDrop', () => {
  describe('Rendering', () => {
    it('without it there is no drag at all', () => {
      const { baseElement } = render(calendar({ onEventDrop: undefined, onEventClick: vi.fn() }))
      expect(baseElement.innerHTML).not.toMatch(/aria-roledescription|DndDescribedBy/)
      expect(baseElement.textContent).not.toMatch(/pressione espaço/)
    })

    it('draggable: false keeps an event still, and it is only clickable', async () => {
      const onEventDrop = vi.fn()
      render(calendar({ events: [{ ...kickoff, draggable: false }], onEventDrop, onEventClick: vi.fn() }))
      expect(chip()).not.toHaveAttribute('aria-roledescription')
      await dragTo(chip(), dayCell('2026-01-20'))
      expect(onEventDrop).not.toHaveBeenCalled()
    })
  })

  describe('Interactions', () => {
    it('the mouse takes it to another day, with its own time of day', async () => {
      const onEventDrop = vi.fn()
      const onDateClick = vi.fn()
      render(calendar({ onEventDrop, onDateClick, onEventClick: vi.fn() }))
      await dragTo(chip(), dayCell('2025-12-30'))
      expect(onEventDrop).toHaveBeenCalledExactlyOnceWith(kickoff, new Date(2025, 11, 30, 14, 30))
      expect(onDateClick).not.toHaveBeenCalled()
    })

    it('shows the day under the pointer, and the name of the event outside the grid', async () => {
      render(calendar())
      await dragTo(chip(), dayCell('2026-01-20'), { drop: false })
      expect(dayCell('2026-01-20').className).toMatch(/ring-primary/)
      expect(dayCell('2026-01-15').className).not.toMatch(/ring-primary/)
      const names = screen.getAllByText('Kickoff')
      expect(names.some(el => !el.closest('.grid'))).toBe(true)
    })

    it('does nothing on its own day, nor outside the days', async () => {
      const onEventDrop = vi.fn()
      render(calendar({ onEventDrop }))
      await dragTo(chip(), dayCell('2026-01-15'))
      await dragTo(chip(), screen.getByTestId('calendar-today-button'))
      expect(onEventDrop).not.toHaveBeenCalled()
    })

    it('a click, and Enter, still open the event', async () => {
      const onEventClick = vi.fn()
      const onEventDrop = vi.fn()
      render(calendar({ onEventClick, onEventDrop }))
      await userEvent.click(chip())
      expect(onEventClick).toHaveBeenCalledTimes(1)
      chip().focus()
      await userEvent.keyboard('{Enter}')
      expect(onEventClick).toHaveBeenCalledTimes(2)
      // space is for moving it: picked up and put back
      await userEvent.keyboard('[Space]')
      await userEvent.keyboard('{Escape}')
      expect(onEventClick).toHaveBeenCalledTimes(2)
      expect(onEventDrop).not.toHaveBeenCalled()
    })

    it('touch needs a long press: a finger that moves at once scrolls the page', async () => {
      const onEventDrop = vi.fn()
      render(calendar({ onEventDrop }))
      const at = (clientX: number, clientY: number) => ({ touches: [{ clientX, clientY }], cancelable: true })
      const wait = (ms: number) => act(() => new Promise(r => setTimeout(r, ms)))

      fireEvent.touchStart(chip(), at(450, 315))
      // not prevented, so the browser scrolls
      expect(fireEvent.touchMove(chip(), at(450, 250))).toBe(true)
      await wait(300)
      fireEvent.touchEnd(chip(), { changedTouches: [{ clientX: 450, clientY: 250 }] })
      expect(onEventDrop).not.toHaveBeenCalled()

      fireEvent.touchStart(chip(), at(450, 315))
      await wait(300)
      expect(fireEvent.touchMove(chip(), at(550, 350))).toBe(false)
      await wait(20)
      fireEvent.touchEnd(chip(), { changedTouches: [{ clientX: 550, clientY: 350 }] })
      expect(onEventDrop).toHaveBeenCalledExactlyOnceWith(kickoff, new Date(2026, 0, 16, 14, 30))
    })
  })

  describe('State Management', () => {
    it('a promise: on the new day at once, pending, and back if it rejects', async () => {
      const save = deferred()
      const onEventDrop = vi.fn(() => save.promise)
      render(calendar({ onEventDrop }))
      await dragTo(chip(), dayCell('2026-01-20'))
      expect(isOn('2026-01-20')).toBe(true)
      expect(chip()).toHaveAttribute('aria-busy', 'true')
      await dragTo(chip(), dayCell('2026-01-21'))
      expect(onEventDrop).toHaveBeenCalledTimes(1)

      await act(async () => save.reject(new Error('409')))
      expect(isOn('2026-01-15')).toBe(true)
      expect(chip()).not.toHaveAttribute('aria-busy')
    })

    it('once saved it stays until the events of the app have it, and then they decide', async () => {
      const onEventDrop = vi.fn(() => Promise.resolve())
      const { rerender } = render(calendar({ onEventDrop }))
      await dragTo(chip(), dayCell('2026-01-20'))
      expect(isOn('2026-01-20')).toBe(true)
      expect(chip()).not.toHaveAttribute('aria-busy')
      rerender(calendar({ onEventDrop, events: [{ ...kickoff }] }))
      expect(isOn('2026-01-20')).toBe(true)
      rerender(calendar({ onEventDrop, events: [{ ...kickoff, date: new Date(2026, 0, 20, 14, 30) }] }))
      expect(isOn('2026-01-20')).toBe(true)
      // undone somewhere else
      rerender(calendar({ onEventDrop, events: [{ ...kickoff }] }))
      expect(isOn('2026-01-15')).toBe(true)
    })

    it('a plain void leaves the event where the app says', async () => {
      render(calendar())
      await dragTo(chip(), dayCell('2026-01-20'))
      expect(isOn('2026-01-15')).toBe(true)
    })
  })

  describe('Accessibility', () => {
    it('by keyboard: space picks up, the arrows go by day and by week, space drops', async () => {
      const onEventDrop = vi.fn(() => Promise.resolve())
      const onEventClick = vi.fn()
      render(calendar({ onEventDrop, onEventClick }))
      const said = announcements()
      chip().focus()
      await key('Space')
      expect(said).toContain('Kickoff em quinta-feira, 15 de janeiro de 2026.')
      await key('ArrowRight')
      expect(said).toContain('Kickoff em sexta-feira, 16 de janeiro de 2026.')
      await key('ArrowDown')
      expect(said).toContain('Kickoff em sexta-feira, 23 de janeiro de 2026.')
      await key('ArrowLeft')
      await key('ArrowUp')
      await key('ArrowUp')
      await key('Space')
      expect(onEventDrop).toHaveBeenCalledExactlyOnceWith(kickoff, new Date(2026, 0, 8, 14, 30))
      expect(said.at(-1)).toBe('Kickoff foi para quinta-feira, 8 de janeiro de 2026.')
      expect(onEventClick).not.toHaveBeenCalled()
      expect(chip()).toHaveFocus()
    })

    it('Escape cancels, and the arrows stop at the first and the last day', async () => {
      const onEventDrop = vi.fn()
      render(calendar({ onEventDrop }))
      const said = announcements()
      chip().focus()
      await key('Space')
      for (let i = 0; i < 8; i++) await key('ArrowUp')
      expect(said.at(-1)).toMatch(/1 de janeiro de 2026/)
      await key('Escape')
      expect(said.at(-1)).toBe('Movimento de Kickoff cancelado.')
      expect(onEventDrop).not.toHaveBeenCalled()
    })

    it('keeps the focus on the event when it goes back', async () => {
      const save = deferred()
      render(calendar({ onEventDrop: () => save.promise }))
      chip().focus()
      await key('Space')
      await key('ArrowRight')
      await key('Space')
      expect(isOn('2026-01-16')).toBe(true)
      await act(async () => save.reject(new Error('409')))
      expect(isOn('2026-01-15')).toBe(true)
      expect(chip()).toHaveFocus()
    })

    it('gives the focus to "+N more" when it is behind it', async () => {
      const busy = [1, 2].map(n => ({ id: `b${n}`, title: `Busy ${n}`, date: new Date(2026, 0, 16) }))
      const save = deferred()
      const App = () => {
        const [events] = useState([...busy, kickoff])
        return calendar({ events, onEventDrop: () => save.promise })
      }
      render(<App />)
      chip().focus()
      await key('Space')
      await key('ArrowRight')
      await key('Space')
      expect(screen.getByRole('button', { name: /^\+1 mais/ })).toHaveFocus()

      chip('Busy 1').focus()
      await act(async () => save.reject(new Error('409')))
      // the focus is somewhere else by then: it stays there
      expect(isOn('2026-01-15')).toBe(true)
      expect(chip('Busy 1')).toHaveFocus()
    })

    it('has no axe violations, and the instructions are in the language of the app', async () => {
      const { baseElement } = render(calendar({ onEventClick: vi.fn(), onDateClick: vi.fn() }))
      expect(chip()).toHaveAccessibleDescription(/^Para mover, pressione espaço/)
      expect(chip()).toHaveAttribute('aria-roledescription', 'evento móvel')
      await waitFor(async () =>
        expect(await axe(baseElement, { rules: { region: { enabled: false } } })).toHaveNoViolations()
      )
    })
  })
})
