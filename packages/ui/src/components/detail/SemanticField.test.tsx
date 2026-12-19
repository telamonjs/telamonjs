import { describe, it, expect } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { render, screen } from '@testing-library/react'
import { SemanticField } from './SemanticField'
import { PermissionsProvider } from '../../providers/PermissionsProvider'

expect.extend(axeMatchers)

describe('SemanticField', () => {
  describe('Rendering', () => {
    it('renders the label and a text or number value', () => {
      render(<SemanticField label='Plate' value={42} />)
      expect(screen.getByText('Plate')).toBeInTheDocument()
      expect(screen.getByText('42')).toBeInTheDocument()
    })

    it('renders a node value as is', () => {
      render(<SemanticField label='Status' value={<span data-testid='badge'>Active</span>} />)
      expect(screen.getByTestId('badge')).toHaveTextContent('Active')
    })

    it('shows "-" for an empty value, without a link', () => {
      render(<SemanticField label='Contract' value='' href='/admin/contracts/1' />)
      expect(screen.getByText('-')).toBeInTheDocument()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })
  })

  describe('Link', () => {
    it('href makes the value a record link', () => {
      render(<SemanticField label='Contract' value='CT-7' href='/admin/contracts/7' />)
      expect(screen.getByRole('link', { name: 'CT-7' })).toHaveAttribute('href', '/admin/contracts/7')
    })

    it('a denied permission keeps the value as plain text', () => {
      render(
        <PermissionsProvider can={() => false}>
          <SemanticField label='Contract' value='CT-7' href='/admin/contracts/7' permission='contracts.read' />
        </PermissionsProvider>
      )
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      expect(screen.getByText('CT-7')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations with a link', async () => {
      const { container } = render(<SemanticField label='Contract' value='CT-7' href='/admin/contracts/7' />)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
