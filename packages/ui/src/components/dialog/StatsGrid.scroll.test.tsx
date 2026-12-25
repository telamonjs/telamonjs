/** The stats of a dialog header that scroll sideways can be reached by keyboard; the ones that fit are no stop. */
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { DialogHeaderContent } from './DialogHeaderContent'
import { StatsRow, StatsStrip } from './StatsGrid'
import { Dialog, DialogContent, DialogTitle } from '../../ui/dialog'

vi.unmock('../../ui/dialog')
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => true }))

let resized: () => void = () => {}
let content = 900
const items = Array.from({ length: 5 }, (_, i) => ({ label: `Stat ${i}`, value: i, icon: 'User' }))
const strip = () => screen.queryByRole('group', { name: 'Resumo' })

beforeEach(() => {
  content = 900
  // jsdom has no layout
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320)
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => content)
  vi.stubGlobal('ResizeObserver', class {
    constructor(run: () => void) {
      resized = run
    }
    observe() {}
    disconnect() {}
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe.each([['StatsStrip', StatsStrip], ['StatsRow', StatsRow]])('%s', (_, Stats) => {
  it('takes the focus and has a name while it scrolls, and only then', async () => {
    const { container } = render(<Stats item={{}} stats={{ items }} />)
    expect(strip()).toHaveAttribute('tabindex', '0')
    expect((await axe(container)).violations).toEqual([])
    content = 320
    act(() => resized())
    expect(strip()).toBeNull()
    expect(container.querySelector('[tabindex]')).toBeNull()
  })

  it('measures stats that only show later', () => {
    const { rerender } = render(<Stats item={{}} stats={{ items: items.map(i => ({ ...i, hidden: true })) }} />)
    expect(strip()).toBeNull()
    rerender(<Stats item={{}} stats={{ items }} />)
    expect(strip()).toHaveAttribute('tabindex', '0')
  })
})

it('does not take the initial focus of the dialog', () => {
  render(
    <Dialog open>
      <DialogContent>
        <DialogTitle>Order</DialogTitle>
        <DialogHeaderContent item={{}} mode='view' config={{ icon: 'User', title: 'Order', stats: { items } }} />
        <button>Edit</button>
      </DialogContent>
    </Dialog>
  )
  expect(strip()).toHaveAttribute('tabindex', '0')
  expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus()
})
