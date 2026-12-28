/**
 * A header stat says what its value is: label first, then the value, everywhere
 * (dialog cards, phone strip, grid, detail page badges).
 */
import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { StatBadges, StatsGrid, StatsRow, StatsStrip } from './StatsGrid'
import type { StatsGridProps } from '../../types/dialog-header'

expect.extend(axeMatchers)
vi.unmock('../../ui/badge')

interface Doc {
  type: string
}
const props = (label: string): StatsGridProps<Doc> => ({
  item: { type: 'Estimate' },
  stats: { items: [{ label, value: d => d.type, icon: 'FileText', color: 'blue', href: '/estimates' }] },
})

describe.each<[string, (p: StatsGridProps<Doc>) => ReactNode]>([
  ['StatsRow', StatsRow],
  ['StatsStrip', StatsStrip],
  ['StatsGrid', StatsGrid],
  ['StatBadges', StatBadges],
])('%s', (_, Stats) => {
  it('reads "Type: Estimate"', async () => {
    const { container } = render(<Stats {...props('Type')} />)
    expect(container.textContent?.replace(/\s+/g, ' ').trim()).toBe('Type: Estimate')
    expect(screen.getByRole('link')).toHaveAccessibleName('Type: Estimate')
    expect(await axe(container)).toHaveNoViolations()
  })

  it("label: '' leaves the value alone, no separator", () => {
    const { container } = render(<Stats {...props('')} />)
    expect(container.textContent?.trim()).toBe('Estimate')
    expect(container.querySelector('p:empty, span:empty')).toBeNull()
  })
})

it('a badge is one line: a long value is cut, whole in the title', () => {
  render(<StatBadges {...props('Type')} />)
  const line = screen.getByTitle('Type: Estimate')
  expect(line).toHaveClass('truncate')
  expect(line.parentElement).toHaveClass('max-w-full')
})
