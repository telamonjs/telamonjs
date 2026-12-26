/**
 * HeaderAction / HeaderActionsBar against the REAL Button and Popover primitives.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { HelpCircle } from 'lucide-react'
import { HeaderAction, HeaderActionsBar } from './header-actions'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { withAppMessages } from '../test/intl'

expect.extend(axeMatchers)
vi.unmock('../ui/button')
vi.unmock('../ui/popover')

const wrapper = withAppMessages({})

// The bar measures its parent row: `scroll` while the low actions are in it, `scrollCollapsed` once they left
const box = { client: 0, scroll: 0, scrollCollapsed: 0 }
const observed: Array<() => void> = []
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.dataset.testid !== 'row') return 0
    return this.querySelector('[data-collapsed]') ? box.scrollCollapsed : box.scroll
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.dataset.testid === 'row' ? box.client : 0
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private cb: () => void) {}
      observe() {
        observed.push(this.cb)
      }
      unobserve() {}
      disconnect() {}
    }
  )
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  observed.length = 0
})

const onHelp = vi.fn()
const bar = () => (
  <div data-testid='row'>
    <HeaderActionsBar>
      <HeaderAction label='Help' icon={HelpCircle} onClick={onHelp} priority='low' />
      <HeaderAction label='Session' priority='low'>
        <span>12:30</span>
      </HeaderAction>
      <HeaderAction label='Notifications'>
        <button type='button'>Bell</button>
      </HeaderAction>
    </HeaderActionsBar>
  </div>
)

describe('HeaderAction', () => {
  it('collapses when an action grows on its own, without the bar rendering again', async () => {
    box.scroll = 900
    box.scrollCollapsed = 800
    box.client = 1000
    render(bar(), { wrapper })
    expect(screen.queryByTestId('header-actions-more')).not.toBeInTheDocument()
    box.scroll = 1200
    screen.getByText('Bell').textContent = 'Bell (99 new)'
    expect(await screen.findByTestId('header-actions-more')).toBeInTheDocument()
  })

  describe('Rendering', () => {
    it('is a button with its icon and a label that drops to the icon below sm, named by aria-label', () => {
      box.scroll = 300
      box.client = 1000
      render(bar(), { wrapper })
      const help = screen.getByRole('button', { name: 'Help' })
      expect(help).toHaveAttribute('title', 'Help')
      expect(screen.getByText('Help')).toHaveClass('hidden', 'sm:inline')
      expect(screen.getByText('12:30')).toBeInTheDocument()
      expect(screen.queryByTestId('header-actions-more')).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('moves the low-priority actions into the "⋯" menu while the row does not fit; high ones stay', async () => {
      box.scroll = 420
      box.scrollCollapsed = 340
      box.client = 360
      render(bar(), { wrapper })
      expect(screen.queryByRole('button', { name: 'Help' })).not.toBeInTheDocument()
      expect(screen.queryByText('12:30')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Bell' })).toBeInTheDocument()

      await userEvent.click(screen.getByTestId('header-actions-more'))
      const help = await screen.findByRole('button', { name: 'Help' })
      expect(screen.getByText('12:30')).toBeInTheDocument()
      expect(screen.getByText('Session')).toBeInTheDocument()
      await userEvent.click(help)
      expect(onHelp).toHaveBeenCalled()
      expect(screen.queryByText('12:30')).not.toBeInTheDocument() // the menu closed
    })

    it('brings them back once the row is as wide as it needed', () => {
      box.scroll = 420
      box.scrollCollapsed = 340
      box.client = 360
      render(bar(), { wrapper })
      expect(screen.getByTestId('header-actions-more')).toBeInTheDocument()
      box.client = 430
      act(() => observed.forEach(cb => cb()))
      expect(screen.queryByTestId('header-actions-more')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Help' })).toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('a menu open in the bar stays when the row stops fitting (a stat that came late); its action leaves once it closes', async () => {
      box.scroll = 900
      box.scrollCollapsed = 800
      box.client = 1000
      const ui = () => (
        <div data-testid='row'>
          <HeaderActionsBar>
            <HeaderAction label='Print' priority='low'>
              <Popover>
                <PopoverTrigger>Print</PopoverTrigger>
                <PopoverContent>Labels</PopoverContent>
              </Popover>
            </HeaderAction>
          </HeaderActionsBar>
        </div>
      )
      const { rerender } = render(ui(), { wrapper })
      await userEvent.click(screen.getByRole('button', { name: 'Print' }))
      box.scroll = 1200
      rerender(ui())
      expect(screen.getByText('Labels')).toBeInTheDocument()
      await userEvent.keyboard('{Escape}')
      expect(await screen.findByTestId('header-actions-more')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Print' })).not.toBeInTheDocument()
    })

    it('without low-priority actions there is no "⋯" button, even when the row overflows', () => {
      box.scroll = 420
      box.client = 360
      render(
        <div data-testid='row'>
          <HeaderActionsBar>
            <HeaderAction label='Help' icon={HelpCircle} />
          </HeaderActionsBar>
        </div>,
        { wrapper }
      )
      expect(screen.queryByTestId('header-actions-more')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Help' })).toBeInTheDocument()
    })

    it('outside a bar it is a plain button', () => {
      render(<HeaderAction label='Help' icon={HelpCircle} priority='low' />, { wrapper })
      expect(screen.getByRole('button', { name: 'Help' })).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      box.scroll = 300
      box.client = 1000
      const { container } = render(bar(), { wrapper })
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
