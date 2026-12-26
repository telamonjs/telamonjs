import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { ModernSidebar } from './ModernSidebar'
import { useMenuStore } from '../stores/menu-store'
import type { MenuItem } from '../types/menu'

expect.extend(axeMatchers)
vi.unmock('../ui/button')
vi.unmock('../ui/badge')

let pathname = '/admin'
vi.mock('next/navigation', () => ({ usePathname: () => pathname, useRouter: () => ({ push: vi.fn() }) }))

const item = (id: string, href: string) => ({ id, type: 'single' as const, title: id, href })
const menu: MenuItem[] = [
  item('home', '/admin'),
  item('customers', '/customers'),
  { id: 'sales', type: 'group', title: 'sales', children: [item('orders', '/orders'), item('quotes', '/quotes')] },
  { id: 'archive', type: 'group', title: 'archive', href: '/archive', children: [
    item('old', '/orders-old'),
  ] },
]
const at = (path: string) => {
  pathname = path
  const { container } = render(<ModernSidebar menuConfig={menu} />)
  const current = [...container.querySelectorAll('[aria-current]')].map(el => [el.getAttribute('data-testid'), el.getAttribute('aria-current')])
  return { container, current }
}

describe('ModernSidebar: where the user is', () => {
  beforeEach(() => useMenuStore.setState({ menuStack: [] }))

  it.each([
    ['/customers', 'menu-item-customers', 'page'],
    ['/customers/7', 'menu-item-customers', 'page'],
    ['/orders/7', 'menu-section-sales', 'true'],
    ['/orders-old', 'menu-section-archive', 'true'],
    ['/archive/1', 'menu-section-archive', 'true'],
  ])('%s: only %s is the current one', (path, testId, value) => {
    expect(at(path).current).toEqual([[testId, value]])
  })

  it('an address that only starts like the one of a section is not in it', () => {
    expect(at('/archived').current).toEqual([])
    expect(screen.getByTestId('menu-section-archive')).not.toHaveAttribute('data-active')
  })

  it('has no accessibility violation', async () => {
    expect(await axe(at('/orders/7').container)).toHaveNoViolations()
  })
})
