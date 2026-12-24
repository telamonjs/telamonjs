import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DialogHeaderContent } from './DialogHeaderContent'
import type { DialogHeaderConfig } from '../../types/dialog-header'

// The real Badge: the global mock drops className, which carries the tone
vi.unmock('../../ui/badge')
const mobile = vi.hoisted(() => ({ value: false }))
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => mobile.value }))

interface Order {
  ref: string
  status: string
}
const base: DialogHeaderConfig<Order> = { icon: 'Grid', iconColor: 'blue', title: o => o.ref }
const view = (config: DialogHeaderConfig<Order>, status: string) =>
  render(<DialogHeaderContent<Order> item={{ ref: 'A-1', status }} mode='view' config={config} />)

describe('DialogHeaderContent badge tones', () => {
  it('tones: renders the badge in the value tone, as a StatusBadge in the list', () => {
    view({ ...base, badge: { field: 'status', tones: { accepted: 'success' } } }, 'accepted')
    expect(screen.getByText('accepted')).toHaveClass('bg-green-100')
  })

  it('a value without a tone is neutral, not the primary variant', () => {
    view({ ...base, badge: { field: 'status', tones: { accepted: 'success' } } }, 'draft')
    const badge = screen.getByText('draft')
    expect(badge).toHaveClass('bg-muted')
    expect(badge).not.toHaveClass('bg-primary')
  })

  it('getTone wins over tones', () => {
    view(
      { ...base, badge: { field: 'status', tones: { void: 'neutral' }, getTone: () => 'danger', getLabel: () => 'Void' } },
      'void'
    )
    expect(screen.getByText('Void')).toHaveClass('bg-red-100')
  })

  it('variants keep working as before', () => {
    view({ ...base, badge: { field: 'status', variants: { void: 'destructive' } } }, 'void')
    expect(screen.getByText('void')).toHaveClass('bg-destructive')
  })
})

describe('DialogHeaderContent badges', () => {
  const badges: DialogHeaderConfig<Order>['badges'] = [
    { field: 'ref', className: 'font-mono' },
    { field: 'status', tones: { paid: 'success' } },
    { field: 'missing' },
    { field: 'ref', getLabel: () => 'Third' },
    { field: 'ref', getLabel: () => 'Fourth' },
  ]

  it.each([false, true])('a line under the subtitle, the empty ones left out, three at most (phone: %s)', phone => {
    mobile.value = phone
    view({ ...base, subtitle: 'Sub', badges }, 'paid')
    const line = document.querySelector('[data-slot=dialog-header-badges]')!
    expect(screen.getByText('Sub').nextElementSibling).toBe(line)
    expect([...line.children].map(badge => badge.textContent)).toEqual(['A-1', 'paid', 'Third'])
    expect(line.children[0]).toHaveClass('font-mono')
    expect(line.children[1]).toHaveClass('bg-green-100')
    mobile.value = false
  })

  it('no line without a badge to show', () => {
    view({ ...base, badges: [{ field: 'missing' }] }, 'paid')
    expect(document.querySelector('[data-slot=dialog-header-badges]')).toBeNull()
  })
})
