/**
 * useActiveNavigation(): the rail layout's active area and item, provided by RailShell.
 */
import { act, render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { AdminShell } from '../AdminShell'
import type { AdminNavigation } from './areas'
import { useActiveNavigation } from './active-navigation'
import { withAppMessages } from '../../test/intl'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/badge')

let mockPathname = '/admin/sales/orders'
let mockSearch = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(mockSearch),
}))

const navigation: AdminNavigation = {
  mode: 'rail',
  areas: [
    {
      id: 'sales',
      title: 'Sales',
      icon: 'ShoppingCart',
      items: [
        { id: 'orders', type: 'single', title: 'Orders', href: '/admin/sales/orders' },
        { id: 'hub-a', type: 'single', title: 'Hub A', href: '/admin/sales/hub?tab=a' },
        { id: 'hub-b', type: 'single', title: 'Hub B', href: '/admin/sales/hub?tab=b' },
      ],
    },
    {
      id: 'inventory',
      title: 'Inventory',
      icon: 'Package',
      items: [{ id: 'stock', type: 'single', title: 'Stock', href: '/admin/inventory' }],
    },
  ],
}

function Probe({ id }: { id: string }) {
  const active = useActiveNavigation()
  return <output data-testid={id}>{JSON.stringify(active)}</output>
}

const wrapper = withAppMessages({})
const read = (id: string) => JSON.parse(screen.getByTestId(id).textContent ?? 'null') as unknown

beforeEach(() => {
  mockPathname = '/admin/sales/orders'
  mockSearch = ''
})

describe('useActiveNavigation', () => {
  describe('Rendering', () => {
    it('gives the rail’s active area and item to the content and to headerActions', () => {
      render(
        <AdminShell navigation={navigation} headerActions={<Probe id='header' />}>
          <Probe id='content' />
        </AdminShell>,
        { wrapper }
      )
      expect(read('content')).toEqual({ areaId: 'sales', href: '/admin/sales/orders' })
      expect(read('header')).toEqual({ areaId: 'sales', href: '/admin/sales/orders' })
    })
  })

  describe('Interactions', () => {
    it('does not follow an area merely picked in the panel', () => {
      render(
        <AdminShell navigation={navigation}>
          <Probe id='content' />
        </AdminShell>,
        { wrapper }
      )
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', key: '2', altKey: true, bubbles: true }))
      })
      expect(read('content')).toEqual({ areaId: 'sales', href: '/admin/sales/orders' })
    })
  })

  describe('State Management', () => {
    it('follows the route, the query included', () => {
      mockPathname = '/admin/sales/hub'
      mockSearch = 'tab=b'
      render(
        <AdminShell navigation={navigation}>
          <Probe id='content' />
        </AdminShell>,
        { wrapper }
      )
      expect(read('content')).toEqual({ areaId: 'sales', href: '/admin/sales/hub?tab=b' })
    })

    it('respects navigation.activeHref and activeAreaId', () => {
      const { rerender } = render(
        <AdminShell navigation={{ ...navigation, activeHref: '/admin/inventory' }}>
          <Probe id='content' />
        </AdminShell>,
        { wrapper }
      )
      expect(read('content')).toEqual({ areaId: 'inventory', href: '/admin/inventory' })
      rerender(
        <AdminShell navigation={{ ...navigation, activeAreaId: 'inventory' }}>
          <Probe id='content' />
        </AdminShell>
      )
      expect(read('content')).toEqual({ areaId: 'inventory', href: '/admin/sales/orders' })
    })
  })

  describe('Edge Cases', () => {
    it('returns {} in the default (sidebar) layout', () => {
      render(
        <AdminShell menuConfig={[{ id: 'orders', type: 'single', title: 'Orders', href: '/admin/sales/orders' }]}>
          <Probe id='content' />
        </AdminShell>,
        { wrapper }
      )
      expect(read('content')).toEqual({})
    })

    it('returns {} outside AdminShell', () => {
      render(<Probe id='alone' />, { wrapper })
      expect(read('alone')).toEqual({})
    })

    it('returns no ids when the route matches no item', () => {
      mockPathname = '/admin/elsewhere'
      render(
        <AdminShell navigation={navigation}>
          <Probe id='content' />
        </AdminShell>,
        { wrapper }
      )
      expect(read('content')).toEqual({})
    })
  })

  describe('Accessibility', () => {
    it('adds no markup: the rail shell stays free of axe violations', async () => {
      const { container } = render(
        <AdminShell navigation={navigation}>
          <Probe id='content' />
        </AdminShell>,
        { wrapper }
      )
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
