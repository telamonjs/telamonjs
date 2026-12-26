import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { DetailHeader } from './DetailHeader'
import { ShellPage } from '../../layouts/shell/ShellPage'
import { AdminTabs } from '../../layouts/shell/AdminTabs'
import { HeaderAction } from '../../layouts/header-actions'
import { msg } from '../../i18n/msg'
import { withAppMessages } from '../../test/intl'
import type { DialogHeaderConfig } from '../../types/dialog-header'

expect.extend(axeMatchers)

// The real primitives: axe must see the production markup, and the tone lives in Badge's className
vi.unmock('../../ui/badge')
vi.unmock('../../ui/button')
vi.unmock('../../ui/popover')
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

    it('without the record: loading, or that it failed; a fixed title stays', () => {
      const error = new Error('500')
      const { rerender } = render(<DetailHeader config={config} item={null} error={null} />)
      const heading = () => screen.getByRole('heading', { level: 1 })
      expect(heading()).toHaveTextContent('Carregando...')
      rerender(<DetailHeader config={config} item={null} error={error} />)
      expect(heading()).toHaveTextContent('Erro ao carregar dados')
      rerender(<DetailHeader config={{ ...config, title: 'Owner' }} item={null} error={error} />)
      expect(heading()).toHaveTextContent('Owner')
      // a refetch that failed: the record is still there
      rerender(<DetailHeader config={config} item={owner} error={error} />)
      expect(heading()).toHaveTextContent('Ana Lima')
    })

    it('shows the status as a StatusBadge in its tone', () => {
      inShell(<DetailHeader config={config} item={owner} />)
      expect(screen.getByText('Active')).toHaveClass('bg-green-100')
    })

    it('shows each visible stat as one inline badge: label and value', () => {
      inShell(<DetailHeader config={config} item={owner} />)
      expect(screen.getByText('pets').closest('[data-slot="detail-stat"]')).toHaveTextContent('pets: 2')
      expect(screen.getByText('visits').closest('[data-slot="detail-stat"]')).toHaveTextContent('visits: 5')
      expect(screen.queryByText('hidden')).not.toBeInTheDocument()
    })

    it('density is the AdminHeader one', () => {
      const { container } = inShell(<DetailHeader config={config} item={owner} density='compact' />)
      expect(container.querySelector('[data-slot="page-header"]')).toHaveAttribute('data-density', 'compact')
    })

    it('a stat with href is a link', () => {
      inShell(<DetailHeader config={config} item={owner} />)
      expect(screen.getByRole('link')).toHaveAttribute('href', '/pets?owner=7')
      expect(screen.getByRole('link')).toHaveTextContent('pets: 2')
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
      expect(screen.getByText('pets').closest('[data-slot="detail-stat"]')).toHaveTextContent('pets: 2 total')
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
      expect(screen.getByRole('button', { name: 'Sair da tela cheia' })).toBeInTheDocument()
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

  // jsdom has no layout: the title's width while the actions leave it (almost) none
  describe('Actions that do not fit', () => {
    const onArchive = vi.fn()
    const spies: Array<{ mockRestore: () => void }> = []
    const squeeze = (title: { shown: number; full: number }) => {
      for (const [prop, width] of [['clientWidth', title.shown], ['scrollWidth', title.full]] as const)
        spies.push(
          vi.spyOn(HTMLElement.prototype, prop, 'get').mockImplementation(function (this: HTMLElement) {
            return this.tagName === 'H1' ? width : 700
          })
        )
    }
    // not vi.restoreAllMocks(): it would also reset the matchMedia stub of the test setup
    afterEach(() => spies.splice(0).forEach(spy => spy.mockRestore()))
    const actions = (
      <>
        <HeaderAction label='Archive' icon='Archive' onClick={onArchive} priority='low' />
        <HeaderAction label='Print' icon='Printer' href='/print' priority='low' />
        <button type='button'>Edit</button>
      </>
    )

    it('low-priority actions leave for the "⋯" menu once the title is squeezed; the others stay', async () => {
      squeeze({ shown: 50, full: 390 })
      const user = userEvent.setup()
      const { container } = inShell(<DetailHeader config={config} item={owner} actions={actions} />)
      expect(screen.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Print' })).not.toBeInTheDocument()
      const names = screen.getAllByRole('button').map(b => b.getAttribute('aria-label') ?? b.textContent)
      expect(names).toEqual(['Edit', 'Mais ações', 'Maximizar'])
      expect(await axe(container)).toHaveNoViolations()

      await user.click(screen.getByRole('button', { name: 'Mais ações' }))
      expect(await screen.findByRole('link', { name: 'Print' })).toHaveAttribute('href', '/print')
      await user.click(screen.getByRole('button', { name: 'Archive' }))
      expect(onArchive).toHaveBeenCalledOnce()
    })

    it('a title cut only at its end keeps every action in the row', () => {
      squeeze({ shown: 200, full: 390 })
      inShell(<DetailHeader config={config} item={owner} actions={actions} />)
      expect(screen.getByRole('button', { name: 'Archive' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Mais ações' })).not.toBeInTheDocument()
    })

    // the line is 300 px wide; its children (title, status, two stats) ask for 4 x `each` plus the gaps
    it.each([
      ['would wrap the badges: the low-priority actions leave first', 80, false],
      ['leaves the badges on the title line: every action stays', 60, true],
    ])('a row that %s', (_name, each, stays) => {
      const line = (el: HTMLElement) => el.hasAttribute('data-fit-line')
      spies.push(
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
          return new DOMRect(0, 0, line(this) ? 300 : each, 20)
        })
      )
      inShell(<DetailHeader config={config} item={owner} actions={actions} />)
      expect(!!screen.queryByRole('button', { name: 'Archive' })).toBe(stays)
    })

    it('plain nodes cannot go into the menu: they wrap and the title keeps its width', () => {
      squeeze({ shown: 0, full: 390 })
      inShell(<DetailHeader config={config} item={owner} actions={<button type='button'>Edit</button>} />)
      expect(screen.queryByRole('button', { name: 'Mais ações' })).not.toBeInTheDocument()
      const bar = screen.getByRole('button', { name: 'Edit' }).parentElement!
      expect(bar).toHaveAttribute('data-collapsed')
      expect(bar).toHaveClass('data-[collapsed]:flex-wrap')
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
