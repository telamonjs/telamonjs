/**
 * ContentTabs (default variant, custom buttons) and AdminTabs expose the WAI-ARIA
 * tabs pattern: tablist / tab / tabpanel, aria-selected, aria-controls, roving
 * tabindex and arrow-key navigation. Against the REAL Badge primitive.
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { ContentTabs, type TabItem } from './content-tabs'
import { ContentPortal } from './content-portal'
import { AdminTabs } from './shell/AdminTabs'

expect.extend(axeMatchers)

vi.unmock('../ui/badge')

const tabs: TabItem[] = [
  { value: 'a', label: 'Alpha', badge: 3, content: <p>Alpha body</p> },
  { value: 'b', label: 'Beta', content: <p>Beta body</p> },
  { value: 'c', label: 'Gamma', content: <p>Gamma body</p> },
]

const names = () => screen.getAllByRole('tab').map(t => t.textContent)

describe('ContentTabs / AdminTabs ARIA tabs pattern', () => {
  describe('Rendering', () => {
    it('renders a tablist of tabs, the active one selected and controlling its panel', () => {
      render(<ContentTabs tabs={tabs} />)
      expect(screen.getByRole('tablist')).toBeInTheDocument()
      expect(names()).toEqual(['Alpha3', 'Beta', 'Gamma'])
      const [alpha, beta] = screen.getAllByRole('tab')
      expect(alpha).toHaveAttribute('aria-selected', 'true')
      expect(beta).toHaveAttribute('aria-selected', 'false')
      const panel = screen.getByRole('tabpanel')
      expect(panel).toHaveTextContent('Alpha body')
      expect(alpha).toHaveAttribute('aria-controls', panel.id)
      expect(panel).toHaveAttribute('aria-labelledby', alpha?.id)
    })

    it('AdminTabs exposes the same roles (getByRole("tab") works)', () => {
      render(<AdminTabs tabs={tabs} />)
      expect(screen.getByRole('tab', { name: 'Beta' })).toBeInTheDocument()
      expect(screen.getByRole('tabpanel')).toHaveTextContent('Alpha body')
    })
  })

  describe('Interactions', () => {
    it('clicking a tab selects it and shows its panel', async () => {
      render(<ContentTabs tabs={tabs} />)
      await userEvent.click(screen.getByRole('tab', { name: 'Beta' }))
      expect(screen.getByRole('tab', { name: 'Beta' })).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByRole('tabpanel')).toHaveTextContent('Beta body')
    })

    it('arrow keys, Home and End move focus and select (wrapping)', async () => {
      const user = userEvent.setup()
      render(<ContentTabs tabs={tabs} />)
      await user.tab()
      expect(screen.getByRole('tab', { name: 'Alpha3' })).toHaveFocus()

      await user.keyboard('{ArrowRight}')
      expect(screen.getByRole('tab', { name: 'Beta' })).toHaveFocus()
      expect(screen.getByRole('tab', { name: 'Beta' })).toHaveAttribute('aria-selected', 'true')

      await user.keyboard('{End}')
      expect(screen.getByRole('tab', { name: 'Gamma' })).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(screen.getByRole('tab', { name: 'Alpha3' })).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(screen.getByRole('tab', { name: 'Gamma' })).toHaveFocus()
      await user.keyboard('{Home}')
      expect(screen.getByRole('tab', { name: 'Alpha3' })).toHaveFocus()
      expect(screen.getByRole('tabpanel')).toHaveTextContent('Alpha body')
    })
  })

  it('badgeTone colors the count, in the tabs and in a ContentPortal', () => {
    const toned: TabItem[] = [{ ...tabs[0]!, badgeTone: 'warning' }, { ...tabs[1]!, badge: 7 }]
    render(
      <>
        <ContentTabs tabs={toned} />
        <ContentTabs tabs={toned} variant='gradient' />
        <ContentPortal tabs={toned} />
      </>
    )
    const counts = screen.getAllByText('3')
    expect(counts).toHaveLength(3)
    for (const count of counts) expect(count).toHaveClass('bg-amber-100')
    for (const count of screen.getAllByText('7')) expect(count).not.toHaveClass('bg-amber-100')
  })

  describe('State Management', () => {
    it('roving tabindex: only the selected tab is in the tab order', async () => {
      render(<ContentTabs tabs={tabs} value='b' onValueChange={() => {}} />)
      expect(screen.getAllByRole('tab').map(t => t.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
    })

    it('controlled: arrow keys call onValueChange', async () => {
      const onValueChange = vi.fn()
      const user = userEvent.setup()
      render(<ContentTabs tabs={tabs} value='a' onValueChange={onValueChange} />)
      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(onValueChange).toHaveBeenCalledWith('b')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations (ContentTabs and AdminTabs, after visiting a tab)', async () => {
      const { container } = render(
        <>
          <ContentTabs tabs={tabs} />
          <AdminTabs tabs={tabs.map(t => ({ ...t, value: `x${t.value}` }))} />
        </>
      )
      await userEvent.click(screen.getAllByRole('tab', { name: 'Beta' })[0] as HTMLElement)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
