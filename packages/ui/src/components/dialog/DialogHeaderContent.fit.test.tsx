import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DialogHeaderContent } from './DialogHeaderContent'

vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => false }))

// jsdom has no layout: this pins what makes the row wrap in a browser
describe('DialogHeaderContent with stats beside the title', () => {
  it('lets the stats go to a line below, and keeps the badge and the actions beside the title', () => {
    render(
      <DialogHeaderContent
        item={{ status: 'OPEN' }}
        mode='view'
        config={{
          icon: 'User',
          title: 'Order 1',
          badge: { field: 'status' },
          actions: <button type='button'>Open record</button>,
          stats: { columns: 2, items: [{ label: 'Total', value: 10, icon: 'User' }] },
        }}
      />
    )
    const row = document.querySelector('.flex-wrap')
    expect(row?.children).toHaveLength(2)
    const [identity, stats] = Array.from(row?.children ?? []) as HTMLElement[]
    expect(stats).toContainElement(screen.getByText('Total'))

    // its size is its content's, not 0: the stats leave before the title is cut
    expect(identity).toHaveClass('flex-auto', 'min-w-0')
    expect(identity).toContainElement(screen.getByRole('button', { name: 'Open record' }))
    expect(screen.getByRole('heading').parentElement).not.toHaveClass('flex-wrap')
    expect(screen.getByRole('heading').parentElement).toHaveTextContent('Order 1OPEN')
  })
})

describe('DialogHeaderContent: the room of the close button', () => {
  const top = (y: Record<string, number>) =>
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === 'dialog-header-stats-row' ? y.stats! : 0
    })
  const stats = () => document.querySelector('[data-slot=dialog-header-stats-row]')
  const header = () => (
    <DialogHeaderContent
      item={{}}
      mode='view'
      config={{ icon: 'User', title: 'Order 1', stats: { items: [{ label: 'Total', value: 10, icon: 'User' }] } }}
    />
  )
  afterEach(() => vi.restoreAllMocks())

  it('is left free by the stats beside the title', () => {
    top({ stats: 0 })
    render(header())
    expect(stats()).toHaveClass('relative', 'right-[calc(1.5rem+var(--dialog-nav,0px))]')
  })

  it('is not taken from the stats on a line of their own', () => {
    top({ stats: 60 })
    render(header())
    expect(stats()).not.toHaveClass('right-[calc(1.5rem+var(--dialog-nav,0px))]')
    // the first line still leaves it, the row does not
    expect(stats()?.previousElementSibling?.className).toContain('pr-[calc(1.5rem+var(--dialog-nav,0px))]')
    expect(stats()?.parentElement?.className).not.toContain('pr-')
  })
})
