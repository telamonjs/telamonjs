import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { AlertTriangle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from './alert'

expect.extend(axeMatchers)

// setup's ui-mocks replace ui/alert globally; this file tests the real one.
vi.unmock('./alert')

const warning = () => (
  <Alert variant='warning'>
    <AlertTriangle />
    <AlertTitle>Record changed</AlertTitle>
    <AlertDescription>Someone saved this record after you opened it.</AlertDescription>
  </Alert>
)

describe('Alert', () => {
  describe('Rendering', () => {
    it('warning: amber in light and dark, its icon amber too', () => {
      render(warning())
      const alert = screen.getByRole('status')
      expect(alert).toHaveClass('border-amber-300', 'bg-amber-50', 'text-amber-900')
      expect(alert).toHaveClass('dark:border-amber-500/30', 'dark:bg-amber-500/10', 'dark:text-amber-200')
      expect(alert).toHaveClass('[&>svg]:text-amber-600', 'dark:[&>svg]:text-amber-400')
    })

    it('default and destructive keep their look', () => {
      render(<Alert variant='destructive'>Failed</Alert>)
      expect(screen.getByRole('alert')).toHaveClass('text-destructive')
    })
  })

  describe('Accessibility', () => {
    it('warning is a polite status; default and destructive interrupt as an alert', () => {
      render(
        <>
          {warning()}
          <Alert>Saved</Alert>
          <Alert variant='destructive'>Failed</Alert>
        </>
      )
      expect(screen.getByRole('status')).toHaveTextContent('Record changed')
      expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual(['Saved', 'Failed'])
    })

    it('a role passed in wins', () => {
      render(<Alert variant='warning' role='alert'>Now</Alert>)
      expect(screen.getByRole('alert')).toHaveTextContent('Now')
    })

    it('has no axe violations', async () => {
      const { container } = render(warning())
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
