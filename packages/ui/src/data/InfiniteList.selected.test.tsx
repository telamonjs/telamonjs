/**
 * InfiniteList `isRowSelected`, against the REAL table primitives (the shared
 * ui-mocks TableRow drops attributes).
 */
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { InfiniteList } from './InfiniteList'
import { withAppMessages } from '../test/intl'

expect.extend(axeMatchers)
vi.unmock('../ui/table')

// jsdom has no layout: one virtual item per row
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, i) => ({ index: i, start: i * 36, end: (i + 1) * 36, size: 36, key: i })),
    getTotalSize: () => count * 36,
    measureElement: () => {},
  }),
}))

type Item = { id: string; name: string }
const data: Item[] = [
  { id: '1', name: 'Alice' },
  { id: '2', name: 'Bob' },
]

function renderList() {
  return render(
    <InfiniteList<Item>
      columns={[{ accessorKey: 'name', header: 'Name' }]}
      data={data}
      total={2}
      isLoading={false}
      isFetchingNextPage={false}
      hasNextPage={false}
      fetchNextPage={vi.fn()}
      onRowClick={vi.fn()}
      isRowSelected={row => row.id === '2'}
    />,
    { wrapper: withAppMessages({}) }
  )
}

describe('InfiniteList isRowSelected', () => {
  it('marks only the selected row (aria-selected, data-state, background)', () => {
    renderList()
    const bob = screen.getByText('Bob').closest('tr')!
    expect(bob).toHaveAttribute('aria-selected', 'true')
    expect(bob).toHaveAttribute('data-state', 'selected')
    expect(bob.className).toContain('bg-primary/10')
    const alice = screen.getByText('Alice').closest('tr')!
    expect(alice).not.toHaveAttribute('aria-selected')
    expect(alice.className).not.toContain('bg-primary/10')
  })

  it('has no axe violations', async () => {
    const { container } = renderList()
    expect(await axe(container)).toHaveNoViolations()
  })
})
