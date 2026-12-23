/** `helpTarget` against the REAL dropdown: `asChild` merges it onto the button. */
import { expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ExportMenu } from './ExportMenu'

vi.mock('../ui/dropdown-menu', async () => {
  return await vi.importActual<typeof import('../ui/dropdown-menu')>('../ui/dropdown-menu.tsx')
})

it('helpTarget marks the button, the default or a custom trigger', () => {
  const { rerender } = render(<ExportMenu data={[]} columns={[]} helpTarget='orders-export' />)
  expect(screen.getByTestId('export-menu-trigger')).toHaveAttribute('data-help-target', 'orders-export')
  rerender(<ExportMenu data={[]} columns={[]} helpTarget='orders-export' trigger={<button>⋯</button>} />)
  expect(screen.getByRole('button', { name: '⋯' })).toHaveAttribute('data-help-target', 'orders-export')
})
