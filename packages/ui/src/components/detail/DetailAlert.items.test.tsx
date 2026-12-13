/**
 * DetailAlert `items` (a blocking-items banner) against the REAL Card primitive.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { DetailAlert, type DetailAlertItem } from './DetailAlert'

expect.extend(axeMatchers)

vi.unmock('../../ui/card')

const wrapper = withAppMessages({})

const items: DetailAlertItem[] = [
  { id: 'printer', title: 'Receipt printer not connected', href: '/devices' },
  { id: 'tax', title: 'Tax id missing', href: '/settings/tax' },
  { id: 'hours', title: 'Opening hours not set' },
  { id: 'staff', title: 'No staff assigned' },
  { id: 'stock', title: 'No initial stock' },
]

describe('DetailAlert items', () => {
  describe('Rendering', () => {
    it('lists the first 3 items and "and N more"', () => {
      render(<DetailAlert variant='danger' title='Blocking the go-live' items={items} />, { wrapper })
      expect(screen.getAllByRole('listitem')).toHaveLength(4)
      expect(screen.getByText('Opening hours not set')).toBeInTheDocument()
      expect(screen.queryByText('No staff assigned')).not.toBeInTheDocument()
      expect(screen.getByText('and 2 more')).toBeInTheDocument()
    })

    it('links items with href', () => {
      render(<DetailAlert variant='danger' title='Blocking' items={items} />, { wrapper })
      expect(screen.getByRole('link', { name: 'Tax id missing' })).toHaveAttribute('href', '/settings/tax')
      expect(screen.queryByRole('link', { name: 'Opening hours not set' })).not.toBeInTheDocument()
    })

    it('localizes "and N more" in pt-BR (default test locale)', () => {
      render(<DetailAlert variant='danger' title='Bloqueios' items={items} />)
      expect(screen.getByText('e mais 2')).toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('keeps the dismiss button working with items', () => {
      const onDismiss = vi.fn()
      render(<DetailAlert variant='danger' title='Blocking' items={items} dismissible onDismiss={onDismiss} />, { wrapper })
      screen.getByRole('button', { name: 'Close' }).click()
      expect(onDismiss).toHaveBeenCalledTimes(1)
    })
  })

  describe('State Management', () => {
    it('updates the list and the remainder when items change', () => {
      const { rerender } = render(<DetailAlert variant='danger' title='Blocking' items={items} />, { wrapper })
      rerender(<DetailAlert variant='danger' title='Blocking' items={items.slice(0, 2)} />)
      expect(screen.getAllByRole('listitem')).toHaveLength(2)
      expect(screen.queryByText(/more/)).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('honors max', () => {
      render(<DetailAlert variant='danger' title='Blocking' items={items} max={1} />, { wrapper })
      expect(screen.getByText('and 4 more')).toBeInTheDocument()
    })

    it('renders no list for an empty items array, still as a status', () => {
      render(<DetailAlert variant='danger' title='Blocking' items={[]} />, { wrapper })
      expect(screen.queryByRole('list')).not.toBeInTheDocument()
      expect(screen.getByRole('status')).toBeInTheDocument()
    })

    it('keeps the alert without items unchanged (no role)', () => {
      render(<DetailAlert variant='danger' title='Plain' message='No list' />, { wrapper })
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      expect(screen.queryByRole('list')).not.toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('is a status region', () => {
      render(<DetailAlert variant='danger' title='Blocking' items={items} />, { wrapper })
      expect(screen.getByRole('status')).toHaveTextContent('Blocking')
    })

    it('has no axe violations', async () => {
      const { container } = render(
        <DetailAlert variant='danger' title='Blocking the go-live' items={items} dismissible onDismiss={() => {}} />,
        { wrapper }
      )
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
