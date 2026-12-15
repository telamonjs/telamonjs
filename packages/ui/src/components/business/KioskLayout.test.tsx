/**
 * KioskLayout: a full-screen touch layout with an idle timeout.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { KioskLayout, type KioskLayoutProps } from './KioskLayout'

expect.extend(axeMatchers)

function renderKiosk(props: Partial<KioskLayoutProps> = {}) {
  return render(
    <KioskLayout {...props}>
      <button type='button'>Start</button>
    </KioskLayout>
  )
}
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('KioskLayout', () => {
  describe('Rendering', () => {
    it('renders children on a full-screen, touch-friendly root', () => {
      const { container } = renderKiosk({ className: 'bg-muted' })
      expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
      expect(container.firstElementChild).toHaveClass(
        'min-h-dvh',
        'w-full',
        'select-none',
        'touch-manipulation',
        '[&_button]:min-h-16',
        '[&_a]:min-h-16',
        'bg-muted'
      )
    })
  })

  describe('Interactions', () => {
    it('prevents the context menu', () => {
      const { container } = renderKiosk()
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      container.firstElementChild!.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    })

    it('calls onIdle after idleTimeoutSeconds without input', () => {
      const onIdle = vi.fn()
      renderKiosk({ idleTimeoutSeconds: 30, onIdle })
      wait(29_999)
      expect(onIdle).not.toHaveBeenCalled()
      wait(1)
      expect(onIdle).toHaveBeenCalledTimes(1)
    })

    it('does not fire while input keeps coming', () => {
      const onIdle = vi.fn()
      renderKiosk({ idleTimeoutSeconds: 10, onIdle })
      const button = screen.getByRole('button')
      for (let i = 0; i < 5; i++) {
        wait(9000)
        fireEvent.pointerDown(button)
        wait(500)
        fireEvent.keyDown(button, { key: 'a' })
        wait(500)
        fireEvent.touchStart(button)
      }
      expect(onIdle).not.toHaveBeenCalled()
    })

    it('fires once while idle and re-arms after the next interaction', () => {
      const onIdle = vi.fn()
      renderKiosk({ idleTimeoutSeconds: 5, onIdle })
      wait(5000)
      wait(60_000)
      expect(onIdle).toHaveBeenCalledTimes(1)

      fireEvent.pointerDown(document.body)
      wait(4999)
      expect(onIdle).toHaveBeenCalledTimes(1)
      wait(1)
      expect(onIdle).toHaveBeenCalledTimes(2)
    })
  })

  describe('State Management', () => {
    it('calls the latest onIdle without restarting the timer', () => {
      const first = vi.fn()
      const second = vi.fn()
      const { rerender } = renderKiosk({ idleTimeoutSeconds: 10, onIdle: first })
      wait(6000)
      rerender(
        <KioskLayout idleTimeoutSeconds={10} onIdle={second}>
          <button type='button'>Start</button>
        </KioskLayout>
      )
      wait(4000)
      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalledTimes(1)
    })

    it('a new idleTimeoutSeconds restarts the timer', () => {
      const onIdle = vi.fn()
      const { rerender } = renderKiosk({ idleTimeoutSeconds: 10, onIdle })
      wait(8000)
      rerender(
        <KioskLayout idleTimeoutSeconds={5} onIdle={onIdle}>
          <button type='button'>Start</button>
        </KioskLayout>
      )
      wait(4999)
      expect(onIdle).not.toHaveBeenCalled()
      wait(1)
      expect(onIdle).toHaveBeenCalledTimes(1)
    })
  })

  describe('Edge Cases', () => {
    it('no timer without both idleTimeoutSeconds and onIdle', () => {
      const onIdle = vi.fn()
      renderKiosk({ onIdle })
      renderKiosk({ idleTimeoutSeconds: 1 })
      expect(vi.getTimerCount()).toBe(0)
      wait(10_000)
      expect(onIdle).not.toHaveBeenCalled()
    })

    it('unmount clears the timer and the listeners', () => {
      const onIdle = vi.fn()
      const { unmount } = renderKiosk({ idleTimeoutSeconds: 5, onIdle })
      expect(vi.getTimerCount()).toBe(1)
      unmount()
      expect(vi.getTimerCount()).toBe(0)
      fireEvent.pointerDown(document.body)
      expect(vi.getTimerCount()).toBe(0)
      wait(10_000)
      expect(onIdle).not.toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      vi.useRealTimers()
      const { container } = renderKiosk({ idleTimeoutSeconds: 60, onIdle: () => undefined })
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
