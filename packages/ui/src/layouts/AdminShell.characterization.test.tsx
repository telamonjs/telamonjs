/**
 * Characterization of the default AdminShell (no `navigation` prop).
 *
 * Pins the full rendered HTML of the shell with a representative set of props,
 * using the real ModernSidebar, breadcrumb and command palette. Opt-in layouts
 * (such as `navigation={{ mode: 'rail' }}`) must leave this snapshot
 * byte-identical: a diff here means an existing app would render differently.
 */
import React from 'react'
import { act, render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { AdminShell } from './AdminShell'
import type { MenuItem } from '../types/menu'
import type { CommandPaletteItem } from '../navigation/CommandPalette'

// Real markup, not the ui-mocks.tsx stand-ins
vi.unmock('../ui/button')
vi.unmock('../ui/badge')

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/sales/orders',
  useSearchParams: () => new URLSearchParams(''),
}))

const menuConfig: MenuItem[] = [
  { id: 'home', type: 'single', title: 'Home', href: '/admin', icon: 'Home' },
  { id: 'sep-1', type: 'separator' },
  {
    id: 'sales',
    type: 'group',
    title: 'Sales',
    icon: 'ShoppingCart',
    children: [
      { id: 'orders', type: 'single', title: 'Orders', href: '/admin/sales/orders', badge: '12' },
      { id: 'quotes', type: 'single', title: 'Quotes', href: '/admin/sales/quotes', isNew: true },
      { id: 'refunds', type: 'single', title: 'Refunds', href: '/admin/sales/refunds', permission: 'refunds.read' },
    ],
  },
  { id: 'sep-2', type: 'separator' },
  { id: 'inventory', type: 'single', title: 'Inventory', href: '/admin/inventory', icon: 'Package', badge: '3' },
  { id: 'audit', type: 'single', title: 'Audit', href: '/admin/audit', icon: 'Shield', permission: 'audit.read' },
]

const commandActions: CommandPaletteItem[] = [
  { id: 'sign-out', label: 'Sign out', type: 'action', onSelect: () => {} },
]

function renderShell() {
  return render(
    <AdminShell
      menuConfig={menuConfig}
      systemName='Acme'
      logoUrl='/logo.svg'
      compactLogoUrl='/logo-compact.svg'
      headerActions={<button type='button'>Notifications</button>}
      sidebarFooter={<span>v1.2.3</span>}
      commandActions={commandActions}
      can={perm => perm !== 'audit.read'}
      session={{ user: { name: 'Ada', email: 'ada@example.org', role: { name: 'Admin' } } }}
    >
      <h1>Orders</h1>
    </AdminShell>
  )
}

describe('AdminShell characterization (default layout)', () => {
  describe('Rendering', () => {
    it('renders the same HTML as before opt-in layouts existed', () => {
      renderShell()
      expect(document.body.innerHTML).toMatchSnapshot()
    })

    it('renders the same HTML with the command palette open', async () => {
      renderShell()
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true })
        )
      })
      await screen.findByPlaceholderText(/.+/)
      expect(document.body.innerHTML).toMatchSnapshot()
    })
  })
})
