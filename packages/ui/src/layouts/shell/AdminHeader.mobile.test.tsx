/**
 * Page header on a phone (< 768px): one tight line. No description, no
 * fullscreen toggle (the page already fills the screen); the title truncates.
 */
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminHeader } from './AdminHeader'

let mockIsMobile = true
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))
vi.mock('./ShellPageContext', () => ({
  useShellPage: () => ({ isFullscreen: false, toggleFullscreen: vi.fn() }),
}))

const header = () => (
  <AdminHeader
    title='Vehicles'
    description='Every vehicle of the fleet'
    actions={<button>Help</button>}
  />
)

beforeEach(() => {
  mockIsMobile = true
})

describe('AdminHeader on mobile', () => {
  it('hides the description and the fullscreen toggle, keeps title and actions', () => {
    render(header())
    expect(
      screen.queryByText('Every vehicle of the fleet')
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /maximizar|fullscreen/i })
    ).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('truncate')
    expect(screen.getByRole('button', { name: 'Help' })).toBeInTheDocument()
  })

  it('uses tighter padding', () => {
    const { container } = render(header())
    expect(container.firstElementChild).toHaveClass('px-3', 'py-2')
  })

  it('compact: the badges wrap under the title, there is no room for one line', () => {
    render(<AdminHeader title='Order 12' density='compact' badges={<span>In review</span>} />)
    expect(screen.getByText('In review').parentElement).toHaveClass('flex-wrap')
  })

  it('desktop is unchanged', () => {
    mockIsMobile = false
    const { container } = render(header())
    expect(screen.getByText('Every vehicle of the fleet')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /maximizar|fullscreen/i })
    ).toBeInTheDocument()
    expect(container.firstElementChild).toHaveClass('px-4', 'py-3')
  })
})
