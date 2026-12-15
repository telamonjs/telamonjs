/**
 * SignagePanel: a full-screen call display (current call, history, offline banner, chime, clock).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { SignagePanel, type SignageCall, type SignagePanelProps } from './SignagePanel'

expect.extend(axeMatchers)

const wrapper = withAppMessages({})
const NOW = new Date('2026-12-15T13:59:30.000Z')

const call = (n: number, extra: Partial<SignageCall> = {}): SignageCall => ({
  id: `c${n}`,
  code: `A${String(n).padStart(3, '0')}`,
  ...extra,
})

function renderPanel(props: SignagePanelProps = {}) {
  return render(<SignagePanel {...props} />, { wrapper })
}
const flush = () => act(async () => {})
const soundButton = () => screen.queryByRole('button', { name: 'Tap to enable sound' })

let play: ReturnType<typeof vi.spyOn<HTMLMediaElement, 'play'>>
let mutedAtPlay: boolean[]

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  mutedAtPlay = []
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    mutedAtPlay.push(this.muted)
    return Promise.resolve()
  })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('SignagePanel', () => {
  describe('Rendering', () => {
    it('shows the current call: code, label and place', () => {
      renderPanel({ current: call(7, { label: 'Maria S.', place: 'Room 3' }) })
      const region = screen.getByRole('region', { name: 'Current call' })
      expect(region).toHaveTextContent('A007')
      expect(region).toHaveTextContent('Maria S.')
      expect(region).toHaveTextContent('Room 3')
    })

    it('shows the waiting text without a current call', () => {
      renderPanel()
      expect(screen.getByRole('region', { name: 'Current call' })).toHaveTextContent('Waiting for calls')
    })

    it('lists the history in the given order, capped at 5 by default', () => {
      renderPanel({ current: call(9), history: [8, 7, 6, 5, 4, 3, 2].map(n => call(n, { place: `Desk ${n}` })) })
      const items = screen.getAllByRole('listitem')
      expect(items.map(li => li.textContent)).toEqual([
        'A008Desk 8',
        'A007Desk 7',
        'A006Desk 6',
        'A005Desk 5',
        'A004Desk 4',
      ])
    })

    it('historySize caps the history', () => {
      renderPanel({ history: [call(3), call(2), call(1)], historySize: 2 })
      expect(screen.getAllByRole('listitem')).toHaveLength(2)
    })

    it('renders the title and merges className on a full-screen root', () => {
      const { container } = renderPanel({ title: <span>Clinic</span>, className: 'bg-black' })
      expect(screen.getByText('Clinic')).toBeInTheDocument()
      expect(container.firstElementChild).toHaveClass('min-h-dvh', 'w-full', 'bg-black')
    })
  })

  describe('Interactions', () => {
    it('shows no sound button without a chime', () => {
      renderPanel({ current: call(1) })
      expect(soundButton()).not.toBeInTheDocument()
    })

    it('shows the sound button with a chime until a gesture primes the audio', async () => {
      renderPanel({ current: call(1), chime: '/chime.mp3' })
      expect(soundButton()).toBeInTheDocument()
      expect(play).not.toHaveBeenCalled()

      fireEvent.click(soundButton()!)
      await flush()
      expect(play).toHaveBeenCalledTimes(1)
      expect(mutedAtPlay).toEqual([true])
      const audio = play.mock.contexts[0] as HTMLMediaElement
      expect(audio.src).toContain('/chime.mp3')
      expect(audio.muted).toBe(false)
      expect(soundButton()).not.toBeInTheDocument()
    })

    it('plays the chime when current.id changes, not on the first call or on history changes', async () => {
      const { rerender } = renderPanel({ current: call(1), chime: '/chime.mp3' })
      await flush()
      expect(play).not.toHaveBeenCalled()

      rerender(<SignagePanel current={call(1)} history={[call(0)]} chime='/chime.mp3' />)
      await flush()
      expect(play).not.toHaveBeenCalled()

      rerender(<SignagePanel current={call(2)} history={[call(1)]} chime='/chime.mp3' />)
      await flush()
      expect(play).toHaveBeenCalledTimes(1)
      expect(mutedAtPlay).toEqual([false])
      // A successful play means sound is allowed: the button goes away.
      expect(soundButton()).not.toBeInTheDocument()

      // A re-call of the same code is a new id: it chimes again, on the same audio element.
      rerender(<SignagePanel current={{ ...call(2), id: 'c2-again' }} chime='/chime.mp3' />)
      await flush()
      expect(play).toHaveBeenCalledTimes(2)
      expect(play.mock.contexts[1]).toBe(play.mock.contexts[0])
    })

    it('a rejected play shows the button again', async () => {
      const { rerender } = renderPanel({ current: call(1), chime: '/chime.mp3' })
      fireEvent.click(soundButton()!)
      await flush()
      expect(soundButton()).not.toBeInTheDocument()

      play.mockImplementation(() => Promise.reject(new DOMException('blocked', 'NotAllowedError')))
      rerender(<SignagePanel current={call(2)} chime='/chime.mp3' />)
      await flush()
      expect(soundButton()).toBeInTheDocument()
    })

    it('a rejected priming keeps the button', async () => {
      play.mockImplementation(() => Promise.reject(new DOMException('blocked', 'NotAllowedError')))
      renderPanel({ chime: '/chime.mp3' })
      fireEvent.click(soundButton()!)
      await flush()
      expect(soundButton()).toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('shows the offline banner only when not connected', () => {
      const { rerender } = renderPanel({ current: call(1) })
      expect(screen.queryByText('Offline. Reconnecting...')).not.toBeInTheDocument()
      rerender(<SignagePanel current={call(1)} connected={false} />)
      expect(screen.getByRole('status')).toHaveTextContent('Offline. Reconnecting...')
    })

    it('the clock shows HH:mm and moves with the minute', () => {
      const { container } = renderPanel({ clock: true })
      const time = () => container.querySelector('time')
      expect(time()).toHaveTextContent('01:59 PM')
      act(() => vi.advanceTimersByTime(29_000))
      expect(time()).toHaveTextContent('01:59 PM')
      act(() => vi.advanceTimersByTime(1000))
      expect(time()).toHaveTextContent('02:00 PM')
    })

    it('no clock unless asked', () => {
      const { container } = renderPanel()
      expect(container.querySelector('time')).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('no history list when the history is empty or historySize is 0', () => {
      const { rerender } = renderPanel({ current: call(1), history: [] })
      expect(screen.queryByRole('list')).not.toBeInTheDocument()
      rerender(<SignagePanel current={call(1)} history={[call(0)]} historySize={0} />)
      expect(screen.queryByRole('list')).not.toBeInTheDocument()
    })

    it('a chime with no call yet does not play', async () => {
      renderPanel({ chime: '/chime.mp3' })
      await flush()
      expect(play).not.toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it('the current call is a polite, atomic live region', () => {
      renderPanel({ current: call(1) })
      const region = screen.getByRole('region', { name: 'Current call' })
      expect(region).toHaveAttribute('aria-live', 'polite')
      expect(region).toHaveAttribute('aria-atomic', 'true')
    })

    it('has no axe violations with a call, history, offline banner and sound button', async () => {
      vi.useRealTimers()
      const { container } = renderPanel({
        title: 'Front desk',
        current: call(5, { label: 'Ana', place: 'Room 1' }),
        history: [call(4, { place: 'Room 2' }), call(3)],
        connected: false,
        chime: '/chime.mp3',
        clock: true,
      })
      expect(await axe(container)).toHaveNoViolations()
    })

    it('has no axe violations when empty', async () => {
      vi.useRealTimers()
      const { container } = renderPanel()
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
