import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { DetailHeader } from './DetailHeader'
import { ShellPage } from '../../layouts/shell/ShellPage'
import { AdminTabs } from '../../layouts/shell/AdminTabs'
import { msg } from '../../i18n/msg'
import { withAppMessages } from '../../test/intl'
import type { DialogHeaderConfig } from '../../types/dialog-header'

expect.extend(axeMatchers)

// The real primitives: axe must see the production markup, and the tone lives in Badge's className
vi.unmock('../../ui/badge')
vi.unmock('../../ui/button')
vi.unmock('@radix-ui/react-slot')

interface Owner {
  id: number
  name: string
  email: string
  status: string
  pets: number
}
const owner: Owner = { id: 7, name: 'Ana Lima', email: 'ana@example.com', status: 'active', pets: 2 }

const config: DialogHeaderConfig<Owner> = {
  icon: 'User',
  iconColor: 'blue',
  title: o => o.name,
  subtitle: o => o.email,
  badge: { field: 'status', tones: { active: 'success' }, getLabel: o => (o.status === 'active' ? 'Active' : 'Inactive') },
  stats: {
    items: [
      { label: 'pets', value: o => o.pets, icon: 'PawPrint', color: 'blue', href: o => `/pets?owner=${o.id}` },
      { label: 'visits', value: '5', icon: 'Calendar', color: 'green' },
      { label: 'hidden', value: '9', icon: 'Eye', color: 'gray', hidden: true },
    ],
  },
}

const inShell = (ui: React.ReactElement) => render(<ShellPage>{ui}</ShellPage>)

describe('DetailHeader', () => {
  describe('Rendering', () => {
    it('shows the title as the page heading and the subtitle under it', () => {
      inShell(<DetailHeader config={config} item={owner} />)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ana Lima')
      expect(screen.getByText('ana@example.com')).toBeInTheDocument()
      expect(screen.getByTestId('icon-user')).toBeInTheDocument()
    })

    it('shows the status as a StatusBadge in its tone', () => {
      inShell(<DetailHeader config={config} item={owner} />)
      expect(screen.getByText('Active')).toHaveClass('bg-green-100')
    })

    it('shows each visible stat as one inline badge: value and label', () => {
      inShell(<DetailHeader config={config} item={owner} />)
      expect(screen.getByText('pets').closest('[data-slot="detail-stat"]')).toHaveTextContent('2 pets')
      expect(screen.getByText('visits').closest('[data-slot="detail-stat"]')).toHaveTextContent('5 visits')
      expect(screen.queryByText('hidden')).not.toBeInTheDocument()
    })

    it('a stat with href is a link', () => {
      inShell(<DetailHeader config={config} item={owner} />)
      expect(screen.getByRole('link')).toHaveAttribute('href', '/pets?owner=7')
      expect(screen.getByRole('link')).toHaveTextContent('2 pets')
    })

    it('resolves msg() title, label and stat values', () => {
      render(
        <DetailHeader<Owner>
          config={{
            ...config,
            title: () => msg('owners.one'),
            stats: { items: [{ label: msg('owners.pets'), value: o => msg('owners.count', { count: o.pets }), icon: 'PawPrint', color: 'blue' }] },
          }}
          item={owner}
        />,
        { wrapper: withAppMessages({ owners: { one: 'Owner', pets: 'pets', count: '{count} total' } }) }
      )
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Owner')
      expect(screen.getByText('pets').closest('[data-slot="detail-stat"]')).toHaveTextContent('2 total pets')
    })
  })

  describe('Interactions', () => {
    it('puts the actions in a fixed order: the config actions, the actions prop, maximize', () => {
      inShell(
        <DetailHeader
          config={{ ...config, actions: o => <button type='button'>Message {o?.name}</button> }}
          item={owner}
          actions={<button type='button'>Edit</button>}
        />
      )
      const names = screen.getAllByRole('button').map(b => b.getAttribute('aria-label') ?? b.textContent)
      expect(names).toEqual(['Message Ana Lima', 'Edit', 'Maximizar'])
    })

    it('maximize toggles the ShellPage fullscreen', async () => {
      const user = userEvent.setup()
      const { container } = inShell(<DetailHeader config={config} item={owner} />)
      await user.click(screen.getByRole('button', { name: 'Maximizar' }))
      expect(container.firstElementChild).toHaveClass('fixed')
      expect(screen.getByRole('button', { name: 'Sair do fullscreen' })).toBeInTheDocument()
    })

    it('maximizable={false} leaves the button out', () => {
      inShell(<DetailHeader config={config} item={owner} maximizable={false} />)
      expect(screen.queryByRole('button', { name: 'Maximizar' })).not.toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('without the record: loading title, no badges, the actions prop still there', () => {
      inShell(<DetailHeader config={config} item={null} actions={<button type='button'>Edit</button>} />)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Carregando...')
      expect(screen.queryByText('Active')).not.toBeInTheDocument()
      expect(screen.queryByText('pets')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('a ReactNode subtitle renders as is', () => {
      inShell(<DetailHeader config={{ ...config, subtitle: <em>since 2020</em> }} item={owner} />)
      expect(screen.getByText('since 2020').tagName).toBe('EM')
    })

    it('a long title truncates instead of pushing the actions off', () => {
      inShell(<DetailHeader config={config} item={{ ...owner, name: 'A'.repeat(200) }} />)
      expect(screen.getByRole('heading', { level: 1 })).toHaveClass('truncate')
    })

    it('keeps the record name inside an AdminTabs section (no tab label names the record)', () => {
      inShell(<AdminTabs tabs={[{ value: 'a', label: 'Owners', content: <DetailHeader config={config} item={owner} /> }]} />)
      expect(screen.getByRole('heading', { level: 1, name: 'Ana Lima' })).toBeInTheDocument()
    })

    it('variants keep working for a non-toned badge', () => {
      inShell(<DetailHeader config={{ ...config, badge: { field: 'status', variants: { active: 'destructive' } } }} item={owner} />)
      expect(screen.getByText('active')).toHaveClass('bg-destructive')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations with status, stats, a link and the actions', async () => {
      const { container } = inShell(
        <DetailHeader config={config} item={owner} actions={<button type='button'>Edit</button>} />
      )
      const heading = screen.getByRole('heading', { level: 1 })
      expect(within(heading).getByText('Ana Lima')).toBeInTheDocument()
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
