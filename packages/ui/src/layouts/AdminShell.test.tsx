/**
 * AdminShell.test.tsx
 *
 * Test suite for the AdminShell canonical shell component.
 * Structure: Rendering, Interactions, State Management, Edge Cases, Accessibility.
 */
import React from 'react'
import { act, render, screen, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AdminShell } from './AdminShell'
import { PermissionsProvider } from '../providers/PermissionsProvider'
import { rawNeutralClasses } from '../test/theme-tokens'
import type { MenuItem } from '../types/menu'
import type { CommandPaletteItem } from '../navigation/CommandPalette'

// ─── Mocks ───────────────────────────────────────────────────────────────────

const routerPushSpy = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: routerPushSpy,
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/admin/dashboard',
  useSearchParams: () => new URLSearchParams(''),
}))

// ModernSidebar is a heavy component; mock its shell so tests focus on AdminShell logic
vi.mock('./ModernSidebar', () => ({
  ModernSidebar: ({
    menuConfig,
    systemName,
    compactLogoHeight,
    compactLogoMaxWidth,
    logoMaxWidth,
    logoClassName,
    footerContent,
  }: {
    menuConfig?: MenuItem[]
    systemName?: string
    compactLogoHeight?: number | string
    compactLogoMaxWidth?: number | string
    logoMaxWidth?: number | string
    logoClassName?: string
    footerContent?: React.ReactNode
  }) =>
    React.createElement(
      'nav',
      {
        'data-testid': 'modern-sidebar',
        'aria-label': systemName ?? 'sidebar',
        'data-compact-logo-height': compactLogoHeight,
        'data-compact-logo-max-width': compactLogoMaxWidth,
        'data-logo-max-width': logoMaxWidth,
        'data-logo-class-name': logoClassName,
      },
      [
        React.createElement('footer', { key: 'footer' }, footerContent),
        React.createElement(
          'ul',
          { key: 'menu' },
          (menuConfig ?? []).map(item =>
            item.type !== 'separator'
              ? React.createElement(
                  'li',
                  { key: item.id, 'data-testid': `menu-item-${item.id}` },
                  item.title
                )
              : null
          )
        ),
      ]
    ),
}))

// CommandPalette mock — captures items prop so we can inspect it
let capturedCommandItems: CommandPaletteItem[] = []
let capturedPlaceholder: unknown
vi.mock('../navigation/CommandPalette', () => ({
  CommandPalette: ({ items, placeholder }: { items: CommandPaletteItem[]; placeholder?: unknown }) => {
    capturedCommandItems = items
    capturedPlaceholder = placeholder
    return React.createElement(
      'div',
      { 'data-testid': 'command-palette' },
      items.map(i =>
        React.createElement(
          'span',
          { key: i.id, 'data-testid': `cp-item-${i.id}` },
          i.label
        )
      )
    )
  },
}))

// ResponsiveBreadcrumb mock — labels the current route ('/admin/dashboard')
// from the menu it receives, like the real breadcrumb does
vi.mock('../navigation/Breadcrumb', () => ({
  ResponsiveBreadcrumb: ({
    entityName,
    menuConfig,
  }: {
    entityName?: string
    menuConfig?: MenuItem[]
  }) => {
    const current = (menuConfig ?? [])
      .flatMap(item =>
        item.type === 'group' ? [item, ...item.children] : [item]
      )
      .find(
        item => item.type !== 'separator' && item.href === '/admin/dashboard'
      )
    return React.createElement(
      'nav',
      { 'data-testid': 'breadcrumb', 'aria-label': 'breadcrumb' },
      current
        ? React.createElement(
            'span',
            { key: 'current', 'data-testid': 'breadcrumb-current' },
            current.title as string
          )
        : null,
      entityName
        ? React.createElement(
            'span',
            { key: 'entity', 'data-testid': 'breadcrumb-entity' },
            entityName
          )
        : null
    )
  },
}))

// ─── Fixtures ────────────────────────────────────────────────────────────────

const singleItem: MenuItem = {
  id: 'dashboard',
  type: 'single',
  title: 'Dashboard',
  href: '/admin/dashboard',
  icon: 'LayoutDashboard',
}

const groupItem: MenuItem = {
  id: 'cadastro',
  type: 'group',
  title: 'Cadastro',
  icon: 'Folder',
  children: [
    {
      id: 'clientes',
      type: 'single',
      title: 'Clientes',
      href: '/admin/clientes',
    },
    {
      id: 'produtos',
      type: 'single',
      title: 'Produtos',
      href: '/admin/produtos',
    },
  ],
}

const separatorItem: MenuItem = { id: 'sep1', type: 'separator' }

const menuConfig: MenuItem[] = [singleItem, separatorItem, groupItem]

const defaultProps = {
  menuConfig,
  children: React.createElement(
    'main',
    { 'data-testid': 'page-content' },
    'Page Content'
  ),
}

// ─── Tests ───────────────────────────────────────────────────────────────────

/** Opens the lazy palette via the shell's Cmd+K listener and waits for the chunk. */
async function openPalette() {
  act(() => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true })
    )
  })
  await screen.findByTestId('command-palette')
}

describe('AdminShell', () => {
  beforeEach(() => {
    capturedCommandItems = []
    capturedPlaceholder = undefined
    vi.clearAllMocks()
  })

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders children inside the main content area', () => {
      render(React.createElement(AdminShell, defaultProps))
      expect(screen.getByTestId('page-content')).toBeInTheDocument()
      expect(screen.getByText('Page Content')).toBeInTheDocument()
    })

    it('renders the ModernSidebar with menuConfig', () => {
      render(React.createElement(AdminShell, defaultProps))
      expect(screen.getByTestId('modern-sidebar')).toBeInTheDocument()
      // Both menu items should appear (separator is skipped)
      expect(screen.getByTestId('menu-item-dashboard')).toBeInTheDocument()
      expect(screen.getByTestId('menu-item-cadastro')).toBeInTheDocument()
    })

    it('root is a positioned container, so absolute descendants (sr-only) stay inside its overflow', () => {
      const { container } = render(React.createElement(AdminShell, defaultProps))
      expect(container.firstElementChild).toHaveClass(
        'relative',
        'flex',
        'h-screen',
        'overflow-hidden'
      )
    })

    it('renders the ResponsiveBreadcrumb', () => {
      render(React.createElement(AdminShell, defaultProps))
      expect(screen.getByTestId('breadcrumb')).toBeInTheDocument()
    })

    it('loads the CommandPalette only after Cmd+K', async () => {
      render(React.createElement(AdminShell, defaultProps))
      expect(screen.queryByTestId('command-palette')).not.toBeInTheDocument()
      await openPalette()
      expect(screen.getByTestId('command-palette')).toBeInTheDocument()
    })

    it('passes systemName to the sidebar', () => {
      render(
        React.createElement(AdminShell, {
          ...defaultProps,
          systemName: 'Acme Assets',
        })
      )
      expect(screen.getByLabelText('Acme Assets')).toBeInTheDocument()
    })

    it('renders headerActions slot when provided', () => {
      const headerActions = React.createElement(
        'button',
        { 'data-testid': 'bell-btn' },
        'Bell'
      )
      render(
        React.createElement(AdminShell, { ...defaultProps, headerActions })
      )
      expect(screen.getByTestId('bell-btn')).toBeInTheDocument()
    })

    it('does not render the headerActions container when not provided', () => {
      render(React.createElement(AdminShell, defaultProps))
      // The action slot wrapper should not exist when headerActions is undefined
      expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    })
  })

  // ── CommandPalette population ──────────────────────────────────────────────

  describe('CommandPalette items', () => {
    it('flattens single menu items into navigation CommandPaletteItems', async () => {
      render(React.createElement(AdminShell, defaultProps))
      await openPalette()
      const dashboardItem = capturedCommandItems.find(i => i.id === 'dashboard')
      expect(dashboardItem).toBeDefined()
      expect(dashboardItem?.type).toBe('navigation')
      expect(dashboardItem?.href).toBe('/admin/dashboard')
    })

    it('flattens group children with "Group > Child" label', async () => {
      render(React.createElement(AdminShell, defaultProps))
      await openPalette()
      const clientesItem = capturedCommandItems.find(i => i.id === 'clientes')
      expect(clientesItem).toBeDefined()
      expect(clientesItem?.label).toBe('Cadastro > Clientes')
    })

    it('skips separator items', async () => {
      render(React.createElement(AdminShell, defaultProps))
      await openPalette()
      const separatorEntry = capturedCommandItems.find(i => i.id === 'sep1')
      expect(separatorEntry).toBeUndefined()
    })

    it('appends commandActions after navigation items', async () => {
      const logoutAction: CommandPaletteItem = {
        id: 'action-logout',
        label: 'Sair',
        type: 'action',
        onSelect: vi.fn(),
      }
      render(
        React.createElement(AdminShell, {
          ...defaultProps,
          commandActions: [logoutAction],
        })
      )
      await openPalette()
      const logoutEntry = capturedCommandItems.find(
        i => i.id === 'action-logout'
      )
      expect(logoutEntry).toBeDefined()
      expect(logoutEntry?.type).toBe('action')
    })

    it('commandPlaceholder reaches the palette (it defaults there when unset)', async () => {
      const { unmount } = render(
        React.createElement(AdminShell, { ...defaultProps, commandPlaceholder: 'Find a vehicle...' })
      )
      await openPalette()
      expect(capturedPlaceholder).toBe('Find a vehicle...')
      unmount()

      render(React.createElement(AdminShell, defaultProps))
      await openPalette()
      expect(capturedPlaceholder).toBeUndefined()
    })

    it("carries the item's shortcut and searches its description; a group with its own href is an item too", async () => {
      const menu: MenuItem[] = [
        {
          id: 'reports',
          type: 'single',
          title: 'Reports',
          description: 'Monthly totals',
          href: '/admin/reports',
          shortcut: 'Ctrl+R',
        },
        {
          id: 'fleet',
          type: 'group',
          title: 'Fleet',
          description: 'Vehicles and drivers',
          href: '/admin/fleet',
          shortcut: 'Ctrl+F',
          children: [
            { id: 'vehicles', type: 'single', title: 'Vehicles', href: '/admin/fleet/vehicles' },
          ],
        },
      ]
      render(<AdminShell menuConfig={menu}><div /></AdminShell>)
      await openPalette()
      const byId = (id: string) => capturedCommandItems.find(i => i.id === id)
      expect(byId('reports')).toMatchObject({
        shortcut: 'Ctrl+R',
        keywords: expect.arrayContaining(['Monthly totals']),
      })
      expect(byId('fleet')).toMatchObject({
        label: 'Fleet',
        href: '/admin/fleet',
        shortcut: 'Ctrl+F',
        keywords: expect.arrayContaining(['Vehicles and drivers', 'fleet']),
      })
      byId('fleet')?.onSelect?.()
      expect(routerPushSpy).toHaveBeenCalledWith('/admin/fleet')
      expect(byId('vehicles')?.label).toBe('Fleet > Vehicles')
    })

    it('sets onSelect that calls router.push with the item href', async () => {
      render(React.createElement(AdminShell, defaultProps))
      await openPalette()
      const dashboardItem = capturedCommandItems.find(i => i.id === 'dashboard')
      expect(dashboardItem?.onSelect).toBeDefined()
      dashboardItem?.onSelect?.()
      expect(routerPushSpy).toHaveBeenCalledWith('/admin/dashboard')
    })
  })

  // ── Permission filtering ───────────────────────────────────────────────────

  describe('Permission filtering (can)', () => {
    const guardedMenu: MenuItem[] = [
      { ...singleItem, permission: 'dashboard.view' },
      separatorItem,
      groupItem,
    ]

    it('hides a denied item from the sidebar and the command palette', async () => {
      render(
        <AdminShell menuConfig={guardedMenu} can={() => false}>
          <div />
        </AdminShell>
      )
      expect(
        screen.queryByTestId('menu-item-dashboard')
      ).not.toBeInTheDocument()
      expect(screen.getByTestId('menu-item-cadastro')).toBeInTheDocument()
      await openPalette()
      expect(capturedCommandItems.map(i => i.id)).toEqual([
        'clientes',
        'produtos',
      ])
    })

    it('keeps labeling the current route in the breadcrumb from the full menu', () => {
      render(
        <AdminShell menuConfig={guardedMenu} can={() => false}>
          <div />
        </AdminShell>
      )
      expect(screen.getByTestId('breadcrumb-current')).toHaveTextContent(
        'Dashboard'
      )
    })

    it('shows a granted item', () => {
      const can = vi.fn((p: string) => p === 'dashboard.view')
      render(
        <AdminShell menuConfig={guardedMenu} can={can}>
          <div />
        </AdminShell>
      )
      expect(screen.getByTestId('menu-item-dashboard')).toBeInTheDocument()
      expect(can).toHaveBeenCalledWith('dashboard.view')
    })

    it("falls back to the PermissionsProvider's `can`; its own `can` wins", () => {
      const { unmount } = render(
        <PermissionsProvider can={() => false}>
          <AdminShell menuConfig={guardedMenu}>
            <div />
          </AdminShell>
        </PermissionsProvider>
      )
      expect(screen.queryByTestId('menu-item-dashboard')).not.toBeInTheDocument()
      unmount()

      render(
        <PermissionsProvider can={() => false}>
          <AdminShell menuConfig={guardedMenu} can={() => true}>
            <div />
          </AdminShell>
        </PermissionsProvider>
      )
      expect(screen.getByTestId('menu-item-dashboard')).toBeInTheDocument()
    })

    it('can={() => true} skips client filtering of a menu the server already filtered', async () => {
      render(
        <PermissionsProvider can={() => false}>
          <AdminShell menuConfig={guardedMenu} can={() => true}>
            <div />
          </AdminShell>
        </PermissionsProvider>
      )
      expect(screen.getByTestId('menu-item-dashboard')).toBeInTheDocument()
      await openPalette()
      expect(capturedCommandItems.map(i => i.id)).toContain('dashboard')
    })

    it('shows every item when can is not set', () => {
      render(
        <AdminShell menuConfig={guardedMenu}>
          <div />
        </AdminShell>
      )
      expect(screen.getByTestId('menu-item-dashboard')).toBeInTheDocument()
    })
  })

  // ── Impersonation banner placement ─────────────────────────────────────────

  describe('Impersonation banner placement', () => {
    const impersonating = {
      ...defaultProps,
      showImpersonationBanner: true,
      session: { isImpersonating: true, user: { name: 'Ana' } },
    }

    it("defaults to 'content': the banner sits in the main column, above the header", () => {
      const { container } = render(React.createElement(AdminShell, impersonating))
      const root = container.firstElementChild as HTMLElement
      const banner = screen.getByTestId('impersonation-banner')
      expect(banner.nextElementSibling).toBe(container.querySelector('header'))
      expect(root).not.toHaveClass('flex-col')
      expect(screen.getByTestId('modern-sidebar').parentElement).toBe(root)
    })

    it("'top' renders the banner full width above the sidebar and the main column", () => {
      const { container } = render(
        React.createElement(AdminShell, {
          ...impersonating,
          impersonationBannerPlacement: 'top',
        })
      )
      const root = container.firstElementChild as HTMLElement
      expect(root).toHaveClass('relative', 'flex', 'flex-col', 'h-screen', 'overflow-hidden')
      expect(root.firstElementChild).toBe(screen.getByTestId('impersonation-banner'))
      const row = screen.getByTestId('modern-sidebar').parentElement as HTMLElement
      expect(row.parentElement).toBe(root)
      expect(row).toHaveClass('flex', 'min-h-0', 'flex-1', 'overflow-hidden')
      expect(row).toContainElement(container.querySelector('main'))
    })

    it("'top' without the banner keeps the sidebar and column in the row", () => {
      render(
        React.createElement(AdminShell, {
          ...defaultProps,
          impersonationBannerPlacement: 'top',
        })
      )
      expect(screen.queryByTestId('impersonation-banner')).not.toBeInTheDocument()
      expect(screen.getByText('Page Content')).toBeInTheDocument()
    })
  })

  // ── Breadcrumb passthrough ─────────────────────────────────────────────────

  describe('Breadcrumb', () => {
    it('passes entityName to the breadcrumb via breadcrumbProps', () => {
      render(
        React.createElement(AdminShell, {
          ...defaultProps,
          breadcrumbProps: { entityName: 'Produto #42' },
        })
      )
      expect(screen.getByTestId('breadcrumb-entity')).toHaveTextContent(
        'Produto #42'
      )
    })
  })

  // ── Edge Cases ─────────────────────────────────────────────────────────────

  describe('Edge Cases', () => {
    it('renders with an empty menuConfig without crashing', async () => {
      render(
        React.createElement(AdminShell, {
          menuConfig: [],
          children: React.createElement('span', {}, 'ok'),
        })
      )
      await openPalette()
      expect(screen.getByText('ok')).toBeInTheDocument()
      expect(capturedCommandItems).toHaveLength(0)
    })

    it('renders with undefined commandActions without crashing', () => {
      render(React.createElement(AdminShell, defaultProps))
      // No assertion needed — just must not throw
      expect(screen.getByTestId('page-content')).toBeInTheDocument()
    })

    it('applies contentClassName to the scrollable main element', () => {
      const { container } = render(
        React.createElement(AdminShell, {
          ...defaultProps,
          contentClassName: 'test-content-class',
        })
      )
      const main = container.querySelector('main')
      expect(main).toHaveClass('test-content-class')
    })

    it('applies innerClassName to the div wrapping children inside <main>', () => {
      const { container } = render(
        React.createElement(AdminShell, {
          ...defaultProps,
          contentClassName: 'on-main',
          innerClassName: 'on-inner',
        })
      )
      const main = container.querySelector('main') as HTMLElement
      const inner = screen.getByTestId('page-content').parentElement
      expect(inner?.parentElement).toBe(main)
      expect(inner).toHaveClass('on-inner', 'flex-1')
      expect(inner).not.toHaveClass('on-main')
      expect(main).not.toHaveClass('on-inner')
    })

    it('renders afterContent after <main>, inside the main column', () => {
      const { container } = render(
        React.createElement(AdminShell, {
          ...defaultProps,
          afterContent: React.createElement('aside', { 'data-testid': 'peek-host' }),
        })
      )
      const main = container.querySelector('main') as HTMLElement
      expect(main.nextElementSibling).toBe(screen.getByTestId('peek-host'))
      expect(main).not.toContainElement(screen.getByTestId('peek-host'))
    })
  })

  // ── Theme ──────────────────────────────────────────────────────────────────

  describe('Theme', () => {
    it('shell chrome (content column, header) uses theme tokens, no raw neutral palette classes', () => {
      const { container } = render(
        React.createElement(AdminShell, defaultProps)
      )
      expect(rawNeutralClasses(container)).toEqual([])
      expect(container.querySelector('header')).toHaveClass('border-border/60')
    })

    it('does not render the theme toggle by default', () => {
      render(React.createElement(AdminShell, defaultProps))
      expect(
        screen.queryByRole('button', { name: 'Alternar tema' })
      ).not.toBeInTheDocument()
    })

    it('renders the theme toggle in the header when themeToggle is set', () => {
      const { container } = render(
        React.createElement(AdminShell, { ...defaultProps, themeToggle: true })
      )
      const toggle = screen.getByRole('button', { name: 'Alternar tema' })
      expect(container.querySelector('header')).toContainElement(toggle)
    })

    it("themeToggle='menu' renders the Light / Dark / System menu in the header", () => {
      const { container } = render(
        React.createElement(AdminShell, { ...defaultProps, themeToggle: 'menu' })
      )
      const header = container.querySelector('header') as HTMLElement
      expect(within(header).getByText('Sistema')).toBeInTheDocument()
    })
  })

  // ── Accessibility ──────────────────────────────────────────────────────────

  describe('Accessibility', () => {
    it('has a landmark breadcrumb with aria-label', () => {
      render(React.createElement(AdminShell, defaultProps))
      expect(
        screen.getByRole('navigation', { name: 'breadcrumb' })
      ).toBeInTheDocument()
    })

    it('has a sticky <header> element', () => {
      const { container } = render(
        React.createElement(AdminShell, defaultProps)
      )
      expect(container.querySelector('header')).toBeInTheDocument()
    })

    it('has a <main> element wrapping children', () => {
      const { container } = render(
        React.createElement(AdminShell, defaultProps)
      )
      expect(container.querySelector('main')).toBeInTheDocument()
    })

    it('repassa compactLogoHeight/compactLogoMaxWidth/logoMaxWidth ao ModernSidebar', () => {
      render(
        <AdminShell
          menuConfig={[]}
          compactLogoHeight={28}
          compactLogoMaxWidth={40}
          logoMaxWidth={160}
        >
          <div />
        </AdminShell>
      )
      const nav = screen.getByTestId('modern-sidebar')
      expect(nav).toHaveAttribute('data-compact-logo-height', '28')
      expect(nav).toHaveAttribute('data-compact-logo-max-width', '40')
      expect(nav).toHaveAttribute('data-logo-max-width', '160')
    })

    it('passes sidebarFooter and logoClassName to ModernSidebar', () => {
      render(
        <AdminShell menuConfig={[]} logoClassName='rounded' sidebarFooter={<span>v1.2.3</span>}>
          <div />
        </AdminShell>
      )
      const nav = screen.getByTestId('modern-sidebar')
      expect(nav).toHaveAttribute('data-logo-class-name', 'rounded')
      expect(within(nav).getByText('v1.2.3')).toBeInTheDocument()
    })
  })
})
