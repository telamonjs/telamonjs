import { useState } from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { withAppMessages } from '../../test/intl'
import { CalendarWithEvents, type CalendarEvent, type CalendarView } from './CalendarWithEvents'
import { dayCell, dragTo, key, mockLayout } from './calendar/drag-test-utils'

vi.unmock('../../ui/popover')
vi.unmock('../../ui/button')
expect.extend(axeMatchers)

// a Thursday; the week goes from Sunday 25 to Saturday 31
const jan29 = new Date(2026, 0, 29)
const at = (h: number, m = 0) => new Date(2026, 0, 29, h, m)
const events: CalendarEvent[] = [
  { id: '1', title: 'Review', date: at(16) },
  { id: '2', title: 'Kickoff', date: at(9, 30) },
  { id: '3', title: 'Holiday', date: at(0) },
  { id: '4', title: 'Delivery', date: at(12), allDay: true },
]
const title = () => screen.getByRole('heading').textContent
const week = (from: [number, number, number], to: [number, number, number]) => ({
  from: new Date(...from),
  to: new Date(...to),
  view: 'week',
})
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

beforeEach(() => void mockLayout())
afterEach(() => vi.restoreAllMocks())

describe('CalendarWithEvents week view', () => {
  describe('Rendering', () => {
    it('shows every event of the day in the order of the hours, with the time of those that have one', () => {
      render(<CalendarWithEvents view='week' defaultDate={jan29} events={events} onEventClick={vi.fn()} />)
      expect(document.querySelectorAll('[data-day]')).toHaveLength(7)
      expect(within(dayCell('2026-01-29')).getAllByRole('button').map(b => b.textContent)).toEqual([
        'Holiday',
        '09:30 Kickoff',
        'Delivery',
        '16:00 Review',
      ])
      expect(title()).toBe('25 – 31 de janeiro de 2026')
    })

    it('the time and the title are in the language of the user', () => {
      render(<CalendarWithEvents view='week' defaultDate={jan29} events={events} />, { wrapper: withAppMessages({}) })
      expect(screen.getByText('4:00 PM').parentElement).toHaveTextContent('4:00 PM Review')
      expect(title()).toBe('January 25 – 31, 2026')
    })

    it('the month is the default, with no switch and no time', () => {
      render(<CalendarWithEvents defaultDate={jan29} events={events} onEventClick={vi.fn()} />)
      expect(screen.queryByRole('button', { name: 'Semana' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Kickoff' })).toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('previous, next and today go by week; onMonthChange only when the month changes', async () => {
      const onMonthChange = vi.fn()
      const onRangeChange = vi.fn()
      render(
        <CalendarWithEvents
          defaultView='week'
          defaultDate={jan29}
          events={[]}
          onMonthChange={onMonthChange}
          onRangeChange={onRangeChange}
        />
      )
      expect(onRangeChange).not.toHaveBeenCalled()
      await press('Semana anterior')
      expect(onRangeChange).toHaveBeenLastCalledWith(week([2026, 0, 18], [2026, 0, 24]))
      expect(onMonthChange).not.toHaveBeenCalled()
      await press('Próxima semana')
      await press('Próxima semana')
      expect(onRangeChange).toHaveBeenLastCalledWith(week([2026, 1, 1], [2026, 1, 7]))
      expect(onMonthChange).toHaveBeenCalledExactlyOnceWith(new Date(2026, 1, 1))
      await press('Hoje')
      expect(onRangeChange).toHaveBeenCalledTimes(4)
      await press('Hoje')
      expect(onRangeChange).toHaveBeenCalledTimes(4)
    })

    it('the switch changes the view and reports it, with the days now on screen', async () => {
      const onViewChange = vi.fn()
      const onRangeChange = vi.fn()
      render(
        <CalendarWithEvents
          views={['month', 'week']}
          defaultDate={jan29}
          events={events}
          onViewChange={onViewChange}
          onRangeChange={onRangeChange}
        />
      )
      expect(screen.getByRole('button', { name: 'Mês', pressed: true })).toBeInTheDocument()
      await press('Mês')
      expect(onViewChange).not.toHaveBeenCalled()
      await press('Semana')
      expect(onViewChange).toHaveBeenCalledExactlyOnceWith('week')
      expect(onRangeChange).toHaveBeenCalledExactlyOnceWith(week([2026, 0, 25], [2026, 0, 31]))
      await press('Mês')
      expect(onRangeChange).toHaveBeenLastCalledWith({
        from: new Date(2025, 11, 28),
        to: new Date(2026, 0, 31),
        view: 'month',
      })
    })
  })

  describe('State Management', () => {
    it('controlled: the app decides, and the range follows what is on screen', async () => {
      const onRangeChange = vi.fn()
      const refuse = vi.fn()
      const props = { views: ['month', 'week'] as CalendarView[], defaultDate: jan29, events, onRangeChange }
      const { unmount } = render(<CalendarWithEvents {...props} view='month' onViewChange={refuse} />)
      await press('Semana')
      expect(refuse).toHaveBeenCalledWith('week')
      expect(document.querySelectorAll('[data-day]').length).toBeGreaterThan(7)
      expect(onRangeChange).not.toHaveBeenCalled()
      unmount()

      const App = () => {
        const [view, setView] = useState<CalendarView>('month')
        return <CalendarWithEvents {...props} view={view} onViewChange={setView} />
      }
      render(<App />)
      await press('Semana')
      expect(onRangeChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('Accessibility', () => {
    it('events move by mouse and by keyboard, where up and down go day by day too', async () => {
      const onEventDrop = vi.fn()
      render(<CalendarWithEvents view='week' defaultDate={jan29} events={events} onEventDrop={onEventDrop} />)
      const kickoff = screen.getByRole('button', { name: '09:30 Kickoff' })
      await dragTo(kickoff, dayCell('2026-01-26'))
      expect(onEventDrop).toHaveBeenLastCalledWith(events[1], new Date(2026, 0, 26, 9, 30))
      kickoff.focus()
      await key('Space')
      await key('ArrowDown')
      await key('ArrowRight')
      await key('ArrowUp')
      await key('Space')
      expect(onEventDrop).toHaveBeenLastCalledWith(events[1], new Date(2026, 0, 30, 9, 30))
    })

    it('has no axe violations', async () => {
      const { container } = render(
        <CalendarWithEvents
          view='week'
          views={['month', 'week']}
          defaultDate={jan29}
          events={events}
          onEventClick={vi.fn()}
          onDateClick={vi.fn()}
          onEventDrop={vi.fn()}
        />
      )
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
