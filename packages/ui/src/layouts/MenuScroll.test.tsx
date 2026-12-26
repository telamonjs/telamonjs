/** The menus bring the active item into view: both layouts of the shell, on a faked geometry. */
import { act, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminShell } from './AdminShell'
import { RAIL_PANEL_STORAGE_KEY, type AdminNavigation } from './rail/areas'
import type { MenuItem } from '../types/menu'

vi.unmock('../ui/button')
vi.unmock('../ui/badge')
let pathname = '/admin'
let search = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
}))

// Every item is 40px high in a box of 200px: five fit
const BOX = 200
const ROW = 40
const isBox = (el: Element) => el.classList.contains('overflow-y-auto')
const scrollIntoView = vi.fn()
beforeEach(() => {
  pathname = '/admin'
  search = ''
  localStorage.clear()
  Element.prototype.scrollIntoView = scrollIntoView
  const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return isBox(this) ? BOX : 0
  })
  const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const box = this.closest('.overflow-y-auto')
    const index = box && box !== this ? [...box.querySelectorAll('a, button')].indexOf(this) : -1
    return new DOMRect(0, index < 0 ? 100 : 100 + index * ROW - box!.scrollTop, 200, index < 0 ? BOX : ROW)
  })
  return () => {
    height.mockRestore()
    rect.mockRestore()
    scrollIntoView.mockClear()
  }
})

const items = (area: string, count = 30): MenuItem[] =>
  Array.from({ length: count }, (_, n) => ({
    id: `${area}-${n}`, type: 'single', title: `${area} ${n}`, href: `/admin/${area}/${n}`,
  }))
const rail = (layout?: 'columns'): AdminNavigation => ({
  mode: 'rail',
  layout,
  areas: [
    { id: 'sales', title: 'Sales', icon: 'ShoppingCart', items: items('sales') },
    { id: 'stock', title: 'Stock', icon: 'Package', items: items('stock') },
  ],
})
const client = new QueryClient()
const shell = (navigation?: AdminNavigation, menuConfig: MenuItem[] = []) => (
  <QueryClientProvider client={client}>
    <AdminShell menuConfig={menuConfig} navigation={navigation} logoUrl='/logo.svg' paletteEnabled={false}>page</AdminShell>
  </QueryClientProvider>
)
/** Item n in the middle of the box */
const middle = (n: number) => n * ROW - (BOX - ROW) / 2

describe('MenuScroll', () => {
  it.each([
    ['the area panel', undefined, false],
    ['the compact column', 'columns', true],
  ] as const)('%s opens on the active item', (_name, layout, collapsed) => {
    if (collapsed) localStorage.setItem(RAIL_PANEL_STORAGE_KEY, 'collapsed')
    pathname = '/admin/sales/20'
    render(shell(rail(layout)))
    expect(screen.getByRole('link', { name: 'sales 20' }).closest('nav')!.scrollTop).toBe(middle(20))
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('the overlaid panel and the drawer, which open later, too', async () => {
    localStorage.setItem(RAIL_PANEL_STORAGE_KEY, 'collapsed')
    pathname = '/admin/sales/20'
    render(shell(rail()))
    fireEvent.click(screen.getByTestId('rail-area-sales'))
    expect(screen.getByRole('link', { name: 'sales 20' }).closest('nav')!.scrollTop).toBe(middle(20))
    fireEvent.click(screen.getByTestId('rail-area-sales'))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }))
    expect(screen.getByRole('link', { name: 'sales 20' }).closest('nav')!.scrollTop).toBe(middle(20))
  })

  it('does nothing when the item is in sight, or none is active', () => {
    pathname = '/admin/sales/4'
    const { rerender } = render(shell(rail()))
    const nav = screen.getByRole('link', { name: 'sales 4' }).closest('nav')!
    expect(nav.scrollTop).toBe(0)
    pathname = '/admin/other'
    rerender(shell(rail()))
    expect(nav.scrollTop).toBe(0)
  })

  it('follows the route, not the query, and leaves the menu where the person took it', () => {
    pathname = '/admin/sales/20'
    const { rerender } = render(shell(rail()))
    const nav = screen.getByRole('link', { name: 'sales 20' }).closest('nav')!
    nav.scrollTop = 0
    search = 'sort=code'
    rerender(shell(rail()))
    expect(nav.scrollTop).toBe(0)
    pathname = '/admin/sales/25'
    rerender(shell(rail()))
    expect(nav.scrollTop).toBe(middle(25))
  })

  it('does not move for the item the person clicked, even half out of sight', () => {
    const { rerender } = render(shell(rail()))
    const nav = screen.getByRole('link', { name: 'sales 5' }).closest('nav')!
    nav.scrollTop = 20
    fireEvent.click(screen.getByRole('link', { name: 'sales 5' }))
    pathname = '/admin/sales/5'
    rerender(shell(rail()))
    expect(nav.scrollTop).toBe(20)
    pathname = '/admin/sales/20'
    rerender(shell(rail()))
    expect(nav.scrollTop).toBe(middle(20))
  })

  it('does not move while the person is scrolling', () => {
    const { rerender } = render(shell(rail()))
    const nav = screen.getByRole('link', { name: 'sales 0' }).closest('nav')!
    nav.scrollTop = 60
    fireEvent.scroll(nav)
    pathname = '/admin/sales/20'
    rerender(shell(rail()))
    expect(nav.scrollTop).toBe(60)
  })

  it('comes back to the active item with its area', () => {
    pathname = '/admin/sales/20'
    render(shell(rail()))
    fireEvent.click(screen.getByTestId('rail-area-stock'))
    const nav = screen.getByRole('link', { name: 'stock 0' }).closest('nav')!
    nav.scrollTop = 0
    fireEvent.click(screen.getByTestId('rail-area-sales'))
    expect(nav.scrollTop).toBe(middle(20))
  })

  it('the classic menu and its phone drawer', async () => {
    pathname = '/admin/sales/20'
    render(shell(undefined, items('sales')))
    expect(screen.getByTestId('menu-item-sales-20').closest('.overflow-y-auto')!.scrollTop).toBe(middle(20))
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' })))
    const both = screen.getAllByTestId('menu-item-sales-20')
    expect(both).toHaveLength(2)
    for (const item of both) expect(item.closest('.overflow-y-auto')!.scrollTop).toBe(middle(20))
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Fechar menu' })))
  })

  it('the classic menu goes to the group that holds the page', () => {
    pathname = '/admin/deep/2'
    const group: MenuItem = { id: 'deep', type: 'group', title: 'Deep', children: items('deep', 3) as never }
    render(shell(undefined, [...items('sales'), group]))
    expect(screen.getByTestId('menu-section-deep').closest('.overflow-y-auto')!.scrollTop).toBe(middle(30))
  })
})
