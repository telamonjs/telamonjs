import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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
