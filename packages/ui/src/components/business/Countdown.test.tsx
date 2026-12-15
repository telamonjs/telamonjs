/**
 * Countdown: a ticking mm:ss timer with milestone announcements and onExpire.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { Countdown, type CountdownProps } from './Countdown'

expect.extend(axeMatchers)

const wrapper = withAppMessages({})
const NOW = new Date('2026-12-15T12:00:00.000Z')
const inSeconds = (s: number) => new Date(NOW.getTime() + s * 1000)

function renderCountdown(props: CountdownProps) {
  return render(<Countdown {...props} />, { wrapper })
}
const timer = () => screen.getByRole('timer')
const live = (container: HTMLElement) => container.querySelector('[aria-live="polite"]')
const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => vi.useRealTimers())

describe('Countdown', () => {
  describe('Rendering', () => {
    it.each([
      [4 * 60 + 7, '04:07'],
      [59, '00:59'],
      [3599, '59:59'],
      [3600, '1:00:00'],
      [2 * 3600 + 5 * 60 + 9, '2:05:09'],
    ])('%i seconds left reads "%s"', (seconds, text) => {
      renderCountdown({ until: inSeconds(seconds) })
      expect(timer()).toHaveTextContent(text)
    })

    it('accepts an ISO string', () => {
      renderCountdown({ until: '2026-12-15T12:01:30.000Z' })
      expect(timer()).toHaveTextContent('01:30')
    })

    it('shows the expired text at or after until', () => {
      renderCountdown({ until: NOW })
      expect(timer()).toHaveTextContent('Expired')
    })

    it('merges className', () => {
      const { container } = renderCountdown({ until: inSeconds(10), className: 'ml-2' })
      expect(container.firstElementChild).toHaveClass('ml-2')
    })
  })

  describe('Interactions', () => {
    it('counts down every second and expires', () => {
      renderCountdown({ until: inSeconds(3) })
      expect(timer()).toHaveTextContent('00:03')
      tick(1000)
      expect(timer()).toHaveTextContent('00:02')
      tick(2000)
      expect(timer()).toHaveTextContent('Expired')
    })

    it('calls onExpire exactly once when it reaches zero', () => {
      const onExpire = vi.fn()
      renderCountdown({ until: inSeconds(2), onExpire })
      tick(1000)
      expect(onExpire).not.toHaveBeenCalled()
      tick(1000)
      expect(onExpire).toHaveBeenCalledTimes(1)
      tick(5000)
      expect(onExpire).toHaveBeenCalledTimes(1)
    })

    it('calls onExpire once after mount when already expired', () => {
      const onExpire = vi.fn()
      renderCountdown({ until: inSeconds(-10), onExpire })
      expect(onExpire).toHaveBeenCalledTimes(1)
      tick(3000)
      expect(onExpire).toHaveBeenCalledTimes(1)
    })

    it('a new onExpire identity does not re-arm it, and the latest one is called', () => {
      const first = vi.fn()
      const second = vi.fn()
      const until = inSeconds(-1)
      const { rerender } = renderCountdown({ until, onExpire: first })
      expect(first).toHaveBeenCalledTimes(1)
      rerender(<Countdown until={until} onExpire={second} />)
      expect(second).not.toHaveBeenCalled()

      const later = inSeconds(2)
      const third = vi.fn()
      rerender(<Countdown until={later} onExpire={() => undefined} />)
      rerender(<Countdown until={later} onExpire={third} />)
      tick(2000)
      expect(third).toHaveBeenCalledTimes(1)
    })

    it('a new until re-arms it', () => {
      const onExpire = vi.fn()
      const { rerender } = renderCountdown({ until: inSeconds(1), onExpire })
      tick(1000)
      expect(onExpire).toHaveBeenCalledTimes(1)
      rerender(<Countdown until={inSeconds(3)} onExpire={onExpire} />)
      expect(timer()).toHaveTextContent('00:02')
      tick(2000)
      expect(onExpire).toHaveBeenCalledTimes(2)
    })
  })

  describe('Edge Cases', () => {
    it('an invalid date renders nothing and never expires', () => {
      const onExpire = vi.fn()
      const { container } = renderCountdown({ until: 'nope', onExpire })
      expect(container).toBeEmptyDOMElement()
      tick(2000)
      expect(onExpire).not.toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it('announces whole minutes, not ordinary seconds', () => {
      const { container } = renderCountdown({ until: inSeconds(5 * 60) })
      expect(live(container)).toHaveTextContent('5 minutes left')
      tick(1000)
      expect(timer()).toHaveTextContent('04:59')
      expect(live(container)).toHaveTextContent('5 minutes left')
      tick(58_000)
      expect(live(container)).toHaveTextContent('5 minutes left')
      tick(1000)
      expect(live(container)).toHaveTextContent('4 minutes left')
    })

    it('announces 1 minute, then 30 and 10 seconds, then expired', () => {
      const { container } = renderCountdown({ until: inSeconds(61) })
      expect(live(container)).toHaveTextContent('2 minutes left')
      tick(1000)
      expect(live(container)).toHaveTextContent('1 minute left')
      tick(29_000)
      expect(live(container)).toHaveTextContent('1 minute left')
      tick(1000)
      expect(live(container)).toHaveTextContent('30 seconds left')
      tick(19_000)
      expect(live(container)).toHaveTextContent('30 seconds left')
      tick(1000)
      expect(live(container)).toHaveTextContent('10 seconds left')
      tick(9000)
      expect(live(container)).toHaveTextContent('10 seconds left')
      tick(1000)
      expect(live(container)).toHaveTextContent('Expired')
    })

    it('the ticking text is a timer outside the live region', () => {
      const { container } = renderCountdown({ until: inSeconds(90) })
      expect(timer()).not.toHaveAttribute('aria-live')
      expect(live(container)).not.toContainElement(timer())
      expect(live(container)).toHaveClass('sr-only')
    })

    it('has no axe violations', async () => {
      vi.useRealTimers()
      const { container } = renderCountdown({ until: new Date(Date.now() + 90_000) })
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
