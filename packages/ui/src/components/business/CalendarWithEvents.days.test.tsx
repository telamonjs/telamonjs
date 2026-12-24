import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { CalendarWithEvents, type CalendarEvent } from './CalendarWithEvents'

vi.unmock('../../ui/popover')
vi.unmock('../../ui/button')
expect.extend(axeMatchers)

const jan15 = new Date(2026, 0, 15)
const events: CalendarEvent[] = ['Kickoff', 'Delivery', 'Invoice', 'Review'].map((title, i) => ({
  id: String(i),
  title,
  date: new Date(2026, 0, 15, 9 + i),
}))
const FULL = 'quinta-feira, 15 de janeiro de 2026'
const cell = () => screen.getByRole('group', { name: FULL })

describe('CalendarWithEvents days and events', () => {
  describe('Rendering', () => {
    it('without handlers there is nothing to click: no button, no pointer, no hover', () => {
      render(<CalendarWithEvents defaultDate={jan15} events={events.slice(0, 2)} />)
      expect(within(cell()).queryByRole('button')).not.toBeInTheDocument()
      expect(cell().outerHTML).not.toMatch(/cursor-pointer|hover:|tabindex/)
    })

    it('marks today, and only today', () => {
      const { container, unmount } = render(<CalendarWithEvents events={[]} />)
      expect(container.querySelectorAll('[aria-current="date"]')).toHaveLength(1)
      expect(container.querySelector('[aria-current="date"]')).toHaveTextContent(String(new Date().getDate()))
      unmount()
      render(<CalendarWithEvents events={[]} onDateClick={vi.fn()} />)
      expect(screen.getByRole('button', { current: 'date' })).toHaveTextContent(String(new Date().getDate()))
    })
  })

  describe('Interactions', () => {
    it('an event is a button named by its title, and a click on it is not a click on the day', async () => {
      const onEventClick = vi.fn()
      const onDateClick = vi.fn()
      render(
        <CalendarWithEvents defaultDate={jan15} events={events} onEventClick={onEventClick} onDateClick={onDateClick} />
      )
      screen.getByRole('button', { name: 'Kickoff' }).focus()
      await userEvent.keyboard('{Enter}')
      expect(onEventClick).toHaveBeenCalledExactlyOnceWith(events[0])
      expect(onDateClick).not.toHaveBeenCalled()
    })

    it('the day number is a button named by the full date; a click anywhere in the cell counts once', async () => {
      const onDateClick = vi.fn()
      render(<CalendarWithEvents defaultDate={jan15} events={events} onDateClick={onDateClick} />)
      screen.getByRole('button', { name: FULL }).focus()
      await userEvent.keyboard('{Enter}')
      expect(onDateClick).toHaveBeenCalledExactlyOnceWith(jan15)
      await userEvent.click(cell())
      expect(onDateClick).toHaveBeenCalledTimes(2)
      // an event that does nothing by itself is part of the cell
      await userEvent.click(screen.getByText('Kickoff'))
      expect(onDateClick).toHaveBeenCalledTimes(3)
    })

    it('"+N more" opens the whole day, and is not a click on the day', async () => {
      const onEventClick = vi.fn()
      const onDateClick = vi.fn()
      render(
        <CalendarWithEvents defaultDate={jan15} events={events} onEventClick={onEventClick} onDateClick={onDateClick} />
      )
      const more = screen.getByRole('button', { name: `+2 mais, ${FULL}` })
      await userEvent.click(more)
      const day = screen.getByRole('dialog', { name: FULL })
      expect(within(day).getAllByRole('button').map(b => b.textContent)).toEqual(events.map(e => e.title))
      await userEvent.click(within(day).getByText(FULL))
      expect(onDateClick).not.toHaveBeenCalled()

      await userEvent.click(within(day).getByRole('button', { name: 'Review' }))
      expect(onEventClick).toHaveBeenCalledExactlyOnceWith(events[3])
      expect(onDateClick).not.toHaveBeenCalled()
      // closed with the focus on what opened it, where a dialog of the app returns to
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(more).toHaveFocus()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations with handlers and the day open', async () => {
      const { baseElement } = render(
        <CalendarWithEvents defaultDate={jan15} events={events} onEventClick={vi.fn()} onDateClick={vi.fn()} />
      )
      await userEvent.click(screen.getByRole('button', { name: /^\+2 mais/ }))
      expect(await axe(baseElement, { rules: { region: { enabled: false } } })).toHaveNoViolations()
    })
  })
})
