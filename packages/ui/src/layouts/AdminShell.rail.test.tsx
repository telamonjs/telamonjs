/**
 * AdminShell with the opt-in rail layout (`navigation={{ mode: 'rail' }}`).
 * Structure: Rendering, Interactions, State Management, Edge Cases, Accessibility.
 */
import React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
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
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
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
  return { ...view, rerenderRail: () => view.rerender(<AdminShell {...props} />) }
}

const rail = () => screen.getByRole('navigation', { name: 'Areas' })
const railButton = (name: RegExp) => within(rail()).getByRole('button', { name })

/** Radix registers its outside-pointer listener on the next tick after opening */
const nextTick = () => act(() => new Promise(resolve => setTimeout(resolve, 0)))

describe('AdminShell rail layout', () => {
  beforeEach(() => {
    mockPathname = '/admin/sales/orders'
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
      expect(await screen.findByText('Sales > Orders')).toBeInTheDocument()
      expect(screen.getByText('Inventory > Stock')).toBeInTheDocument()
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
