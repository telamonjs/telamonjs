/**
 * HelpDrawer against the REAL Sheet, Tabs and Button primitives.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { HelpDrawer, type HelpArticle, type HelpDrawerProps } from './HelpDrawer'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/tabs')

let mockSearch = ''
const replace = vi.fn()
const push = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(mockSearch),
}))

const wrapper = withAppMessages({})

const articles: Record<string, HelpArticle[]> = {
  orders: [
    {
      id: 'create-order',
      title: 'Create an order',
      summary: 'From a customer or from scratch.',
      steps: [
        { title: 'Open New order', body: 'Use the button at the top right.' },
        { title: 'Pick the customer', body: <em>Search by name or tax id.</em> },
      ],
      tips: ['Press N to start a new order.'],
      related: [{ title: 'Refund an order', href: '/admin/orders?help=refunds' }],
      checkedAt: '2026-11-03',
    },
    { id: 'statuses', title: 'Order statuses', steps: [] },
  ],
}

function renderDrawer(search: string, props: Partial<HelpDrawerProps> = {}) {
  mockSearch = search
  const getArticles = vi.fn((key: string) => articles[key] ?? [])
  const utils = render(<HelpDrawer getArticles={getArticles} {...props} />, { wrapper })
  return { ...utils, getArticles }
}

beforeEach(() => {
  mockSearch = ''
})

describe('HelpDrawer', () => {
  describe('Rendering', () => {
    it('is closed without the param', () => {
      const { getArticles } = renderDrawer('')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(getArticles).not.toHaveBeenCalled()
    })

    it('opens with ?help=<key> and renders the key’s articles', () => {
      const { getArticles } = renderDrawer('help=orders')
      expect(getArticles).toHaveBeenCalledWith('orders')
      const dialog = screen.getByRole('dialog', { name: 'Help' })
      expect(dialog).toHaveAccessibleDescription('Guides for what you are looking at')
      const article = within(dialog).getByRole('article', { name: 'Create an order' })
      expect(article).toHaveTextContent('From a customer or from scratch.')
      expect(within(article).getAllByRole('listitem').map(li => li.textContent)).toEqual([
        'Open New orderUse the button at the top right.',
        'Pick the customerSearch by name or tax id.',
        'Press N to start a new order.',
        'Refund an order',
      ])
      expect(within(article).getByRole('link', { name: 'Refund an order' })).toHaveAttribute('href', '/admin/orders?help=refunds')
      expect(article).toHaveTextContent('Reviewed on Nov 03, 2026')
      expect(within(dialog).getByRole('article', { name: 'Order statuses' })).toBeInTheDocument()
    })

    it('has no tabs without extraTab', () => {
      renderDrawer('help=orders')
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('closing removes the param (replace, other params kept)', () => {
      renderDrawer('page=2&help=orders')
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(replace).toHaveBeenCalledWith('/admin/orders?page=2', { scroll: false })
    })

    it('"Mark as read" calls onRead with the article id', () => {
      const onRead = vi.fn()
      renderDrawer('help=orders', { onRead })
      fireEvent.click(screen.getByRole('button', { name: 'Mark as read: Create an order' }))
      expect(onRead).toHaveBeenCalledWith('create-order')
    })

    it('switches to the extra tab', async () => {
      const user = userEvent.setup()
      renderDrawer('help=orders', { extraTab: { label: 'Contact', content: <p>Write to the team.</p> } })
      expect(screen.getByRole('tab', { name: 'On this screen' })).toHaveAttribute('aria-selected', 'true')
      await user.click(screen.getByRole('tab', { name: 'Contact' }))
      expect(screen.getByText('Write to the team.')).toBeVisible()
    })
  })

  describe('State Management', () => {
    it('uses a custom param', () => {
      const { getArticles } = renderDrawer('guide=orders', { param: 'guide' })
      expect(getArticles).toHaveBeenCalledWith('orders')
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(replace).toHaveBeenCalledWith('/admin/orders', { scroll: false })
    })

    it('follows the param when it changes', () => {
      const { rerender, getArticles } = renderDrawer('help=orders')
      mockSearch = 'help=unknown'
      rerender(<HelpDrawer getArticles={getArticles} />)
      expect(getArticles).toHaveBeenLastCalledWith('unknown')
      expect(screen.getByText('There is no guide for this screen yet.')).toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('shows the empty line for a key without articles', () => {
      renderDrawer('help=nothing')
      expect(screen.getByText('There is no guide for this screen yet.')).toBeInTheDocument()
    })

    it('hides "Mark as read" without onRead and the review line without checkedAt', () => {
      renderDrawer('help=orders')
      expect(screen.queryByRole('button', { name: /Mark as read/ })).not.toBeInTheDocument()
      expect(screen.getByRole('article', { name: 'Order statuses' })).not.toHaveTextContent('Reviewed')
    })

    it('uses a custom title and localizes in pt-BR', () => {
      mockSearch = 'help=nothing'
      render(<HelpDrawer getArticles={() => []} />)
      expect(screen.getByRole('dialog', { name: 'Guia de uso' })).toBeInTheDocument()
      expect(screen.getByText('Ainda não há guia para esta tela.')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations, with tabs and actions', async () => {
      renderDrawer('help=orders', {
        onRead: () => {},
        title: 'Orders help',
        extraTab: { label: 'Contact', content: <p>Write to the team.</p> },
      })
      expect(screen.getByRole('dialog', { name: 'Orders help' })).toBeInTheDocument()
      expect(await axe(document.body)).toHaveNoViolations()
    })
  })
})
