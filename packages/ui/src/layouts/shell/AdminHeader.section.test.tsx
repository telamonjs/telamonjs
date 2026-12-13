'use client'

import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import '../../test/ui-mocks'
import { AdminHeader } from './AdminHeader'
import { AdminTabs } from './AdminTabs'
import { AdminPortal } from './AdminPortal'
import { ShellPage } from './ShellPage'
import { SectionProvider } from './SectionProvider'

expect.extend(axeMatchers as unknown as Parameters<typeof expect.extend>[0])
declare module 'vitest' {
  interface Assertion extends AxeMatchers {}
}

function inTab(content: React.ReactNode) {
  return (
    <ShellPage>
      <AdminHeader title='Hub' icon='Home' />
      <AdminTabs
        tabs={[{ value: 'rules', label: 'Rules', icon: 'Percent', content }]}
        value='rules'
      />
    </ShellPage>
  )
}

describe('AdminHeader in a section', () => {
  describe('Rendering', () => {
    it('outside any section it keeps the full header', () => {
      render(<AdminHeader title='Rules' description='Price rules' icon='Percent' actions={<button>Add</button>} />)
      expect(screen.getByRole('heading', { level: 1, name: 'Rules' })).toBeInTheDocument()
      expect(screen.getByText('Price rules')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
    })

    it('inside an AdminTabs section it drops the title block and keeps the actions', () => {
      render(inTab(<AdminHeader title='Rules' description='Price rules' icon='Percent' actions={<button>Add</button>} />))
      // only the hub heading is left
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hub')
      expect(screen.queryByText('Price rules')).not.toBeInTheDocument()
      const panel = screen.getByRole('tabpanel')
      expect(within(panel).getByRole('button', { name: 'Add' })).toBeInTheDocument()
      expect(within(panel).queryByTestId('icon-percent')).toBeNull()
    })

    it('inside an AdminPortal section it drops the title block', () => {
      render(
        <AdminPortal
          tabs={[{ value: 'rules', label: 'Rules', content: <AdminHeader title='Rules page' actions={<button>Add</button>} /> }]}
          value='rules'
        />
      )
      expect(screen.queryByRole('heading', { name: 'Rules page' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
    })

    it('inside a SectionProvider (a page that is one section) it drops the title block', () => {
      render(
        <SectionProvider>
          <AdminHeader title='Rules page' description='Price rules' actions={<button>Add</button>} />
        </SectionProvider>
      )
      expect(screen.queryByRole('heading', { name: 'Rules page' })).not.toBeInTheDocument()
      expect(screen.queryByText('Price rules')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
    })

    it('a non-list page in a section shows only the actions, right-aligned in a slim row', () => {
      render(inTab(<AdminHeader title='Rules' actions={<button>Add</button>} />))
      const row = screen.getByRole('button', { name: 'Add' }).parentElement
      expect(row).toHaveClass('justify-end')
      // no fullscreen toggle: the hub header already has one
      expect(within(screen.getByRole('tabpanel')).queryByRole('button', { name: /fullscreen|tela cheia/i })).toBeNull()
    })
  })

  describe('Interactions', () => {
    it('the compact actions stay interactive', async () => {
      const user = userEvent.setup()
      const clicks: string[] = []
      render(inTab(<AdminHeader title='Rules' actions={<button onClick={() => clicks.push('add')}>Add</button>} />))
      await user.click(screen.getByRole('button', { name: 'Add' }))
      expect(clicks).toEqual(['add'])
    })
  })

  describe('State Management', () => {
    it("inSection='full' keeps the full header inside a section", () => {
      render(inTab(<AdminHeader title='Rules' description='Price rules' inSection='full' />))
      expect(screen.getByRole('heading', { level: 1, name: 'Rules' })).toBeInTheDocument()
      expect(screen.getByText('Price rules')).toBeInTheDocument()
    })

    it('nested: a page with its own inner tabs goes compact, and so does the content of the inner tabs', () => {
      const inner = (
        <ShellPage>
          <AdminHeader title='Customer' />
          <AdminTabs
            tabs={[{ value: 'orders', label: 'Orders', content: <AdminHeader title='Orders' actions={<button>New order</button>} /> }]}
            value='orders'
          />
        </ShellPage>
      )
      render(inTab(inner))
      expect(screen.getAllByRole('heading', { level: 1 }).map(h => h.textContent)).toEqual(['Hub'])
      // the inner tab strip sits right below the hub's: the compact header without actions draws nothing
      const outerPanel = screen.getAllByRole('tabpanel')[0]
      const innerShell = outerPanel.firstElementChild
      expect(innerShell?.firstElementChild).toContainElement(screen.getByTestId('content-tab-orders'))
      expect(screen.getByRole('button', { name: 'New order' })).toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('in a section with no actions it renders nothing', () => {
      render(inTab(<AdminHeader title='Rules' description='Price rules' />))
      expect(screen.getByRole('tabpanel')).toBeEmptyDOMElement()
    })

    it('the hub header itself (beside the tabs, not inside them) stays full', () => {
      render(inTab(<div>content</div>))
      expect(screen.getByRole('heading', { level: 1, name: 'Hub' })).toBeInTheDocument()
    })

    it('a tab description becomes the tab tooltip', () => {
      render(
        <AdminTabs
          tabs={[{ value: 'rules', label: 'Rules', description: 'Price rules by region', content: null }]}
        />
      )
      expect(screen.getByTestId('content-tab-rules')).toHaveAttribute('title', 'Price rules by region')
    })

    it('a portal item description becomes the rail tooltip', () => {
      render(
        <AdminPortal
          tabs={[{ value: 'rules', label: 'Rules', description: 'Price rules by region', content: null }]}
          value='rules'
        />
      )
      expect(screen.getByTestId('content-portal-item-rules')).toHaveAttribute('title', 'Price rules by region')
    })
  })

  describe('Accessibility', () => {
    it('axe: a hub with a compact section header has no violations', async () => {
      const { container } = render(inTab(<AdminHeader title='Rules' actions={<button>Add</button>} />))
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
