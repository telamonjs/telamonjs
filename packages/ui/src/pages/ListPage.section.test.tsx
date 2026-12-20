import React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import { AdminHeader } from '../layouts/shell/AdminHeader'
import { AdminTabs } from '../layouts/shell/AdminTabs'
import type { CrudConfig } from '../types/crud'
import { AdminHeaderDefaultsProvider } from '../providers/AdminHeaderDefaultsProvider'
import { chromeBands, expectChrome, expectSingleBorder } from '../test/page-chrome'

expect.extend(axeMatchers as unknown as Parameters<typeof expect.extend>[0])
declare module 'vitest' {
  interface Assertion extends AxeMatchers {}
}

// Avoid loading @telamonjs/logger (published dist breaks Node ESM resolution)
vi.mock('../utils/logger', () => {
  const noop = () => undefined
  const mockLogger: Record<string, unknown> = {
    debug: noop,
    info: noop,
    warn: noop,
    error: noop,
    fatal: noop,
  }
  mockLogger.child = () => mockLogger
  mockLogger.withUser = () => mockLogger
  return {
    logger: mockLogger,
    withComponent: () => mockLogger,
    withUser: () => mockLogger,
    withRoute: () => mockLogger,
    log: mockLogger,
  }
})

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/rules',
  useSearchParams: () => new URLSearchParams(),
}))

interface Rule {
  id: string
  name: string
}

let seq = 0
function makeConfig(infiniteScroll: boolean): CrudConfig<Rule> {
  seq += 1
  return {
    module: { name: 'rules', title: 'Rules', route: `/admin/rules-section-${seq}` },
    list: {
      columns: [{ accessorKey: 'name', header: 'Name' }],
      infiniteScroll,
    },
    query: {
      queryKey: [`rules-section-${seq}`],
      queryFn: vi.fn().mockResolvedValue({ data: [], total: 0, page: 1, totalPages: 0 }),
    },
    mutations: {},
  }
}

function List({
  infiniteScroll = true,
  embedded = false,
  inSection,
  onAdd = () => undefined,
}: {
  infiniteScroll?: boolean
  embedded?: boolean
  inSection?: 'compact' | 'full'
  onAdd?: () => void
}) {
  return (
    <ListPage<Rule>
      config={makeConfig(infiniteScroll)}
      embedded={embedded}
      header={
        <AdminHeader
          title='Price rules'
          description='Rules by region'
          icon='Percent'
          inSection={inSection}
          actions={<button onClick={onAdd}>New rule</button>}
        />
      }
    />
  )
}

function renderIn(list: React.ReactNode, { section = true } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const content = section ? (
    <AdminTabs tabs={[{ value: 'rules', label: 'Price rules', content: list }]} value='rules' />
  ) : (
    list
  )
  return render(<QueryClientProvider client={queryClient}>{content}</QueryClientProvider>)
}

describe('ListPage in a section', () => {
  describe('Rendering', () => {
    it('infinite: the header title block is gone and the actions sit in the toolbar slot', async () => {
      renderIn(<List />)
      const button = await screen.findByRole('button', { name: 'New rule' })
      expect(button.closest('[data-testid="list-toolbar-slot"]')).not.toBeNull()
      expect(screen.queryByRole('heading', { name: 'Price rules' })).not.toBeInTheDocument()
      expect(screen.queryByText('Rules by region')).not.toBeInTheDocument()
      // one single row: the header wrapper is left empty
      expect(screen.getByTestId('list-page-header')).toBeEmptyDOMElement()
    })

    it('embedded paginated: the actions sit in the ListPage toolbar slot', async () => {
      renderIn(<List infiniteScroll={false} embedded />)
      const button = await screen.findByRole('button', { name: 'New rule' })
      expect(button.closest('[data-testid="list-toolbar-slot"]')).not.toBeNull()
    })

    it('standalone paginated: the actions sit in the DataTable toolbar slot', async () => {
      renderIn(<List infiniteScroll={false} />)
      const button = await screen.findByRole('button', { name: 'New rule' })
      const slot = button.closest('[data-testid="list-toolbar-slot"]')
      expect(slot).not.toBeNull()
      // beside the DataTable's own refresh button
      expect(within(slot?.parentElement as HTMLElement).getByTestId('toolbar-refresh')).toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('the portaled action still runs its handler', async () => {
      const user = userEvent.setup()
      const onAdd = vi.fn()
      renderIn(<List onAdd={onAdd} />)
      await user.click(await screen.findByRole('button', { name: 'New rule' }))
      expect(onAdd).toHaveBeenCalledTimes(1)
    })
  })

  describe('State Management', () => {
    it("inSection='full' keeps the full header above the toolbar", async () => {
      renderIn(<List inSection='full' />)
      expect(await screen.findByRole('heading', { name: 'Price rules' })).toBeInTheDocument()
      expect(screen.getByTestId('list-page-header')).toContainElement(screen.getByRole('button', { name: 'New rule' }))
    })
  })

  describe('Edge Cases', () => {
    it('outside a section nothing changes: full header, no toolbar slot', async () => {
      renderIn(<List />, { section: false })
      expect(await screen.findByRole('heading', { name: 'Price rules' })).toBeInTheDocument()
      expect(screen.getByTestId('list-page-header')).toContainElement(screen.getByRole('button', { name: 'New rule' }))
      expect(screen.queryByTestId('list-toolbar-slot')).not.toBeInTheDocument()
    })

    it('infinite: the slot sits beside the counter and refresh, not a second row', async () => {
      renderIn(<List />)
      const slot = (await screen.findByRole('button', { name: 'New rule' })).closest('[data-testid="list-toolbar-slot"]')
      expect(slot).toHaveClass('contents')
      expect(within(slot?.parentElement as HTMLElement).getByRole('button', { name: /atualizar|refresh/i })).toBeInTheDocument()
    })
  })

  describe('Page chrome', () => {
    it('outside a section: the header, then the toolbar, one bottom border each', async () => {
      renderIn(<List />, { section: false })
      await screen.findByRole('heading', { name: 'Price rules' })
      const bands = chromeBands()
      expect(bands.map(b => b.dataset.slot)).toEqual(['page-header', 'page-toolbar'])
      bands.forEach(expectSingleBorder)
      bands.forEach(expectChrome)
    })

    it('in a section (compact header): the tab strip, then the toolbar; no empty header band', async () => {
      renderIn(<List />)
      await screen.findByRole('button', { name: 'New rule' })
      const bands = chromeBands()
      expect(bands.map(b => b.dataset.slot)).toEqual(['page-tabs', 'page-toolbar'])
      bands.forEach(expectSingleBorder)
    })
  })

  describe('AdminHeaderDefaultsProvider', () => {
    const withPin = (ui: React.ReactNode) => (
      <AdminHeaderDefaultsProvider titleAddon={() => <button>Pin</button>}>{ui}</AdminHeaderDefaultsProvider>
    )

    it('a standalone ListPage header is the page header: it gets the addon', async () => {
      renderIn(withPin(<List />), { section: false })
      await screen.findByRole('heading', { name: 'Price rules' })
      expect(screen.getAllByRole('button', { name: 'Pin' })).toHaveLength(1)
    })

    it('an embedded ListPage header is nested: no addon', async () => {
      renderIn(withPin(<List embedded inSection='full' />), { section: false })
      await screen.findByRole('heading', { name: 'Price rules' })
      expect(screen.queryByRole('button', { name: 'Pin' })).not.toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('axe: a list section with its actions in the toolbar has no violations', async () => {
      const { container } = renderIn(<List />)
      await screen.findByRole('button', { name: 'New rule' })
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
