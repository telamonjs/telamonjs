import { describe, it, expect } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { cardColors } from './colors'
import { StatCard } from './stat-card'
import { PermissionsProvider } from '../../providers/PermissionsProvider'

expect.extend(axeMatchers)

const baseProps = {
  label: 'Produtos',
  icon: 'activity',
  color: 'blue',
} as const

describe('StatCard — animate', () => {
  it('sem animate renderiza o valor exato formatado', () => {
    render(<StatCard {...baseProps} value={1234} />)
    expect(screen.getByText('1.234')).toBeInTheDocument()
  })

  it('com animate=true monta já no valor alvo (sem flicker inicial)', () => {
    render(<StatCard {...baseProps} value={42} animate />)
    expect(screen.getByText('42')).toBeInTheDocument()
  })

  it('com animate=true anima até o novo valor quando value muda', async () => {
    const { rerender } = render(
      <StatCard {...baseProps} value={0} animate animationDuration={50} />
    )
    rerender(
      <StatCard {...baseProps} value={200} animate animationDuration={50} />
    )
    await waitFor(() => {
      expect(screen.getByText('200')).toBeInTheDocument()
    })
  })

  it('valor string nunca anima — renderiza como veio', () => {
    render(<StatCard {...baseProps} value='R$ 1,2k' animate />)
    expect(screen.getByText('R$ 1,2k')).toBeInTheDocument()
  })

  it('valor animado passa pelo formatNumber (pt-BR)', async () => {
    const { rerender } = render(
      <StatCard {...baseProps} value={0} animate animationDuration={50} />
    )
    rerender(
      <StatCard {...baseProps} value={9500} animate animationDuration={50} />
    )
    await waitFor(() => {
      expect(screen.getByText('9.500')).toBeInTheDocument()
    })
  })
})

// PRD 068 item 7: subtitle muted at /70 measured 2.72:1; label truncation opt-out
describe('StatCard — contrast and wrapLabel', () => {
  for (const variant of ['tinted', 'outlined', 'accent'] as const) {
    it(`${variant}: subtitle uses full muted-foreground (no /70)`, () => {
      render(<StatCard {...baseProps} value={1} variant={variant} subtitle='no mês' />)
      expect(screen.getByText('no mês').className).not.toMatch(/muted-foreground\/70/)
      expect(screen.getByText('no mês')).toHaveClass('text-muted-foreground')
    })
  }

  for (const variant of ['outlined', 'accent'] as const) {
    it(`${variant}: label truncates by default`, () => {
      render(<StatCard {...baseProps} value={1} variant={variant} />)
      expect(screen.getByText('Produtos')).toHaveClass('truncate')
    })

    it(`${variant}: wrapLabel lets the label wrap`, () => {
      render(<StatCard {...baseProps} value={1} variant={variant} wrapLabel />)
      expect(screen.getByText('Produtos')).not.toHaveClass('truncate')
      expect(screen.getByText('Produtos')).toHaveClass('break-words')
    })
  }
})

describe('StatCard — full text on truncated elements', () => {
  for (const variant of ['outlined', 'accent'] as const) {
    it(`${variant}: a truncated label carries its full text as title`, () => {
      render(<StatCard {...baseProps} value={1} variant={variant} />)
      expect(screen.getByText('Produtos')).toHaveAttribute('title', 'Produtos')
    })

    it(`${variant}: a wrapping label has no title`, () => {
      render(<StatCard {...baseProps} value={1} variant={variant} wrapLabel />)
      expect(screen.getByText('Produtos')).not.toHaveAttribute('title')
    })
  }

  for (const variant of ['tinted', 'outlined', 'accent'] as const) {
    it(`${variant}: the truncated subtitle carries its full text as title`, () => {
      render(<StatCard {...baseProps} value={1} variant={variant} subtitle='Last 30 days' />)
      expect(screen.getByText('Last 30 days')).toHaveAttribute('title', 'Last 30 days')
    })
  }

  it('tinted: the truncated value carries the formatted value as title', () => {
    render(<StatCard {...baseProps} value='R$ 1.234.567,89' variant='tinted' />)
    expect(screen.getByText('R$ 1.234.567,89')).toHaveAttribute('title', 'R$ 1.234.567,89')
  })
})

describe('StatCard — href and permission', () => {
  it('renders a real link with href', () => {
    render(<StatCard {...baseProps} value={3} href='/orders?status=open' />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/orders?status=open')
  })

  it('href wins over onClick', () => {
    render(<StatCard {...baseProps} value={3} href='/orders' onClick={() => {}} />)
    expect(screen.getByRole('link')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('keeps the link when the PermissionsProvider grants the permission', () => {
    render(
      <PermissionsProvider can={(p) => p === 'orders.read'}>
        <StatCard {...baseProps} value={3} href='/orders' permission='orders.read' />
      </PermissionsProvider>
    )
    expect(screen.getByRole('link')).toBeInTheDocument()
  })

  it('renders a plain card when the permission is denied', () => {
    render(
      <PermissionsProvider can={() => false}>
        <StatCard {...baseProps} value={3} href='/orders' permission='orders.read' />
      </PermissionsProvider>
    )
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('denied permission falls back to onClick', () => {
    render(
      <PermissionsProvider can={() => false}>
        <StatCard {...baseProps} value={3} href='/orders' permission='orders.read' onClick={() => {}} />
      </PermissionsProvider>
    )
    expect(screen.getByRole('button')).toBeInTheDocument()
  })

  it('a linked card has no axe violations', async () => {
    const { container } = render(<StatCard {...baseProps} value={3} href='/orders' />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('StatCard — fills a stretched grid cell', () => {
  // a grid row stretches the button or link: the card fills it and centers its
  // content, so cards with and without a subtitle line up in one row
  it.each(['tinted', 'outlined', 'accent'] as const)('%s with onClick', variant => {
    render(<StatCard {...baseProps} variant={variant} value={1} onClick={() => undefined} />)
    const button = screen.getByRole('button')
    expect(button).toHaveClass('grid')
    expect(button.firstElementChild).toHaveClass('flex', 'flex-col', 'justify-center')
  })

  it('with href', () => {
    render(<StatCard {...baseProps} value={1} href='/orders' />)
    const link = screen.getByRole('link')
    expect(link).toHaveClass('grid')
    expect(link.firstElementChild).toHaveClass('flex', 'flex-col', 'justify-center')
  })

  it('a plain card is not stretched', () => {
    const { container } = render(<StatCard {...baseProps} value={1} />)
    expect(container.firstElementChild).not.toHaveClass('justify-center')
  })
})

describe('StatCard — tone', () => {
  it.each([
    ['neutral', 'gray'],
    ['info', 'blue'],
    ['success', 'green'],
    ['warning', 'yellow'],
    ['danger', 'red'],
  ] as const)('tone %s is the card palette %s, and wins over color', (tone, color) => {
    const { container } = render(<StatCard {...baseProps} color='purple' variant='accent' value={1} tone={tone} />)
    expect(container.firstElementChild).toHaveClass(cardColors.accent[color].accentBorder)
    expect(container.firstElementChild).not.toHaveClass(cardColors.accent.purple.accentBorder)
  })

  it('needs no color', () => {
    const { container } = render(<StatCard label='Overdue' icon='activity' variant='tinted' value={1} tone='danger' />)
    expect(container.firstElementChild).toHaveClass('bg-red-50')
  })
})
