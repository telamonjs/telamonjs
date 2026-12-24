'use client'

import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '../../test/ui-mocks'
import { AdminHeader } from './AdminHeader'
import { Home } from 'lucide-react'
import { msg } from '../../i18n/msg'
import { withAppMessages } from '../../test/intl'

// ShellPageContext returns null by default (no shell wrapping)
vi.mock('./ShellPageContext', () => ({
  useShellPage: () => null,
}))

describe('AdminHeader', () => {
  describe('Rendering', () => {
    it('renders title', () => {
      render(<AdminHeader title='Meu Estoque' />)
      expect(screen.getByText('Meu Estoque')).toBeInTheDocument()
    })

    it('renders description when provided', () => {
      render(<AdminHeader title='Estoque' description='Monitoramento' />)
      expect(screen.getByText('Monitoramento')).toBeInTheDocument()
    })

    it('does not render icon container when no icon provided', () => {
      render(<AdminHeader title='Estoque' />)
      expect(screen.queryByTestId(/^icon-/)).toBeNull()
    })
  })

  describe('Badges and description', () => {
    it('renders badges after the title, in the heading row', () => {
      render(<AdminHeader title='Order 12' badges={<span>Paid</span>} />)
      const row = screen.getByRole('heading', { level: 1 }).parentElement
      expect(row).toContainElement(screen.getByText('Paid'))
      expect(row).toHaveClass('flex-wrap')
    })

    it('renders a ReactNode description as is', () => {
      render(<AdminHeader title='Order 12' description={<em>since 2020</em>} />)
      expect(screen.getByText('since 2020').tagName).toBe('EM')
    })
  })

  describe('Eyebrow and density', () => {
    it('renders the eyebrow above the title, resolving a msg()', () => {
      render(<AdminHeader title='Orders' eyebrow={msg('area')} />, { wrapper: withAppMessages({ area: 'Sales · Work' }) })
      const eyebrow = screen.getByText('Sales · Work')
      const heading = screen.getByRole('heading', { level: 1, name: 'Orders' })
      expect(eyebrow.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it("density 'compact' is one slim row: the description on the title's line", () => {
      const { container } = render(<AdminHeader title='Orders' description='All orders' density='compact' />)
      const root = container.firstElementChild!
      expect(root).toHaveAttribute('data-density', 'compact')
      expect(root.className).toContain('min-h-12')
      expect(screen.getByRole('heading', { level: 1 })).toHaveClass('text-base')
      expect(screen.getByRole('heading', { level: 1 }).parentElement).toContainElement(screen.getByText('All orders'))
    })

    it("density 'compact' never breaks or shrinks a badge: the texts beside it truncate", () => {
      render(<AdminHeader title='Orders' description='All orders' density='compact' badges={<span>In review</span>} />)
      const slot = screen.getByText('In review').parentElement!
      expect(slot).toHaveClass('shrink-0', 'whitespace-nowrap')
      expect(slot.parentElement).toHaveClass('flex-nowrap')
      expect(screen.getByRole('heading', { level: 1 })).toHaveClass('min-w-0', 'truncate')
      expect(screen.getByText('All orders')).toHaveClass('truncate')
    })

    it("className='border-b-0' drops the bottom border", () => {
      const { container } = render(<AdminHeader title='Orders' density='compact' className='border-b-0' />)
      expect(container.firstElementChild!.className).not.toMatch(/(^| )border-b( |$)/)
    })
  })

  describe('Icon — string (preferred in link-mode)', () => {
    it('resolves string icon via getIcon and renders it', () => {
      render(<AdminHeader title='Estoque' icon='Home' />)
      expect(screen.getByTestId('icon-home')).toBeInTheDocument()
    })

    it('resolves unknown string to Circle fallback', () => {
      render(<AdminHeader title='Estoque' icon='NonExistentXYZ' />)
      expect(screen.getByTestId('icon-circle')).toBeInTheDocument()
    })
  })

  describe('Icon — component (backward compat)', () => {
    it('renders a direct icon component', () => {
      render(<AdminHeader title='Estoque' icon={Home} />)
      expect(screen.getByTestId('icon-home')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('renders h1 with the title', () => {
      render(<AdminHeader title='Central de Alertas' />)
      const heading = screen.getByRole('heading', { level: 1 })
      expect(heading).toHaveTextContent('Central de Alertas')
    })
  })

  describe('i18n', () => {
    it('resolves MessageRef title/description', () => {
      render(<AdminHeader title={msg('assets.title')} description={msg('assets.desc')} />, {
        wrapper: withAppMessages({ assets: { title: 'My Assets', desc: 'Monitoring' } }),
      })
      expect(screen.getByText('My Assets')).toBeInTheDocument()
      expect(screen.getByText('Monitoring')).toBeInTheDocument()
    })
  })
})
