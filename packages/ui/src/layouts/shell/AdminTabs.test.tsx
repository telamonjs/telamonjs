'use client'

import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import '../../test/ui-mocks'
import { AdminTabs } from './AdminTabs'
import type { TabItem } from '../content-tabs'

expect.extend(axeMatchers as unknown as Parameters<typeof expect.extend>[0])
declare module 'vitest' {
  interface Assertion extends AxeMatchers {}
}

// The tabs a generated detail hub passes: a string icon per tab (from tabs.ts), or none (an older tabs.ts)
const tabs: TabItem[] = [
  { value: 'data', label: 'Dados', icon: 'FileText', content: <div>Campos</div> },
  { value: 'visits', label: 'Visitas', icon: 'Home', content: <div>Lista de visitas</div> },
  { value: 'history', label: 'Histórico', content: <div>Linha do tempo</div> },
]

describe('AdminTabs', () => {
  describe('Rendering', () => {
    it('draws each tab with its string icon, resolved through the icon registry', () => {
      render(<AdminTabs tabs={tabs} />)
      expect(within(screen.getByTestId('content-tab-data')).getByTestId('icon-filetext')).toBeInTheDocument()
      expect(within(screen.getByTestId('content-tab-visits')).getByTestId('icon-home')).toBeInTheDocument()
    })

    it('a tab without an icon shows its label alone', () => {
      render(<AdminTabs tabs={tabs} />)
      const history = screen.getByTestId('content-tab-history')
      expect(history.querySelector('svg')).toBeNull()
      expect(history).toHaveTextContent('Histórico')
    })

    it('fills the remaining height by default', () => {
      const { container } = render(<AdminTabs tabs={tabs} />)
      expect(container.firstElementChild).toHaveClass('flex-1', 'min-h-0')
    })

    it('scrolls inside the tab panel, so the header and the tab strip stay put', () => {
      const { container } = render(<AdminTabs tabs={tabs} value='data' />)
      // jsdom does not apply the arbitrary variant: the class on the root is what reaches the panel
      expect(container.firstElementChild).toHaveClass('[&>div:last-child>div]:overflow-y-auto')
      expect(screen.getByRole('tabpanel').parentElement).toBe(container.firstElementChild?.lastElementChild)
    })
  })

  describe('Interactions', () => {
    it('reports the clicked tab, icon and all', async () => {
      const user = userEvent.setup()
      const seen: string[] = []
      render(<AdminTabs tabs={tabs} value='data' onValueChange={(v) => seen.push(v)} />)
      await user.click(screen.getByTestId('icon-home'))
      expect(seen).toEqual(['visits'])
    })
  })

  describe('Accessibility', () => {
    it('axe smoke: tabs with icons have no violations', async () => {
      const { container } = render(<AdminTabs tabs={tabs} value='data' />)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
