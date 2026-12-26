import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EmptyState } from './empty-state'
import { msg } from '../../i18n/msg'
import { withAppMessages } from '../../test/intl'

describe('EmptyState headingLevel', () => {
  it('defaults to h2', () => {
    render(<EmptyState title='Nothing' />)
    expect(screen.getByRole('heading', { level: 2, name: 'Nothing' })).toBeInTheDocument()
  })

  it('renders the requested level', () => {
    render(<EmptyState title='Nothing' headingLevel={4} />)
    expect(screen.getByRole('heading', { level: 4, name: 'Nothing' })).toBeInTheDocument()
  })
})

describe('EmptyState i18n', () => {
  it('resolves msg() in title, description and action label', () => {
    const app = { orders: { empty: 'No orders', hint: 'Orders show up here', add: 'New order' } }
    render(
      <EmptyState
        title={msg('orders.empty')}
        description={msg('orders.hint')}
        action={{ label: msg('orders.add'), onClick: vi.fn() }}
      />,
      { wrapper: withAppMessages(app) }
    )
    expect(screen.getByRole('heading', { name: 'No orders' })).toBeInTheDocument()
    expect(screen.getByText('Orders show up here')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New order' })).toBeInTheDocument()
  })
})

const button = () => screen.getByRole('button', { name: 'Import orders' })
const action = { label: 'Import orders', onClick: () => {} }

describe('EmptyState actionIcon', () => {
  it('is a "+" by default', () => {
    render(<EmptyState action={action} />)
    expect(button().querySelector('[data-icon=Plus]')).not.toBeNull()
  })

  it('takes another icon, or none with null', () => {
    const { rerender } = render(<EmptyState action={action} actionIcon={<i data-testid='own' />} />)
    expect(button()).toContainElement(screen.getByTestId('own'))
    expect(button().querySelector('[data-icon=Plus]')).toBeNull()
    rerender(<EmptyState action={action} actionIcon={null} />)
    expect(button().querySelector('svg, i')).toBeNull()
  })
})
