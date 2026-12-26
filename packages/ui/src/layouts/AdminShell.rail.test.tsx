/**
 * AdminShell with the opt-in rail layout (`navigation={{ mode: 'rail' }}`).
 * Structure: Rendering, Interactions, State Management, Edge Cases, Accessibility.
 */
import React from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import { AdminShell, type AdminShellProps } from './AdminShell'
import { RAIL_PANEL_STORAGE_KEY, type AdminNavigation, type NavigationArea } from './rail/areas'
import { STATUS_TONE_BADGE } from '../utils/color-presets'
import { withAppMessages } from '../test/intl'

expect.extend(axeMatchers)

declare module 'vitest' {
  interface Assertion<T = any> extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}

// Axe and the assertions must see real markup, not the ui-mocks.tsx stand-ins
vi.unmock('../ui/button')
vi.unmock('../ui/badge')

let mockPathname = '/admin/sales/orders'
let mockSearch = ''
const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(mockSearch),
}))

const sales: NavigationArea = {
  id: 'sales',
  title: 'Sales',
  icon: 'ShoppingCart',
  badge: { count: 3, tone: 'warning' },
  shortcut: 'Alt+1',
  items: [
    { id: 'sep-daily', type: 'separator', title: 'Daily' },
    { id: 'orders', type: 'single', title: 'Orders', href: '/admin/sales/orders', badge: '5', badgeTone: 'warning' },
    { id: 'quotes', type: 'single', title: 'Quotes', href: '/admin/sales/quotes', badge: '2', badgeTone: 'info' },
    {
      id: 'reports',
      type: 'group',
      title: 'Reports',
      children: [
        { id: 'by-region', type: 'single', title: 'By region', href: '/admin/sales/reports/region' },
        { id: 'refunds', type: 'single', title: 'Refunds', href: '/admin/sales/refunds', permission: 'refunds.read' },
      ],
    },
  ],
  configItems: [
    { id: 'price-lists', type: 'single', title: 'Price lists', href: '/admin/sales/settings/prices' },
  ],
}

const inventory: NavigationArea = {
  id: 'inventory',
  title: 'Inventory',
  icon: 'Package',
  badge: { count: 7, tone: 'info' },
  items: [
    { id: 'stock', type: 'single', title: 'Stock', href: '/admin/inventory' },
    { id: 'transfers', type: 'single', title: 'Transfers', href: '/admin/inventory/transfers' },
  ],
}

const audit: NavigationArea = {
  id: 'audit',
  title: 'Audit',
  icon: 'Shield',
  permission: 'audit.read',
  items: [{ id: 'log', type: 'single', title: 'Log', href: '/admin/audit' }],
}

// Badges with their own link
const overdue: NavigationArea = {
  id: 'sales',
  title: 'Sales',
  icon: 'ShoppingCart',
  items: [
    {
      id: 'orders',
      type: 'single',
      title: 'Orders',
      href: '/admin/sales/orders',
      badge: '3',
      badgeTone: 'warning',
      badgeHref: '/admin/sales/orders?status=overdue',
    },
    {
      id: 'quotes',
      type: 'single',
      title: 'Quotes',
      href: '/admin/sales/quotes',
      badge: '2',
      badgeHref: '/admin/sales/quotes?status=open',
      badgeLabel: '2 quotes to approve',
    },
    { id: 'returns', type: 'single', title: 'Returns', href: '/x', badge: '1', badgeHref: '/x?y=1', isDisabled: true },
  ],
}

const navigation: AdminNavigation = { mode: 'rail', areas: [sales, inventory, audit] }

function renderRail(overrides: Partial<AdminShellProps> = {}, nav: Partial<AdminNavigation> = {}) {
  const props: AdminShellProps = {
    menuConfig: [],
    systemName: 'Acme',
    logoUrl: '/logo.svg',
    compactLogoUrl: '/logo-compact.svg',
    headerActions: <button type='button'>Notifications</button>,
    navigation: { ...navigation, ...nav },
    children: <h1>Page</h1>,
    ...overrides,
  }
  const view = render(<AdminShell {...props} />, { wrapper: withAppMessages({}) })
  const rerenderRail = (next: Partial<AdminNavigation> = {}) =>
    view.rerender(<AdminShell {...props} navigation={{ ...navigation, ...nav, ...next }} />)
  return { ...view, rerenderRail }
}

const rail = () => screen.getByRole('navigation', { name: 'Areas' })
const railButton = (name: RegExp) => within(rail()).getByRole('button', { name })

/** Radix registers its outside-pointer listener on the next tick after opening */
const nextTick = () => act(() => new Promise(resolve => setTimeout(resolve, 0)))

describe("AdminShell rail drawer: 'list'", () => {
  beforeEach(() => {
    mockPathname = '/admin/sales/orders'
    mockSearch = ''
    localStorage.clear()
  })

  const openDrawer = async (nav: Partial<AdminNavigation> = {}) => {
    const user = userEvent.setup()
    const view = renderRail({}, { drawer: 'list', ...nav })
    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    return { ...view, user, drawer: within(screen.getByRole('dialog', { name: 'Menu' })) }
  }

  describe('Rendering', () => {
    it('one list: each area a heading with its badge, only the current one open', async () => {
      const { drawer } = await openDrawer()
      expect(drawer.getAllByRole('navigation')).toHaveLength(1)
      const current = drawer.getByRole('button', { name: /^Sales\s*3$/ })
      expect(current.closest('h2')).not.toBeNull()
      expect(current).toHaveAttribute('aria-expanded', 'true')
      expect(drawer.getByRole('button', { name: /^Inventory/ })).toHaveAttribute('aria-expanded', 'false')
      expect(drawer.getByRole('link', { name: /Orders/ })).toHaveAttribute('aria-current', 'page')
      expect(drawer.queryByRole('link', { name: 'Stock' })).not.toBeInTheDocument()
    })

    it('configItems come at the end of their area, with no switch', async () => {
      const { drawer } = await openDrawer()
      expect(drawer.getAllByRole('link').at(-1)).toHaveTextContent('Price lists')
      expect(drawer.getByText('Configure')).toBeInTheDocument()
      expect(drawer.queryByRole('group', { name: 'Panel mode' })).not.toBeInTheDocument()
      expect(drawer.queryByTestId('rail-panel-configure')).not.toBeInTheDocument()
    })

    it('panelTop is above the list', async () => {
      const { drawer } = await openDrawer({ panelTop: <span>Pinned</span> })
      const top = drawer.getByText('Pinned')
      expect(top.compareDocumentPosition(drawer.getByRole('navigation'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })
  })

  describe('Interactions', () => {
    it('a heading opens and closes its own area in place, the others stay', async () => {
      const { drawer, user } = await openDrawer()
      const inventoryHead = drawer.getByRole('button', { name: /^Inventory/ })
      await user.click(inventoryHead)
      expect(inventoryHead).toHaveAttribute('aria-expanded', 'true')
      const stock = drawer.getByRole('link', { name: 'Stock' })
      expect(document.getElementById(inventoryHead.getAttribute('aria-controls')!)).toContainElement(stock)
      expect(drawer.getByRole('link', { name: /Orders/ })).toBeInTheDocument()
      await user.click(drawer.getByRole('button', { name: /^Sales/ }))
      expect(drawer.queryByRole('link', { name: /Orders/ })).not.toBeInTheDocument()
      expect(stock).toBeInTheDocument()
    })

    it('a link closes the drawer, and the next opening shows the area of the page alone', async () => {
      const { drawer, user, rerenderRail } = await openDrawer()
      await user.click(drawer.getByRole('button', { name: /^Inventory/ }))
      const link = drawer.getByRole('link', { name: 'Stock' })
      link.addEventListener('click', e => e.preventDefault())
      await user.click(link)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      mockPathname = '/admin/inventory'
      rerenderRail()
      await user.click(screen.getByRole('button', { name: 'Open menu' }))
      expect(screen.getByRole('button', { name: /^Inventory/, expanded: true })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Sales/, expanded: false })).toBeInTheDocument()
    })

    it('Escape gives the focus back to the menu button', async () => {
      const { user } = await openDrawer()
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Open menu' })).toHaveFocus())
    })
  })

  describe('drawerFooter', () => {
    it.each(['areas', 'list'] as const)('%s: at the bottom, outside the scroll, and its links close the drawer', async mode => {
      const { drawer, user } = await openDrawer({ drawer: mode, drawerFooter: <a href='#profile'>Ana</a> })
      const link = drawer.getByRole('link', { name: 'Ana' })
      expect(link.closest('[data-slot=drawer-footer]')?.nextElementSibling).toBeNull()
      await user.click(link)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('a page of no area: every area closed', async () => {
      mockPathname = '/elsewhere'
      const { drawer } = await openDrawer()
      expect(drawer.queryByRole('button', { expanded: true })).not.toBeInTheDocument()
    })

    it('brings the active item into view when it opens', async () => {
      const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
      const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        return { top: this.getAttribute('aria-current') ? 900 : 0, height: 44 } as DOMRect
      })
      try {
        const { drawer } = await openDrawer()
        expect(drawer.getByRole('navigation').scrollTop).toBe(900 - (400 - 44) / 2)
      } finally {
        height.mockRestore()
        rect.mockRestore()
      }
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      await openDrawer({ drawerFooter: <button type='button'>Ana</button> })
      expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations()
    })
  })
})

describe('AdminShell rail: logoText', () => {
  beforeEach(() => {
    mockPathname = '/admin/sales/orders'
    mockSearch = ''
    localStorage.clear()
  })
  const topBar = () => within(screen.getByRole('banner'))

  it('is written beside the logo, whose image is then decorative', () => {
    renderRail({}, { logoText: 'Acme Orders' })
    expect(topBar().getByText('Acme Orders')).toHaveClass('truncate', 'min-w-0')
    expect(screen.queryByRole('img', { name: 'Acme' })).not.toBeInTheDocument()
    expect(topBar().getAllByText(/Acme/)).toHaveLength(1)
  })

  it.each(['bar', 'columns'] as const)('%s: starts at the left whatever its length; a logo alone and a collapsed one are centered', layout => {
    const cell = () => screen.getByRole('button', { name: 'Open menu' }).parentElement!
    const { rerenderRail } = renderRail({}, { layout, logoText: 'Acme', collapsed: false })
    expect(cell()).toHaveClass('lg:justify-start')
    rerenderRail({ collapsed: true })
    expect(cell()).toHaveClass('lg:justify-center')
    rerenderRail({ logoText: undefined })
    expect(cell()).toHaveClass('lg:justify-center')
  })

  it('collapsed: out of sight on a desktop, and still the name of the logo', () => {
    localStorage.setItem(RAIL_PANEL_STORAGE_KEY, 'collapsed')
    const { container } = renderRail({ compactLogoUrl: undefined }, { logoText: 'Acme Orders' })
    expect(topBar().getByText('Acme Orders')).toHaveClass('lg:sr-only')
    // the full logo still shrinks into the narrow cell
    expect(container.querySelector('header img')).toHaveClass('max-lg:shrink-0')
    expect(container.querySelector('header img')).not.toHaveClass('shrink-0')
  })

  it('names the link of the logo, once, with or without an image', () => {
    const { unmount } = renderRail({}, { logoText: 'Acme Orders', logoHref: '/admin' })
    expect(screen.getByRole('link', { name: 'Acme Orders: Home' })).toHaveTextContent('Acme Orders')
    unmount()
    renderRail({ logoUrl: undefined }, { logoText: 'Acme Orders', logoHref: '/admin' })
    expect(screen.getByRole('link', { name: 'Acme Orders: Home' })).toHaveAttribute('href', '/admin')
  })

  it('is in the drawer too, with the linked logo', async () => {
    const user = userEvent.setup()
    renderRail({}, { logoText: 'Acme Orders', logoHref: '/admin' })
    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const drawer = within(screen.getByRole('dialog', { name: 'Menu' }))
    expect(drawer.getByRole('link', { name: 'Acme Orders: Home' })).toHaveTextContent('Acme Orders')
  })

  it('has no axe violations', async () => {
    const { container } = renderRail({}, { logoText: 'Acme Orders', logoHref: '/admin' })
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('AdminShell rail: collapsed from the app', () => {
  beforeEach(() => {
    mockPathname = '/admin/sales/orders'
    mockSearch = ''
    localStorage.clear()
  })
  const panelShown = () => screen.queryByRole('heading', { name: 'Sales' }) !== null
  const ctrlB = () => fireEvent.keyDown(document, { key: 'b', ctrlKey: true })

  it('the prop wins over the saved state, and a toggle only asks', async () => {
    const onCollapsedChange = vi.fn()
    const { rerenderRail } = renderRail({}, { collapsed: true, onCollapsedChange })
    expect(panelShown()).toBe(false)
    await userEvent.click(within(rail()).getByRole('button', { name: 'Expand panel' }))
    ctrlB()
    expect(onCollapsedChange.mock.calls).toEqual([[false], [false]])
    expect(panelShown()).toBe(false)
    expect(localStorage.getItem(RAIL_PANEL_STORAGE_KEY)).toBeNull()
    rerenderRail({ collapsed: false })
    expect(panelShown()).toBe(true)
  })

  it('undefined gives the panel back to the person, as they had it', () => {
    const { rerenderRail } = renderRail({}, { collapsed: true })
    rerenderRail({ collapsed: undefined })
    expect(panelShown()).toBe(true)
    ctrlB()
    expect(panelShown()).toBe(false)
    expect(localStorage.getItem(RAIL_PANEL_STORAGE_KEY)).toBe('collapsed')
  })

  it('onCollapsedChange alone tells the toggles, saved as before', () => {
    const onCollapsedChange = vi.fn()
    renderRail({}, { onCollapsedChange })
    ctrlB()
    expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(true)
    expect(localStorage.getItem(RAIL_PANEL_STORAGE_KEY)).toBe('collapsed')
  })

  it('an overlay left open does not come back when the app expands and collapses again', async () => {
    const { rerenderRail } = renderRail({}, { collapsed: true })
    await userEvent.click(railButton(/^Sales/))
    expect(screen.getByRole('dialog', { name: 'Sales' })).toBeInTheDocument()
    rerenderRail({ collapsed: false })
    rerenderRail({ collapsed: true })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('AdminShell rail layout', () => {
  beforeEach(() => {
    mockPathname = '/admin/sales/orders'
    mockSearch = ''
    localStorage.clear()
  })

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders the rail, the area panel, the top bar and the content instead of the sidebar', () => {
      renderRail()
      expect(railButton(/^Sales/)).toBeInTheDocument()
      expect(railButton(/^Inventory/)).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Sales' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: /Orders/ })).toHaveAttribute('href', '/admin/sales/orders')
      expect(screen.getByRole('button', { name: /Search/ })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Page' })).toBeInTheDocument()
      // no sidebar, no breadcrumb in rail mode
      expect(screen.queryByRole('complementary', { name: 'Sidebar navigation' })).not.toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument()
    })

    it('gives each desktop area button a test id; the badge text is 11 px', () => {
      renderRail()
      expect(screen.getByTestId('rail-area-sales')).toBe(railButton(/^Sales/))
      expect(screen.getByTestId('rail-area-inventory').querySelector('[data-tone]')).toHaveClass('text-[11px]')
    })

    it('caps a wide area badge at "99+" and centres it on the icon corner, inside the button', () => {
      renderRail({}, { areas: [{ ...sales, badge: { count: 120, tone: 'warning' } }, inventory] })
      const badge = railButton(/^Sales/).querySelector('[data-tone]')!
      expect(badge).toHaveTextContent(/^99\+$/)
      expect(railButton(/^Sales/)).toHaveAccessibleName(/\(120\)/)
      // anchored on the icon's top-right corner and centred there, not pinned to the right edge
      expect(badge).toHaveClass('left-[calc(50%+8px)]', '-translate-x-1/2', 'top-0.5', 'min-w-4', 'whitespace-nowrap')
      expect(badge.className).not.toMatch(/-right-1/)
    })

    it('draws the logo up to --shell-logo-height (44px), as wide as its slot', () => {
      renderRail()
      const logo = screen.getByRole('img', { name: 'Acme' })
      expect(logo).toHaveClass('h-[var(--shell-logo-height,44px)]', 'object-contain', 'lg:max-w-full')
      expect(logo.className).not.toMatch(/max-w-\[min\(200px/)
    })

    it('gives up its width on a small screen, but only after the actions went to the menu', () => {
      renderRail()
      const cell = screen.getByRole('button', { name: 'Open menu' }).parentElement!
      expect(cell).toHaveClass('shrink-0', 'max-lg:[header:has([data-collapsed])_&]:shrink')
    })

    it('without logoHref the logo is only an image', () => {
      renderRail()
      expect(screen.getByRole('img', { name: 'Acme' }).closest('a')).toBeNull()
    })

    it.each(['bar', 'columns'] as const)('%s: logoHref makes the logo a link, one for both logos', layout => {
      localStorage.setItem('telamonjs-rail-panel', 'collapsed')
      renderRail({}, { layout, logoHref: '/admin' })
      const link = screen.getByRole('link', { name: 'Acme: Home' })
      expect(link).toHaveAttribute('href', '/admin')
      expect([...link.querySelectorAll('img')].map(i => i.getAttribute('src'))).toEqual(['/logo.svg', '/logo-compact.svg'])
    })

    it('logoLabel names the link', () => {
      renderRail({}, { logoHref: '/admin', logoLabel: 'Back to the start' })
      expect(screen.getByRole('link', { name: 'Back to the start' })).toHaveAttribute('href', '/admin')
    })

    it('logoHref puts the linked logo in the drawer, which a click closes', async () => {
      const user = userEvent.setup()
      renderRail({}, { logoHref: '/admin' })
      await user.click(screen.getByRole('button', { name: 'Open menu' }))
      const drawer = screen.getByRole('dialog', { name: 'Menu' })
      const link = within(drawer).getByRole('link', { name: 'Acme: Home' })
      link.addEventListener('click', e => e.preventDefault())
      await user.click(link)
      expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
    })

    it('shows the full logo while the panel is expanded', () => {
      renderRail()
      const logos = screen.getAllByRole('img', { name: 'Acme' })
      expect(logos.map(l => l.getAttribute('src'))).toEqual(['/logo.svg'])
    })

    it('renders separator titles and groups (always open) in the panel', () => {
      renderRail()
      const panel = screen.getByRole('navigation', { name: 'Sales' })
      expect(within(panel).getByText('Daily')).toBeInTheDocument()
      expect(within(panel).getByText('Reports')).toBeInTheDocument()
      expect(within(panel).getByRole('link', { name: 'By region' })).toBeInTheDocument()
    })

    it('renders badges in their tones: rail corner and panel items', () => {
      renderRail()
      const salesBadge = railButton(/^Sales/).querySelector('[data-tone]')
      expect(salesBadge).toHaveTextContent('3')
      expect(salesBadge).toHaveAttribute('data-tone', 'warning')
      expect(salesBadge?.className).toContain(STATUS_TONE_BADGE.warning)
      expect(railButton(/^Inventory/).querySelector('[data-tone]')).toHaveAttribute('data-tone', 'info')

      const orders = screen.getByRole('link', { name: /Orders/ }).querySelector('[data-tone]')
      expect(orders).toHaveAttribute('data-tone', 'warning')
      expect(orders?.className).toContain(STATUS_TONE_BADGE.warning)
      const quotes = screen.getByRole('link', { name: /Quotes/ }).querySelector('[data-tone]')
      expect(quotes?.className).toContain(STATUS_TONE_BADGE.info)
    })

    it('colors the bar of the shown area with --rail-active, --primary by default', () => {
      renderRail()
      expect(railButton(/^Sales/)).toHaveClass('before:bg-[hsl(var(--rail-active,var(--primary)))]')
      expect(railButton(/^Inventory/).className).not.toContain('--rail-active')
    })

    it('a badge with badgeHref is its own link, beside the item link', () => {
      renderRail({}, { areas: [overdue] })
      const panel = screen.getByRole('navigation', { name: 'Sales' })
      const item = within(panel).getByRole('link', { name: 'Orders' })
      const badge = within(panel).getByRole('link', { name: 'Orders (3)' })
      expect(item).toHaveAttribute('href', '/admin/sales/orders')
      expect(item).toHaveAttribute('aria-current', 'page')
      expect(badge).toHaveAttribute('href', '/admin/sales/orders?status=overdue')
      expect(badge).not.toHaveAttribute('aria-current')
      expect(badge.querySelector('[data-tone="warning"]')).toHaveTextContent('3')
      expect(panel.querySelector('a a')).toBeNull()
      // badgeLabel names the link
      expect(within(panel).getByRole('link', { name: '2 quotes to approve' })).toHaveAttribute('href', '/admin/sales/quotes?status=open')
      // a disabled item has no links at all
      expect(within(panel).getByText('Returns').closest('[aria-disabled]')).toHaveTextContent('Returns1')
      expect(within(panel).getAllByRole('link')).toHaveLength(4)
    })

    it('shows the Work | Configure switch only for an area with configItems', async () => {
      const user = userEvent.setup()
      renderRail()
      expect(screen.getByRole('group', { name: 'Panel mode' })).toBeInTheDocument()
      await user.click(railButton(/^Inventory/))
      expect(screen.queryByRole('group', { name: 'Panel mode' })).not.toBeInTheDocument()
    })

    it('renders the footer slots, 56px by default and 40px on request', () => {
      const { unmount } = renderRail({}, { footerStart: <span>v1.2.3</span>, footer: <span>All systems normal</span> })
      const footer = screen.getByRole('contentinfo')
      expect(footer).toHaveTextContent('v1.2.3')
      expect(footer).toHaveTextContent('All systems normal')
      expect(footer).toHaveClass('lg:h-14')
      unmount()

      renderRail({}, { footerStart: <span>v1.2.3</span>, footerHeight: 40 })
      expect(screen.getByRole('contentinfo')).toHaveClass('lg:h-10')
    })

    it('renders no footer without footer slots', () => {
      renderRail()
      expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    })

    it('renders panelTop above the items', () => {
      renderRail({}, { panelTop: <div>Pinned</div> })
      expect(screen.getByText('Pinned')).toBeInTheDocument()
    })
  })

  // ── Interactions ───────────────────────────────────────────────────────────

  describe('Interactions', () => {
    it('a click on a badge link closes the overlay, like the item link', async () => {
      const user = userEvent.setup()
      localStorage.setItem(RAIL_PANEL_STORAGE_KEY, 'collapsed')
      renderRail({}, { areas: [overdue] })
      await user.click(railButton(/^Sales/))
      await nextTick()
      const link = within(screen.getByRole('dialog')).getByRole('link', { name: 'Orders (3)' })
      link.addEventListener('click', e => e.preventDefault())
      await user.click(link)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('a rail click shows that area in the panel', async () => {
      const user = userEvent.setup()
      renderRail()
      await user.click(railButton(/^Inventory/))
      expect(screen.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Stock' })).toBeInTheDocument()
      expect(railButton(/^Inventory/)).toHaveAttribute('aria-pressed', 'true')
      expect(railButton(/^Sales/)).toHaveAttribute('aria-pressed', 'false')
    })

    it('the Configure switch shows the configItems', async () => {
      const user = userEvent.setup()
      renderRail()
      await user.click(screen.getByRole('button', { name: 'Configure' }))
      expect(screen.getByRole('link', { name: 'Price lists' })).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /Orders/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Configure' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('the search button opens the command palette with the areas items', async () => {
      const user = userEvent.setup()
      renderRail()
      await user.click(screen.getByRole('button', { name: /Search/ }))
      const list = await screen.findByRole('listbox')
      // a group per area, each screen with its own title only
      const names = (heading: string) =>
        within(within(list).getByRole('group', { name: heading })).getAllByRole('option').map(o => o.textContent)
      expect(names('Sales')).toEqual(['Orders 5', 'Quotes 2', 'By region', 'Refunds', 'Price lists'])
      expect(names('Inventory')).toEqual(['Stock', 'Transfers'])

      const input = screen.getByRole('combobox')
      await user.type(input, 'inventory')
      expect(within(list).getAllByRole('option').map(o => o.textContent)).toEqual(['Stock', 'Transfers'])
      await user.clear(input)
      await user.type(input, 'reports by')
      expect(within(list).getByRole('option', { selected: true })).toHaveTextContent('By region')
    })

    it('commandPalette.pinned puts those screens first, only the ones the user may see', async () => {
      renderRail({ commandPalette: { pinned: ['refunds', 'stock'] }, can: perm => perm !== 'refunds.read' })
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
      const group = within(await screen.findByRole('listbox')).getAllByRole('group')[0] as HTMLElement
      expect(group).toHaveAccessibleName('Pinned')
      expect(within(group).getAllByRole('option').map(o => o.textContent)).toEqual(['Stock Inventory'])
    })

    it('commandPalette.search shows records before the areas, and one navigates like a screen', async () => {
      const load = vi.fn(async () => [
        { id: '17', label: 'Order 17', type: 'search' as const, group: 'Records', href: '/admin/sales/orders/17' },
      ])
      const view = render(
        <QueryClientProvider client={new QueryClient()}>
          <AdminShell menuConfig={[]} navigation={navigation} commandPalette={{ search: { load } }}>
            <h1>Page</h1>
          </AdminShell>
        </QueryClientProvider>,
        { wrapper: withAppMessages({}) }
      )
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
      await userEvent.type(await screen.findByRole('combobox'), 'orders')
      await screen.findByRole('option', { name: 'Order 17' })
      expect(screen.getAllByRole('option').map(o => o.textContent).slice(0, 2)).toEqual(['Order 17', 'Orders 5'])
      await userEvent.keyboard('{Enter}')
      expect(mockPush).toHaveBeenCalledExactlyOnceWith('/admin/sales/orders/17')
      view.unmount()
    })

    it('Ctrl+B collapses and expands the panel', () => {
      renderRail()
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      expect(screen.queryByRole('heading', { name: 'Sales' })).not.toBeInTheDocument()
      expect(railButton(/Expand panel/)).toBeInTheDocument()
      // the logo block follows what is visible: compact logo on desktop
      expect(screen.getAllByRole('img', { name: 'Acme' }).map(l => l.getAttribute('src'))).toEqual([
        '/logo.svg',
        '/logo-compact.svg',
      ])
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      expect(screen.getByRole('heading', { name: 'Sales' })).toBeInTheDocument()
    })

    it('the panel header button collapses the panel', async () => {
      const user = userEvent.setup()
      renderRail()
      const header = screen.getByRole('heading', { name: 'Sales' }).parentElement as HTMLElement
      await user.click(within(header).getByRole('button', { name: 'Collapse panel' }))
      expect(screen.queryByRole('heading', { name: 'Sales' })).not.toBeInTheDocument()
    })

    it('Alt+N switches to the Nth area', () => {
      renderRail()
      fireEvent.keyDown(document, { key: '2', code: 'Digit2', altKey: true })
      expect(screen.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument()
      fireEvent.keyDown(document, { key: '9', code: 'Digit9', altKey: true })
      expect(screen.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument()
    })

    it('collapsed, a rail click opens the panel as an overlay; Esc closes it', async () => {
      const user = userEvent.setup()
      renderRail()
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      await user.click(railButton(/^Inventory/))
      const overlay = screen.getByRole('dialog', { name: 'Inventory' })
      expect(within(overlay).getByRole('link', { name: 'Stock' })).toBeInTheDocument()
      expect(screen.getByTestId('rail-overlay-backdrop')).toBeInTheDocument()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('the overlay closes on an outside click, and a rail click on its area', async () => {
      const user = userEvent.setup()
      renderRail()
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })

      await user.click(railButton(/^Sales/))
      await nextTick()
      await user.click(screen.getByTestId('rail-overlay-backdrop'))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      await user.click(railButton(/^Sales/))
      expect(screen.getByRole('dialog', { name: 'Sales' })).toBeInTheDocument()
      await nextTick()
      await user.click(railButton(/^Sales/))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('a link in panelTop closes the overlay too', async () => {
      const user = userEvent.setup()
      renderRail({}, { panelTop: <a href='#pinned' onClick={e => e.preventDefault()}>Pinned report</a> })
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      await user.click(railButton(/^Inventory/))
      const overlay = screen.getByRole('dialog', { name: 'Inventory' })
      await user.click(within(overlay).getByRole('link', { name: 'Pinned report' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('navigation.onSearch replaces the palette on the search button', async () => {
      const user = userEvent.setup()
      const searches: string[] = []
      renderRail({}, { onSearch: () => searches.push('app') })
      await user.click(screen.getByTestId('rail-search'))
      expect(searches).toEqual(['app'])
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it.each(['ctrlKey', 'metaKey'] as const)('%s+K runs navigation.onSearch too, not the palette', async modifier => {
      const onSearch = vi.fn()
      renderRail({}, { onSearch })
      expect(fireEvent.keyDown(document, { key: 'k', [modifier]: true })).toBe(false) // the browser's own is prevented
      expect(onSearch).toHaveBeenCalledOnce()
      await nextTick()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('Ctrl+K works with Caps Lock on; Ctrl+Shift+K stays with the browser', () => {
      const onSearch = vi.fn()
      renderRail({}, { onSearch })
      fireEvent.keyDown(document, { key: 'K', ctrlKey: true })
      expect(onSearch).toHaveBeenCalledOnce()
      expect(fireEvent.keyDown(document, { key: 'K', ctrlKey: true, shiftKey: true })).toBe(true)
      expect(onSearch).toHaveBeenCalledOnce()
    })

    it.each([
      ['MacIntel', 'Search (⌘K)'],
      ['Win32', 'Search (Ctrl+K)'],
    ])('on %s the search button says "%s"', (platform, name) => {
      const spy = vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)
      renderRail()
      expect(screen.getByRole('button', { name })).toHaveAttribute('title', name)
      spy.mockRestore()
    })

    it('the overlay closes on navigation', async () => {
      const user = userEvent.setup()
      const { rerenderRail } = renderRail()
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      await user.click(railButton(/^Inventory/))
      expect(screen.getByRole('dialog')).toBeInTheDocument()

      mockPathname = '/admin/inventory'
      rerenderRail()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('the mobile menu button opens a drawer with each area name written', async () => {
      const user = userEvent.setup()
      renderRail()
      await user.click(screen.getByRole('button', { name: 'Open menu' }))
      const drawer = screen.getByRole('dialog', { name: 'Menu' })
      const areas = within(drawer).getByRole('navigation', { name: 'Areas' })
      expect(within(areas).getByText('Sales')).toBeInTheDocument()
      expect(within(areas).getByText('Inventory')).toBeInTheDocument()

      await user.click(within(areas).getByRole('button', { name: /Inventory/ }))
      expect(within(drawer).getByRole('link', { name: 'Stock' })).toBeInTheDocument()

      await user.click(within(drawer).getByRole('button', { name: 'Close menu' }))
      expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
      await waitFor(() => expect(screen.getByRole('button', { name: 'Open menu' })).toHaveFocus())
    })

    it('Escape on the panel opened over the page gives the focus back to its area button', async () => {
      localStorage.setItem('telamonjs-rail-panel', 'collapsed')
      const user = userEvent.setup()
      renderRail()
      const button = railButton(/^Inventory/)
      await user.click(button)
      expect(screen.getByRole('dialog', { name: 'Inventory' })).toBeInTheDocument()

      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      await waitFor(() => expect(button).toHaveFocus())
    })
  })

  // ── State Management ───────────────────────────────────────────────────────

  describe('State Management', () => {
    it('the active area and item come from the longest href matching the route', () => {
      mockPathname = '/admin/inventory/transfers/42'
      renderRail()
      expect(railButton(/^Inventory/)).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('link', { name: 'Transfers' })).toHaveAttribute('aria-current', 'page')
      expect(screen.getByRole('link', { name: 'Stock' })).not.toHaveAttribute('aria-current')
    })

    it('items that differ only by query: the one whose params match is active, alone', () => {
      mockPathname = '/admin/hub'
      mockSearch = 'tab=b'
      const hub: NavigationArea = {
        id: 'hub',
        title: 'Hub',
        icon: 'Home',
        items: [
          { id: 'a', type: 'single', title: 'Section A', href: '/admin/hub?tab=a' },
          { id: 'b', type: 'single', title: 'Section B', href: '/admin/hub?tab=b' },
        ],
      }
      try {
        renderRail({}, { areas: [sales, hub] })
        expect(railButton(/^Hub/)).toHaveAttribute('aria-pressed', 'true')
        expect(screen.getByRole('link', { name: 'Section B' })).toHaveAttribute('aria-current', 'page')
        expect(screen.getByRole('link', { name: 'Section A' })).not.toHaveAttribute('aria-current')
      } finally {
        mockSearch = ''
      }
    })

    it('a route under an area configItem opens the Configure side', () => {
      mockPathname = '/admin/sales/settings/prices'
      renderRail()
      expect(screen.getByRole('link', { name: 'Price lists' })).toHaveAttribute('aria-current', 'page')
    })

    it('navigation.activeHref names the active item (and its area) when the URL does not', () => {
      mockPathname = '/admin/elsewhere'
      renderRail({}, { activeHref: '/admin/inventory/transfers' })
      expect(railButton(/^Inventory/)).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('link', { name: 'Transfers' })).toHaveAttribute('aria-current', 'page')
    })

    it('activeAreaId wins over the route', () => {
      renderRail({}, { activeAreaId: 'inventory' })
      expect(railButton(/^Inventory/)).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument()
    })

    it('a picked area lasts until navigation', async () => {
      const user = userEvent.setup()
      const { rerenderRail } = renderRail()
      await user.click(railButton(/^Inventory/))
      mockPathname = '/admin/sales/quotes'
      rerenderRail()
      expect(screen.getByRole('heading', { name: 'Sales' })).toBeInTheDocument()
    })

    describe('a change of the query alone', () => {
      const hub: NavigationArea = {
        id: 'hub',
        title: 'Hub',
        icon: 'Home',
        items: [
          { id: 'a', type: 'single', title: 'Section A', href: '/admin/hub?tab=a' },
          { id: 'b', type: 'single', title: 'Section B', href: '/admin/hub?tab=b' },
        ],
      }

      it('that is no other menu item (a list keeping its sort in the URL) leaves the picked area', async () => {
        const user = userEvent.setup()
        const { rerenderRail } = renderRail()
        await user.click(railButton(/^Inventory/))
        mockSearch = 'sortBy=createdAt'
        rerenderRail()
        expect(screen.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument()
      })

      it('leaves the overlay open', async () => {
        const user = userEvent.setup()
        const { rerenderRail } = renderRail()
        fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
        await user.click(railButton(/^Inventory/))
        mockSearch = 'sortBy=createdAt'
        rerenderRail()
        expect(screen.getByRole('dialog', { name: 'Inventory' })).toBeInTheDocument()
      })

      it('leaves the drawer open', async () => {
        const user = userEvent.setup()
        const { rerenderRail } = renderRail()
        await user.click(screen.getByRole('button', { name: 'Open menu' }))
        mockSearch = 'sortBy=createdAt'
        rerenderRail()
        expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument()
      })

      it('from one menu item to another is a navigation', async () => {
        const user = userEvent.setup()
        mockPathname = '/admin/hub'
        mockSearch = 'tab=a'
        const { rerenderRail } = renderRail({}, { areas: [sales, hub] })
        await user.click(railButton(/^Sales/))
        mockSearch = 'tab=b'
        rerenderRail()
        expect(screen.getByRole('heading', { name: 'Hub' })).toBeInTheDocument()
      })

      it('is a navigation too when the app says it with activeHref, even a render later', async () => {
        const user = userEvent.setup()
        mockPathname = '/admin/hub'
        const { rerenderRail } = renderRail({}, { areas: [sales, hub], activeHref: '/admin/hub?tab=a' })
        await user.click(railButton(/^Sales/))
        mockSearch = 'section=b'
        rerenderRail()
        rerenderRail({ activeHref: '/admin/hub?tab=b' })
        expect(screen.getByRole('heading', { name: 'Hub' })).toBeInTheDocument()
      })
    })

    it('areas that arrive or change after the first render keep what the user picked', async () => {
      const user = userEvent.setup()
      const { rerenderRail } = renderRail({}, { areas: [inventory, audit] })
      await user.click(railButton(/^Audit/))
      // the area of the route arrives: the active item goes from none to one
      rerenderRail({ areas: [sales, inventory, audit] })
      expect(screen.getByRole('heading', { name: 'Audit' })).toBeInTheDocument()
      // and a query change after that is still no navigation
      mockSearch = 'sortBy=createdAt'
      rerenderRail({ areas: [sales, inventory, audit] })
      expect(screen.getByRole('heading', { name: 'Audit' })).toBeInTheDocument()
    })

    it('an activeHref the app only knows later keeps what the user picked', async () => {
      const user = userEvent.setup()
      mockPathname = '/admin/elsewhere'
      const { rerenderRail } = renderRail()
      await user.click(railButton(/^Audit/))
      rerenderRail({ activeHref: '/admin/inventory/transfers' })
      expect(screen.getByRole('heading', { name: 'Audit' })).toBeInTheDocument()
    })

    it('the collapsed state persists in localStorage and survives a remount', () => {
      const { unmount } = renderRail()
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      expect(localStorage.getItem(RAIL_PANEL_STORAGE_KEY)).toBe('collapsed')
      unmount()

      renderRail()
      expect(screen.queryByRole('heading', { name: 'Sales' })).not.toBeInTheDocument()
      expect(railButton(/Expand panel/)).toBeInTheDocument()
    })
  })

  // ── Edge Cases ─────────────────────────────────────────────────────────────

  describe('Edge Cases', () => {
    it('hides areas the checker denies, and areas left without items', () => {
      const can = (perm: string) => !['audit.read', 'stock.read', 'refunds.read'].includes(perm)
      const lockedInventory: NavigationArea = {
        ...inventory,
        items: inventory.items.map(i => ({ ...i, permission: 'stock.read' })),
      }
      renderRail({ can }, { areas: [sales, lockedInventory, audit] })
      expect(within(rail()).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual([
        'Sales (3)',
        'Collapse panel',
      ])
      // items filtered too
      expect(screen.queryByRole('link', { name: 'Refunds' })).not.toBeInTheDocument()
    })

    it('shows every area without a checker', () => {
      renderRail()
      expect(railButton(/^Audit/)).toBeInTheDocument()
    })

    it('renders without areas', () => {
      renderRail({}, { areas: [] })
      expect(rail()).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Page' })).toBeInTheDocument()
    })

    it('keeps working when localStorage throws', () => {
      const spy = vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'getItem').mockImplementation(() => {
        throw new Error('denied')
      })
      const setSpy = vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'setItem').mockImplementation(() => {
        throw new Error('denied')
      })
      renderRail()
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      expect(railButton(/Expand panel/)).toBeInTheDocument()
      expect(spy).toHaveBeenCalled()
      expect(setSpy).toHaveBeenCalled()
      spy.mockRestore()
      setSpy.mockRestore()
    })

    it('a disabled item is not a link', () => {
      renderRail({}, {
        areas: [{ ...inventory, items: [...inventory.items, { id: 'soon', type: 'single', title: 'Soon', href: '/x', isDisabled: true }] }],
      })
      expect(screen.queryByRole('link', { name: 'Soon' })).not.toBeInTheDocument()
      expect(screen.getByText('Soon').closest('[aria-disabled]')).toBeInTheDocument()
    })
  })

  // ── Accessibility ──────────────────────────────────────────────────────────

  describe('Accessibility', () => {
    it('a badge link is reached by keyboard after its item and has no axe violations', async () => {
      const user = userEvent.setup()
      const { container } = renderRail({}, { areas: [overdue] })
      screen.getByRole('link', { name: 'Orders' }).focus()
      await user.tab()
      expect(screen.getByRole('link', { name: 'Orders (3)' })).toHaveFocus()
      expect(await axe(container)).toHaveNoViolations()
    })

    it('has no axe violations', async () => {
      const { container } = renderRail({}, { footerStart: <span>v1.2.3</span> })
      expect(await axe(container)).toHaveNoViolations()
    })

    it('has no axe violations with the overlay open', async () => {
      const user = userEvent.setup()
      const { container } = renderRail()
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      await user.click(railButton(/^Inventory/))
      expect(await axe(container)).toHaveNoViolations()
    })

    it('a rail button shows its tooltip on keyboard focus: title, badge and shortcut', async () => {
      renderRail()
      act(() => railButton(/^Sales/).focus())
      const tooltip = await screen.findByRole('tooltip')
      expect(tooltip).toHaveTextContent('Sales')
      expect(tooltip).toHaveTextContent('3')
      expect(tooltip).toHaveTextContent('Alt+1')
    })

    it('labels the collapse button with its shortcut', () => {
      renderRail()
      expect(railButton(/Collapse panel/)).toHaveAttribute('aria-keyshortcuts', 'Control+B')
    })
  })
})

describe('AdminShell rail layout: columns', () => {
  const collapsedAtStart = () => localStorage.setItem(RAIL_PANEL_STORAGE_KEY, 'collapsed')
  const renderColumns = (nav: Partial<AdminNavigation> = {}) => renderRail({}, { layout: 'columns', ...nav })
  /** The compact column: the icon nav of the shown area and its expand strip */
  const compactColumn = (area = 'Sales') =>
    screen.getByRole('navigation', { name: area }).parentElement as HTMLElement
  const footerStartBlock = () => screen.getByRole('contentinfo').firstElementChild as HTMLElement
  /** matchMedia answers as on a desktop (lg and up); returns the restore */
  const onDesktop = () => {
    const original = window.matchMedia
    const desktop = original('(min-width: 0px)')
    window.matchMedia = query => ({ ...desktop, media: query, matches: query === '(min-width: 1024px)' })
    return () => {
      window.matchMedia = original
    }
  }

  beforeEach(() => {
    mockPathname = '/admin/sales/orders'
    localStorage.clear()
  })

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('puts the logo in a cell above the panel, after an empty rail cell, apart from the search', () => {
      renderColumns()
      const logoCell = screen.getByRole('img', { name: 'Acme' }).parentElement as HTMLElement
      expect(logoCell).toHaveClass('lg:w-[264px]', 'lg:border-r', 'lg:border-b')
      expect(within(logoCell).queryByTestId('rail-search')).not.toBeInTheDocument()
      const railCell = logoCell.previousElementSibling as HTMLElement
      expect(railCell.className).toContain('--rail-background')
      expect(railCell).toBeEmptyDOMElement()
      // the header line is drawn by the cells on desktop, not under the rail cell
      expect(screen.getByRole('banner')).toHaveClass('lg:border-b-0')
    })

    it('collapsed, the logo cell shrinks to 64px with the compact logo', () => {
      collapsedAtStart()
      renderColumns()
      const compact = screen
        .getAllByRole('img', { name: 'Acme' })
        .find(l => l.getAttribute('src') === '/logo-compact.svg')
      expect(compact?.parentElement).toHaveClass('lg:w-16', 'lg:border-r')
    })

    it('collapsed, the panel becomes a column of icon links named by their titles', () => {
      collapsedAtStart()
      renderColumns()
      expect(screen.queryByRole('heading', { name: 'Sales' })).not.toBeInTheDocument()
      const column = compactColumn()
      expect(column).toHaveClass('w-16', 'border-r')
      const links = within(column).getAllByRole('link')
      expect(links.map(l => l.getAttribute('aria-label'))).toEqual(['Orders (5)', 'Quotes (2)', 'By region', 'Refunds'])
      expect(links[0]).toHaveAttribute('aria-current', 'page')
      expect(links[0]).toHaveClass('bg-accent', 'text-primary')
      expect(links[1]).not.toHaveAttribute('aria-current')
    })

    it('collapsed, item badges sit in the icon corner in their tone', () => {
      collapsedAtStart()
      renderColumns()
      const badge = within(compactColumn()).getByRole('link', { name: 'Orders (5)' }).querySelector('[data-tone]')
      expect(badge).toHaveTextContent('5')
      expect(badge).toHaveAttribute('data-tone', 'warning')
      expect(badge?.className).toContain(STATUS_TONE_BADGE.warning)
    })

    it('collapsed, separators and a group head without href become thin rules', () => {
      collapsedAtStart()
      renderColumns()
      const nav = screen.getByRole('navigation', { name: 'Sales' })
      expect(nav.querySelectorAll('hr')).toHaveLength(2)
      expect(within(nav).queryByText('Daily')).not.toBeInTheDocument()
      expect(within(nav).queryByText('Reports')).not.toBeInTheDocument()
    })

    it('collapsed, a disabled item is not a link and an item without icon shows its initial', () => {
      collapsedAtStart()
      mockPathname = '/admin/inventory'
      renderColumns({
        areas: [
          {
            ...inventory,
            items: [
              { id: 'stock', type: 'single', title: 'Stock', href: '/admin/inventory', icon: 'Package' },
              { id: 'soon', type: 'single', title: 'Soon', href: '/x', icon: 'Clock', isDisabled: true },
              { id: 'plain', type: 'single', title: 'transfers', href: '/admin/inventory/transfers' },
            ],
          },
        ],
      })
      const column = compactColumn('Inventory')
      expect(within(column).queryByRole('link', { name: 'Soon' })).not.toBeInTheDocument()
      expect(within(column).getByText('Soon').closest('[aria-disabled]')).toBeInTheDocument()
      expect(within(column).getByRole('link', { name: 'transfers' })).toHaveTextContent('T')
    })

    it('collapsed, panelTop and the Work | Configure switch are hidden', () => {
      collapsedAtStart()
      renderColumns({ panelTop: <div>Pinned</div> })
      expect(screen.queryByText('Pinned')).not.toBeInTheDocument()
      expect(screen.queryByRole('group', { name: 'Panel mode' })).not.toBeInTheDocument()
    })

    it('collapsed, a route under a configItem shows the configure items', () => {
      collapsedAtStart()
      mockPathname = '/admin/sales/settings/prices'
      renderColumns()
      expect(within(compactColumn()).getByRole('link', { name: 'Price lists' })).toHaveAttribute('aria-current', 'page')
    })

    it('expanded, shows the normal panel with panelTop', () => {
      renderColumns({ panelTop: <div>Pinned</div> })
      expect(screen.getByRole('heading', { name: 'Sales' })).toBeInTheDocument()
      expect(screen.getByText('Pinned')).toBeInTheDocument()
    })
  })

  // ── Interactions ───────────────────────────────────────────────────────────

  describe('Interactions', () => {
    it('collapsed, a rail click switches the icons to that area without an overlay', async () => {
      const user = userEvent.setup()
      collapsedAtStart()
      renderColumns()
      await user.click(railButton(/^Inventory/))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(within(compactColumn('Inventory')).getByRole('link', { name: 'Stock' })).toBeInTheDocument()
      expect(railButton(/^Inventory/)).toHaveAttribute('aria-pressed', 'true')
    })

    it('the expand button of the compact column opens the panel; Ctrl+B compacts it again', async () => {
      const user = userEvent.setup()
      collapsedAtStart()
      renderColumns()
      await user.click(within(compactColumn()).getByRole('button', { name: 'Expand panel' }))
      expect(screen.getByRole('heading', { name: 'Sales' })).toBeInTheDocument()
      expect(localStorage.getItem(RAIL_PANEL_STORAGE_KEY)).toBe('expanded')
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      expect(screen.queryByRole('heading', { name: 'Sales' })).not.toBeInTheDocument()
      expect(within(compactColumn()).getByRole('link', { name: 'Orders (5)' })).toBeInTheDocument()
    })
  })

  // ── State Management ───────────────────────────────────────────────────────

  describe('State Management', () => {
    it('footerStart as a function gets the collapsed state and follows the toggle', () => {
      const restore = onDesktop()
      try {
        renderRail({}, { footerStart: ({ collapsed }) => <span>{collapsed ? 'compact' : 'wide'}</span> })
        expect(footerStartBlock()).toHaveTextContent('wide')
        fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
        expect(footerStartBlock()).toHaveTextContent('compact')
      } finally {
        restore()
      }
    })

    it('below lg the footerStart function always gets collapsed: false', () => {
      collapsedAtStart()
      renderColumns({ footerStart: ({ collapsed }) => <span>{collapsed ? 'compact' : 'wide'}</span> })
      expect(footerStartBlock()).toHaveTextContent('wide')
    })

    it('the footer start block follows the columns: 328px open, 128px compact', () => {
      const { unmount } = renderColumns({ footerStart: <span>v1</span> })
      expect(footerStartBlock()).toHaveClass('lg:w-[328px]')
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      expect(footerStartBlock()).toHaveClass('lg:w-32')
      unmount()

      // the bar layout keeps 328px when collapsed
      collapsedAtStart()
      renderRail({}, { footerStart: <span>v1</span> })
      expect(footerStartBlock()).toHaveClass('lg:w-[328px]')
    })
  })

  // ── Accessibility ──────────────────────────────────────────────────────────

  describe('Accessibility', () => {
    it('has no axe violations, open and compact', async () => {
      const { container } = renderColumns({ footerStart: <span>v1</span> })
      expect(await axe(container)).toHaveNoViolations()
      fireEvent.keyDown(document, { key: 'b', ctrlKey: true })
      expect(await axe(container)).toHaveNoViolations()
    })

    it('the expand button names its shortcut and shows it in its tooltip', async () => {
      collapsedAtStart()
      renderColumns()
      const expand = within(compactColumn()).getByRole('button', { name: 'Expand panel' })
      expect(expand).toHaveAttribute('aria-keyshortcuts', 'Control+B')
      act(() => expand.focus())
      const tooltip = await screen.findByRole('tooltip')
      expect(tooltip).toHaveTextContent('Expand panel')
      expect(tooltip).toHaveTextContent('Ctrl+B')
    })

    it('an icon link shows its title in a tooltip on focus', async () => {
      collapsedAtStart()
      renderColumns()
      act(() => within(compactColumn()).getByRole('link', { name: 'Quotes (2)' }).focus())
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Quotes')
    })
  })
})
