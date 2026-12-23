/**
 * Rich dialog header on a phone (< 768px): the record's identity first (icon,
 * title, subtitle, badge; the title takes up to two lines, never hidden), then the stats
 * as a compact strip that fits the width. Desktop keeps the inline stat cards.
 */
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DialogHeaderContent } from './DialogHeaderContent'
import type { DialogHeaderConfig } from '../../types/dialog-header'

let mockIsMobile = true
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))

interface V {
  plate: string
  trips: number
}
const item: V = { plate: 'ABC-1234', trips: 12 }
const stat = (label: string, value: string) => ({ label, value, icon: 'Route', color: 'blue' as const })
const config = (n: number): DialogHeaderConfig<V> => ({
  icon: 'Truck',
  iconColor: 'blue',
  title: v => v.plate,
  subtitle: 'Heavy truck',
  stats: { items: ['Trips', 'Km', 'Stops', 'Alerts', 'Hours'].slice(0, n).map(l => stat(l, '7')) },
})

beforeEach(() => {
  mockIsMobile = true
})

describe('DialogHeaderContent on mobile', () => {
  it('shows the title and subtitle before the stats, the title on up to two lines', () => {
    render(<DialogHeaderContent<V> item={item} mode='view' config={config(3)} />)
    const title = screen.getByRole('heading', { name: 'ABC-1234' })
    expect(title).toHaveClass('line-clamp-2', 'break-words')
    expect(title).not.toHaveClass('truncate')
    expect(screen.getByText('Heavy truck')).toBeInTheDocument()
    const strip = document.querySelector('[data-slot="dialog-header-stats"]')!
    // DOM order: identity first, then the strip
    expect(title.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('up to 3 stats: a grid of equal columns, label over value, no icon boxes', () => {
    render(<DialogHeaderContent<V> item={item} mode='view' config={config(3)} />)
    const strip = document.querySelector<HTMLElement>('[data-slot="dialog-header-stats"]')!
    expect(strip).toHaveClass('grid', 'grid-cols-3')
    expect(strip.querySelectorAll('[data-testid="icon-route"]')).toHaveLength(0)
    expect(strip).toHaveTextContent('Trips')
  })

  it('more than 3 stats: scrolls horizontally with snap, never clipped', () => {
    render(<DialogHeaderContent<V> item={item} mode='view' config={config(5)} />)
    const strip = document.querySelector<HTMLElement>('[data-slot="dialog-header-stats"]')!
    expect(strip).toHaveClass('flex', 'overflow-x-auto', 'snap-x')
    expect(strip.children).toHaveLength(5)
    expect(strip.children[0]).toHaveClass('snap-start', 'shrink-0')
  })

  it('desktop is unchanged: inline stat cards with their icon boxes', () => {
    mockIsMobile = false
    render(<DialogHeaderContent<V> item={item} mode='view' config={config(3)} />)
    expect(document.querySelector('[data-slot="dialog-header-stats"]')).toBeNull()
    expect(screen.getAllByTestId('icon-route')).toHaveLength(3)
    expect(screen.getByRole('heading', { name: 'ABC-1234' })).toHaveClass('truncate')
  })
})
