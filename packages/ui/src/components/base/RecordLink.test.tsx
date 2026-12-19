import { describe, it, expect } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { render, screen } from '@testing-library/react'
import { RecordLink } from './RecordLink'
import { PermissionsProvider } from '../../providers/PermissionsProvider'

expect.extend(axeMatchers)

describe('RecordLink', () => {
  describe('Rendering', () => {
    it('renders a link with the text-link classes', () => {
      render(<RecordLink href='/admin/orders/42'>INV-42</RecordLink>)
      const link = screen.getByRole('link', { name: 'INV-42' })
      expect(link).toHaveAttribute('href', '/admin/orders/42')
      expect(link).toHaveClass('text-primary', 'hover:underline')
    })

    it('merges className', () => {
      render(<RecordLink href='/x' className='font-medium'>x</RecordLink>)
      expect(screen.getByRole('link')).toHaveClass('font-medium', 'text-primary')
    })
  })

  describe('Permissions', () => {
    it('keeps the link when the checker grants the permission', () => {
      render(
        <PermissionsProvider can={(p) => p === 'orders.read'}>
          <RecordLink href='/x' permission='orders.read'>Acme</RecordLink>
        </PermissionsProvider>
      )
      expect(screen.getByRole('link', { name: 'Acme' })).toBeInTheDocument()
    })

    it('renders plain text when the permission is denied', () => {
      render(
        <PermissionsProvider can={() => false}>
          <RecordLink href='/x' permission='orders.read' className='font-medium'>Acme</RecordLink>
        </PermissionsProvider>
      )
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      expect(screen.getByText('Acme')).toHaveClass('font-medium')
    })

    it('keeps the link without a provider', () => {
      render(<RecordLink href='/x' permission='orders.read'>Acme</RecordLink>)
      expect(screen.getByRole('link')).toBeInTheDocument()
    })
  })


  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = render(<RecordLink href='/x'>Acme</RecordLink>)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
