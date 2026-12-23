/**
 * ReadinessChecklist against the REAL Button and Badge primitives.
 */
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { ReadinessChecklist, type ReadinessGroup, type ReadinessItem } from './ReadinessChecklist'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/badge')

const wrapper = withAppMessages({})

const item = (id: string, status: ReadinessItem['status'], extra: Partial<ReadinessItem> = {}): ReadinessItem => ({
  id,
  title: `Check ${id}`,
  status,
  checkSentence: `Sentence ${id}`,
  ...extra,
})

const groups: ReadinessGroup[] = [
  {
    id: 'setup',
    title: 'Branch setup',
    items: [
      item('a', 'passing'),
      item('b', 'notUsed'),
      item('c', 'failing'),
      item('d', 'unknown'),
      item('e', 'notApplicable'),
      item('f', 'failing', { blocking: true }),
      item('g', 'failing', { blocking: true }),
      item('h', 'passing', { optional: true }),
    ],
  },
]

const order = () => screen.getAllByTestId(/^readiness-item-/).map(el => el.dataset.testid?.replace('readiness-item-', ''))

describe('ReadinessChecklist', () => {
  describe('Rendering', () => {
    it('shows the percentage and "N of M" over the counted checks', () => {
      // counted: a, c, d, f, g (b notUsed, e notApplicable, h optional) → 1 of 5
      render(<ReadinessChecklist groups={groups} />, { wrapper })
      expect(screen.getByTestId('readiness-percent')).toHaveTextContent('20%')
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('1 of 5 checks passing')
      expect(screen.getByRole('progressbar', { name: 'Readiness' })).toBeInTheDocument()
    })

    it('renders each group under its heading', () => {
      render(<ReadinessChecklist groups={groups} />, { wrapper })
      expect(screen.getByRole('region', { name: 'Branch setup' })).toBeInTheDocument()
    })

    it('links the title when href is given', () => {
      render(<ReadinessChecklist groups={[{ id: 'g', title: 'G', items: [item('a', 'failing', { href: '/fix/a' })] }]} />, {
        wrapper,
      })
      expect(screen.getByRole('link', { name: 'Check a' })).toHaveAttribute('href', '/fix/a')
    })

    it('shows status, markers, minutes and the relative check time', () => {
      const checkedAt = new Date(Date.now() - 5 * 60_000)
      render(
        <ReadinessChecklist
          groups={[
            {
              id: 'g',
              title: 'G',
              items: [item('a', 'failing', { blocking: true, estimatedMinutes: 10, checkedAt }), item('b', 'passing', { optional: true })],
            },
          ]}
        />,
        { wrapper }
      )
      const a = screen.getByTestId('readiness-item-a')
      expect(within(a).getByText('Failing')).toBeInTheDocument()
      expect(within(a).getByText('Blocking')).toBeInTheDocument()
      expect(a).toHaveTextContent('Sentence a · checked 5 minutes ago · ~10 min')
      expect(within(a).getByText(/checked/).tagName).toBe('TIME')
      expect(within(screen.getByTestId('readiness-item-b')).getByText('Optional')).toBeInTheDocument()
    })

    it('countOptional counts optional items on both sides and keeps the marker', () => {
      // counted: a, c, d, f, g, h (b notUsed, e notApplicable) → 2 of 6
      render(<ReadinessChecklist groups={groups} countOptional />, { wrapper })
      expect(screen.getByTestId('readiness-percent')).toHaveTextContent('33%')
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('2 of 6 checks passing')
      expect(within(screen.getByTestId('readiness-item-h')).getByText('Optional')).toBeInTheDocument()
    })

    it('countOptional counts a failing optional item in the denominator only', () => {
      const optionalFailing = [{ id: 'g', title: 'G', items: [item('a', 'passing'), item('b', 'failing', { optional: true })] }]
      const { rerender } = render(<ReadinessChecklist groups={optionalFailing} />, { wrapper })
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('1 of 1 checks passing')
      rerender(<ReadinessChecklist groups={optionalFailing} countOptional />)
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('1 of 2 checks passing')
      expect(screen.getByTestId('readiness-percent')).toHaveTextContent('50%')
    })

    it('localizes in pt-BR (default test locale)', () => {
      render(<ReadinessChecklist groups={groups} />)
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('1 de 5 verificações aprovadas')
    })
  })

  describe('Interactions', () => {
    it('calls onNotUsed from failing and unknown items only', () => {
      const onNotUsed = vi.fn()
      render(<ReadinessChecklist groups={groups} onNotUsed={onNotUsed} />, { wrapper })
      expect(screen.getAllByRole('button', { name: /^Not used:/ })).toHaveLength(4) // c, d, f, g
      fireEvent.click(screen.getByRole('button', { name: 'Not used: Check d' }))
      expect(onNotUsed).toHaveBeenCalledWith('d')
    })

    it('canMarkNotUsed: true offers "Not used" on a passing item too', () => {
      const onNotUsed = vi.fn()
      render(
        <ReadinessChecklist
          groups={[{ id: 'g', title: 'G', items: [item('a', 'passing', { canMarkNotUsed: true }), item('b', 'passing')] }]}
          onNotUsed={onNotUsed}
        />,
        { wrapper }
      )
      fireEvent.click(screen.getByRole('button', { name: 'Not used: Check a' }))
      expect(onNotUsed).toHaveBeenCalledWith('a')
      expect(screen.queryByRole('button', { name: 'Not used: Check b' })).not.toBeInTheDocument()
    })

    it('canMarkNotUsed: false hides "Not used" on a failing item', () => {
      render(
        <ReadinessChecklist
          groups={[{ id: 'g', title: 'G', items: [item('a', 'failing', { canMarkNotUsed: false }), item('b', 'unknown', { canMarkNotUsed: false })] }]}
          onNotUsed={() => {}}
        />,
        { wrapper }
      )
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('calls onCountAgain from notUsed items only', () => {
      const onCountAgain = vi.fn()
      render(<ReadinessChecklist groups={groups} onCountAgain={onCountAgain} />, { wrapper })
      fireEvent.click(screen.getByRole('button', { name: 'Count again: Check b' }))
      expect(onCountAgain).toHaveBeenCalledWith('b')
      expect(screen.getAllByRole('button', { name: /^Count again:/ })).toHaveLength(1)
    })

    it('shows no action buttons without callbacks', () => {
      render(<ReadinessChecklist groups={groups} />, { wrapper })
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('orders failing+blocking, failing, unknown, passing, notUsed, notApplicable, stable within a class', () => {
      render(<ReadinessChecklist groups={groups} />, { wrapper })
      expect(order()).toEqual(['f', 'g', 'c', 'd', 'a', 'h', 'b', 'e'])
    })

    it('keeps the groups in the order given, a blocking one included', () => {
      render(
        <ReadinessChecklist
          groups={[
            { id: 'one', title: 'One', items: [item('a', 'passing')] },
            { id: 'two', title: 'Two', items: [item('b', 'failing', { blocking: true })] },
          ]}
        />,
        { wrapper }
      )
      expect(screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(['One', 'Two'])
    })

    it('recounts when a status changes', () => {
      const { rerender } = render(<ReadinessChecklist groups={groups} />, { wrapper })
      const next = [{ ...groups[0]!, items: groups[0]!.items.map(i => (i.id === 'c' ? { ...i, status: 'notUsed' as const } : i)) }]
      rerender(<ReadinessChecklist groups={next} />)
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('1 of 4 checks passing')
      expect(screen.getByTestId('readiness-percent')).toHaveTextContent('25%')
    })
  })

  describe('Edge Cases', () => {
    it('handles nothing to count (M = 0)', () => {
      render(<ReadinessChecklist groups={[{ id: 'g', title: 'G', items: [item('a', 'notUsed'), item('b', 'passing', { optional: true })] }]} />, {
        wrapper,
      })
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('No checks to count')
      expect(screen.getByTestId('readiness-percent')).toHaveTextContent('—')
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    })

    it('handles no groups', () => {
      render(<ReadinessChecklist groups={[]} />, { wrapper })
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('No checks to count')
    })

    it('canMarkNotUsed: true never shows on notUsed or notApplicable items, nor without onNotUsed', () => {
      const flagged = [
        {
          id: 'g',
          title: 'G',
          items: [item('a', 'notUsed', { canMarkNotUsed: true }), item('b', 'notApplicable', { canMarkNotUsed: true })],
        },
      ]
      const { rerender } = render(<ReadinessChecklist groups={flagged} onNotUsed={() => {}} />, { wrapper })
      expect(screen.queryByRole('button', { name: /^Not used:/ })).not.toBeInTheDocument()
      rerender(<ReadinessChecklist groups={[{ id: 'g', title: 'G', items: [item('c', 'passing', { canMarkNotUsed: true })] }]} />)
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('countOptional with only optional items still has something to count', () => {
      render(<ReadinessChecklist groups={[{ id: 'g', title: 'G', items: [item('a', 'passing', { optional: true })] }]} countOptional />, {
        wrapper,
      })
      expect(screen.getByTestId('readiness-count')).toHaveTextContent('1 of 1 checks passing')
      expect(screen.getByTestId('readiness-percent')).toHaveTextContent('100%')
    })

    it('ignores an invalid checkedAt', () => {
      render(<ReadinessChecklist groups={[{ id: 'g', title: 'G', items: [item('a', 'passing', { checkedAt: 'not a date' })] }]} />, { wrapper })
      expect(screen.getByTestId('readiness-item-a')).not.toHaveTextContent('checked')
    })

    it('shows 100% when every counted check passes', () => {
      render(<ReadinessChecklist groups={[{ id: 'g', title: 'G', items: [item('a', 'passing'), item('b', 'notApplicable')] }]} />, { wrapper })
      expect(screen.getByTestId('readiness-percent')).toHaveTextContent('100%')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = render(
        <ReadinessChecklist
          groups={[...groups, { id: 'ops', title: 'Operations', items: [item('x', 'failing', { href: '/x', checkedAt: new Date() })] }]}
          onNotUsed={() => {}}
          onCountAgain={() => {}}
        />,
        { wrapper }
      )
      expect(await axe(container)).toHaveNoViolations()
    })

    it('has no axe violations with countOptional and per-item "Not used"', async () => {
      const { container } = render(
        <ReadinessChecklist
          groups={[{ id: 'g', title: 'G', items: [item('a', 'passing', { canMarkNotUsed: true, optional: true }), item('b', 'failing')] }]}
          onNotUsed={() => {}}
          countOptional
        />,
        { wrapper }
      )
      expect(await axe(container)).toHaveNoViolations()
    })

    it('names the checklist region', () => {
      render(<ReadinessChecklist groups={groups} label='Go-live of the new branch' />, { wrapper })
      expect(screen.getByRole('region', { name: 'Go-live of the new branch' })).toBeInTheDocument()
    })
  })
})
