import React from 'react'
import { render, screen, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { axe } from 'vitest-axe'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import { AdminTabs } from '../layouts/shell/AdminTabs'
import { AdminHeaderDefaultsProvider } from '../providers/AdminHeaderDefaultsProvider'
import type { CrudConfig, ToolbarConfig } from '../types/crud'
import type { ListPageProps } from './list-page/types'
import { chromeBands, expectSingleBorder } from '../test/page-chrome'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))

interface Order {
  id: string
  code: string
}

let seq = 0
function page(toolbar: ToolbarConfig, props: Partial<ListPageProps<Order>> = {}) {
  seq += 1
  const config: CrudConfig<Order> = {
    module: { name: 'orders', title: 'Orders', route: `/admin/orders-title-${seq}` },
    list: { title: '', description: '', columns: [{ accessorKey: 'code', header: 'Code' }], toolbar },
    form: { sections: [], validation: undefined as never },
    query: {
      queryKey: ['orders-title', seq],
      queryFn: async () => ({ data: [{ id: '1', code: 'A-1' }], total: 1, page: 1, pageSize: 10, totalPages: 1 }),
    },
    mutations: {},
  }
  return <ListPage config={config} {...props} />
}

const show = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
    </QueryClientProvider>
  )

const desktopWidth = window.innerWidth
const setWidth = (width: number) =>
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width })
beforeEach(() => setWidth(1440))
afterEach(() => setWidth(desktopWidth))

describe('ListPage toolbar.title', () => {
  describe('Rendering', () => {
    it('is the h1 of the page, in the row of the search, with the icon and the addon', () => {
      show(page({ title: 'Work orders', icon: 'FileText', titleAddon: <button>Pin</button> }))

      const heading = screen.getByRole('heading', { level: 1, name: 'Work orders' })
      // a cut title is still readable
      expect(heading).toHaveAttribute('title', 'Work orders')
      const bands = chromeBands()
      expect(bands).toHaveLength(1)
      expectSingleBorder(bands[0])
      expect(bands[0]).toContainElement(heading)
      expect(within(bands[0]).getByRole('textbox')).toBeInTheDocument()
      const order = heading.compareDocumentPosition(screen.getByRole('button', { name: 'Pin' }))
      expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(heading.previousElementSibling?.querySelector('svg')).toBeInTheDocument()
    })

    it('draws no heading without a title', () => {
      show(page({ icon: 'FileText' }))
      expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    })

    it('shows the title addon of the app, as a page header does', () => {
      const titleAddon = vi.fn(({ title }: { title: string }) => <button>Pin {title}</button>)
      show(
        <AdminHeaderDefaultsProvider titleAddon={titleAddon}>{page({ title: 'Orders' })}</AdminHeaderDefaultsProvider>
      )
      expect(screen.getByRole('button', { name: 'Pin Orders' })).toBeInTheDocument()
      expect(titleAddon).toHaveBeenCalledWith({ title: 'Orders', density: 'compact', nested: false })
    })

    it('puts toolbarEnd last in the row', () => {
      show(page({ title: 'Orders' }, { toolbarEnd: <button>Maximize</button> }))
      const buttons = within(chromeBands()[0]).getAllByRole('button')
      expect(buttons.at(-1)).toHaveAccessibleName('Maximize')
    })
  })

  describe('State Management', () => {
    it('is an h2 in an embedded list, without the addon of the page', () => {
      show(
        <AdminHeaderDefaultsProvider titleAddon={() => <button>Pin</button>}>
          {page({ title: 'Orders' }, { embedded: true })}
        </AdminHeaderDefaultsProvider>
      )
      expect(screen.getByRole('heading', { level: 2, name: 'Orders' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Pin' })).not.toBeInTheDocument()
    })

    it('goes away in a section, where the tab names the list', () => {
      show(
        <AdminTabs
          value='orders'
          tabs={[{ value: 'orders', label: 'Orders', content: page({ title: 'All the orders', icon: 'FileText' }) }]}
        />
      )
      expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('on a phone: the title on a line of its own, above the search, and toolbarEnd last', async () => {
      setWidth(390)
      show(page({ title: 'Orders' }, { toolbarEnd: <button>Maximize</button> }))
      const heading = await screen.findByRole('heading', { level: 1, name: 'Orders' })
      const band = chromeBands()[0]
      expect(band.firstElementChild).toContainElement(heading)
      expect(band.firstElementChild).not.toContainElement(within(band).getByRole('textbox'))
      expect(within(band).getAllByRole('button').at(-1)).toHaveAccessibleName('Maximize')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = show(page({ title: 'Orders', icon: 'FileText', titleAddon: <button>Pin</button> }))
      await screen.findByText('1 de 1 item')
      expect((await axe(container)).violations).toEqual([])
    })
  })
})
