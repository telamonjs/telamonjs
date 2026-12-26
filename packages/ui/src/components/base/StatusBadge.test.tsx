import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { msg } from '../../i18n/msg'
import { StatusBadge } from './StatusBadge'
import { STATUS_TONE_DOT } from '../../utils/color-presets'

// Use the real Badge: the global mock (ui-mocks) drops className, which this
// suite asserts (custom className merging)
vi.unmock('../../ui/badge')

describe('StatusBadge', () => {
  it('renders new badge type', () => {
    render(<StatusBadge type='new' />)
    expect(screen.getByText('Novo')).toBeInTheDocument()
  })

  it('renders beta badge type', () => {
    render(<StatusBadge type='beta' />)
    expect(screen.getByText('Beta')).toBeInTheDocument()
  })

  it('renders custom badge with label', () => {
    render(<StatusBadge type='custom' label='Custom Label' />)
    expect(screen.getByText('Custom Label')).toBeInTheDocument()
  })

  it('renders status badge', () => {
    render(<StatusBadge type='status' label='Active' variant='success' />)
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('renders trend badge with positive value', () => {
    render(<StatusBadge type='trend' value={15.5} />)
    expect(screen.getByText('15.5%')).toBeInTheDocument()
  })

  it('renders trend badge with negative value', () => {
    render(<StatusBadge type='trend' value={-8.2} />)
    expect(screen.getByText('8.2%')).toBeInTheDocument()
  })

  it('renders trend badge with zero value', () => {
    render(<StatusBadge type='trend' value={0} />)
    expect(screen.getByText('0%')).toBeInTheDocument()
  })

  it('applies custom className', () => {
    const { container } = render(
      <StatusBadge type='custom' label='Test' className='custom-class' />
    )
    expect(container.querySelector('.custom-class')).toBeInTheDocument()
  })

  it('renders with size sm', () => {
    render(<StatusBadge type='custom' label='Small' size='sm' />)
    const badge = screen.getByText('Small')
    expect(badge).toBeInTheDocument()
  })

  it('renders with size md', () => {
    render(<StatusBadge type='custom' label='Medium' size='md' />)
    const badge = screen.getByText('Medium')
    expect(badge).toBeInTheDocument()
  })

  it('renders with size lg', () => {
    render(<StatusBadge type='custom' label='Large' size='lg' />)
    const badge = screen.getByText('Large')
    expect(badge).toBeInTheDocument()
  })

  it('renders with custom icon', () => {
    render(
      <StatusBadge
        type='custom'
        label='Icon'
        icon={<span data-testid='custom-icon'>🔥</span>}
      />
    )
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument()
  })

  it('resolves a msg() label against the active locale', () => {
    render(<StatusBadge type='status' label={msg('telamonjs.common.create')} />)
    expect(screen.getByText('Novo')).toBeInTheDocument()
  })

  describe('fullLabel', () => {
    it('is what a screen reader reads and the tooltip; the short label is only seen', () => {
      const { container } = render(<StatusBadge label='Pend.' fullLabel='Pending approval' tone='warning' icon={<i data-testid='icon' />} />)
      expect(screen.getByText('Pend.').closest('[aria-hidden="true"]')).toContainElement(screen.getByTestId('icon'))
      expect(screen.getByText('Pending approval')).toHaveClass('sr-only')
      expect(container.firstElementChild).toHaveAttribute('title', 'Pending approval')
      expect(container.firstElementChild).toHaveClass('bg-amber-100')
    })

    it('a trend too, and a msg()', () => {
      render(<StatusBadge type='trend' value={-4} fullLabel={msg('telamonjs.common.create')} />)
      expect(screen.getByText('4%').closest('[aria-hidden="true"]')).not.toBeNull()
      expect(screen.getByText('Novo')).toHaveClass('sr-only')
    })

    it('without it nothing is added', () => {
      const { container } = render(<StatusBadge label='Active' />)
      expect(container.firstElementChild).not.toHaveAttribute('title')
      expect(container.firstElementChild!.innerHTML).toBe('Active')
    })
  })

  describe('tone', () => {
    it('colors the badge by tone, the same hue as the tone dot', () => {
      render(<StatusBadge label='Accepted' tone='success' />)
      expect(screen.getByText('Accepted')).toHaveClass('bg-green-100')
      expect(STATUS_TONE_DOT.success).toBe('bg-green-500')
    })

    it('has a color per tone, neutral included, never the primary variant', () => {
      const tones = ['neutral', 'info', 'success', 'warning', 'danger', 'purple'] as const
      for (const tone of tones) {
        const { unmount } = render(<StatusBadge label={tone} tone={tone} />)
        expect(screen.getByText(tone)).not.toHaveClass('bg-primary')
        unmount()
      }
      expect(Object.keys(STATUS_TONE_DOT).sort()).toEqual([...tones].sort())
    })

    it('wins over variant', () => {
      render(<StatusBadge label='Void' tone='danger' variant='success' />)
      const badge = screen.getByText('Void')
      expect(badge).toHaveClass('bg-red-100')
      expect(badge).not.toHaveClass('bg-green-100')
    })
  })
})
