/**
 * ElapsedTime: a tone pill with the time since `since`, ticking on the shared clock.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { ElapsedTime, type ElapsedTimeProps } from './ElapsedTime'

expect.extend(axeMatchers)

const wrapper = withAppMessages({})
const NOW = new Date('2026-12-15T12:00:00.000Z')
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000)

function renderElapsed(props: ElapsedTimeProps) {
  return render(<ElapsedTime {...props} />, { wrapper })
}
const pill = (container: HTMLElement) => container.querySelector('time')

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => vi.useRealTimers())

describe('ElapsedTime', () => {
  describe('Rendering', () => {
    it.each([
      [0, '0 min'],
      [7, '7 min'],
      [59, '59 min'],
      [60, '1 h 00'],
      [65, '1 h 05'],
      [23 * 60 + 59, '23 h 59'],
      [24 * 60, '1 d 0 h'],
      [2 * 24 * 60 + 3 * 60 + 40, '2 d 3 h'],
    ])('%i minutes reads "%s"', (minutes, text) => {
      const { container } = renderElapsed({ since: minutesAgo(minutes) })
      expect(pill(container)).toHaveTextContent(text)
    })

    it('accepts an ISO string and puts it in dateTime', () => {
      const { container } = renderElapsed({ since: '2026-12-15T11:30:00.000Z' })
      const el = pill(container)
      expect(el).toHaveTextContent('30 min')
      expect(el).toHaveAttribute('datetime', '2026-12-15T11:30:00.000Z')
    })

    it('has the start time, formatted, as title', () => {
      const { container } = renderElapsed({ since: '2026-12-15T11:30:00.000Z' })
      expect(pill(container)?.getAttribute('title')).toMatch(/12\/15\/2026.*11:30/)
    })

    it('is neutral without thresholds', () => {
      const { container } = renderElapsed({ since: minutesAgo(500) })
      expect(pill(container)).toHaveAttribute('data-tone', 'neutral')
      expect(pill(container)).toHaveClass('bg-muted')
    })

    it('takes the tone of the highest threshold that has passed', () => {
      const thresholds: ElapsedTimeProps['thresholds'] = [
        { afterMinutes: 30, tone: 'danger' },
        { afterMinutes: 10, tone: 'warning' },
      ]
      const below = renderElapsed({ since: minutesAgo(9), thresholds })
      expect(pill(below.container)).toHaveAttribute('data-tone', 'neutral')
      below.unmount()

      const warning = renderElapsed({ since: minutesAgo(10), thresholds })
      expect(pill(warning.container)).toHaveAttribute('data-tone', 'warning')
      expect(pill(warning.container)).toHaveClass('bg-amber-100')
      warning.unmount()

      const danger = renderElapsed({ since: minutesAgo(45), thresholds })
      expect(pill(danger.container)).toHaveAttribute('data-tone', 'danger')
    })

    it('merges className', () => {
      const { container } = renderElapsed({ since: NOW, className: 'ml-2' })
      expect(pill(container)).toHaveClass('ml-2')
    })
  })

  describe('Interactions', () => {
    it('ticks as time passes, and changes tone on a threshold', () => {
      const { container } = renderElapsed({
        since: minutesAgo(9),
        thresholds: [{ afterMinutes: 10, tone: 'warning' }],
      })
      expect(pill(container)).toHaveTextContent('9 min')
      act(() => vi.advanceTimersByTime(59_000))
      expect(pill(container)).toHaveTextContent('9 min')
      act(() => vi.advanceTimersByTime(1_000))
      expect(pill(container)).toHaveTextContent('10 min')
      expect(pill(container)).toHaveAttribute('data-tone', 'warning')
      act(() => vi.advanceTimersByTime(50 * 60_000))
      expect(pill(container)).toHaveTextContent('1 h 00')
    })
  })

  describe('Edge Cases', () => {
    it('a since in the future (clock skew) reads "0 min"', () => {
      const { container } = renderElapsed({ since: new Date(NOW.getTime() + 5 * 60_000) })
      expect(pill(container)).toHaveTextContent('0 min')
    })

    it('an invalid date renders nothing', () => {
      const { container } = renderElapsed({ since: 'not a date' })
      expect(container).toBeEmptyDOMElement()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      vi.useRealTimers()
      const { container } = renderElapsed({
        since: new Date(Date.now() - 90 * 60_000),
        thresholds: [{ afterMinutes: 60, tone: 'danger' }],
      })
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
