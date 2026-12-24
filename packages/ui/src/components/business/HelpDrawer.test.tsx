/**
 * HelpDrawer against the REAL Sheet, Tabs and Button primitives.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { HelpDrawer, type HelpArticle, type HelpDrawerProps } from './HelpDrawer'
import { ViewDialog } from '../dialog/view-dialog'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/tabs')
vi.unmock('../../ui/input')
vi.unmock('../../ui/dialog')
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => false }))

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
  billing: [
    { id: 'invoice', title: 'Issue an invoice', steps: [] },
    { id: 'credit', title: 'Créditos e devoluções', steps: [] },
    { id: 'taxes', title: 'Tax settings', steps: [] },
  ],
}

const rich: HelpArticle = {
  id: 'import-products',
  title: 'Import products',
  before: ['Export the sheet as CSV.', <strong key='b'>Have the supplier codes at hand.</strong>],
  steps: [{ body: 'Drop the file on the page.' }, { title: 'Review', body: 'Check the preview.' }],
  troubleshooting: [{ problem: 'The file is rejected', fix: 'Save it as UTF-8 and try again.' }],
  media: { kind: 'video', href: 'https://video.example.org/import', title: 'Watch the walkthrough' },
}

const byId: Record<string, HelpArticle> = {
  [rich.id]: rich,
  ...Object.fromEntries(Object.values(articles).flat().map(a => [a.id, a])),
}
const getArticle = (id: string) => byId[id]

/** Several articles show as cards: a click opens one. */
const openCard = (title: string) =>
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${title}`) }))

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

    it('opens with ?help=<key>: several articles as cards, a card opens its article with a back link', () => {
      const { getArticles } = renderDrawer('help=orders')
      expect(getArticles).toHaveBeenCalledWith('orders')
      const dialog = screen.getByRole('dialog', { name: 'Help' })
      expect(dialog).toHaveAccessibleDescription('Guides for what you are looking at')
      const cards = within(screen.getByTestId('help-article-list')).getAllByRole('button')
      expect(cards.map(c => c.textContent)).toEqual(['Create an orderFrom a customer or from scratch.', 'Order statuses'])
      expect(screen.queryByRole('article')).not.toBeInTheDocument()

      openCard('Create an order')
      const article = within(dialog).getByRole('article', { name: 'Create an order' })
      expect(article).toHaveTextContent('From a customer or from scratch.')
      expect(within(article).getAllByRole('listitem').map(li => li.textContent)).toEqual([
        '1Open New orderUse the button at the top right.',
        '2Pick the customerSearch by name or tax id.',
        'Press N to start a new order.',
        'Refund an order',
      ])
      expect(within(article).getByRole('link', { name: 'Refund an order' })).toHaveAttribute('href', '/admin/orders?help=refunds')
      expect(within(dialog).getByRole('contentinfo')).toHaveTextContent('Updated on Nov 03, 2026')

      fireEvent.click(screen.getByRole('button', { name: 'All guides for this screen' }))
      expect(screen.queryByRole('article')).not.toBeInTheDocument()
      openCard('Order statuses')
      expect(within(dialog).getByRole('article', { name: 'Order statuses' })).toBeInTheDocument()
    })

    it('one article opens directly, without cards or a back link', () => {
      renderDrawer('help=x', { getArticles: () => [articles.orders![1]!] })
      expect(screen.getByRole('article', { name: 'Order statuses' })).toBeInTheDocument()
      expect(screen.queryByTestId('help-article-list')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'All guides for this screen' })).not.toBeInTheDocument()
    })

    it('renders before, steps without a title, troubleshooting and the video link', () => {
      renderDrawer('help=import-products', { getArticle })
      const article = screen.getByRole('article', { name: 'Import products' })
      const before = within(article).getByRole('region', { name: 'Before you start' })
      expect(within(before).getAllByRole('listitem').map(li => li.textContent)).toEqual([
        'Export the sheet as CSV.',
        'Have the supplier codes at hand.',
      ])
      const steps = article.querySelector('ol')!
      expect(within(steps).getAllByRole('listitem').map(li => li.textContent)).toEqual(['1Drop the file on the page.', '2ReviewCheck the preview.'])
      const trouble = within(article).getByRole('region', { name: 'If something goes wrong' })
      expect(within(trouble).getByRole('term')).toHaveTextContent('The file is rejected')
      expect(within(trouble).getByRole('definition')).toHaveTextContent('Save it as UTF-8 and try again.')
      const video = within(article).getByRole('link', { name: 'Watch the walkthrough (opens in a new tab)' })
      expect(video).toHaveAttribute('href', 'https://video.example.org/import')
      expect(video).toHaveAttribute('target', '_blank')
      expect(video).toHaveAttribute('rel', 'noopener noreferrer')
      expect(within(video).getByTestId('icon-playcircle')).toBeInTheDocument()
      // "Before you start" comes before the steps, troubleshooting after them
      const order = [before, steps, trouble]
      expect(order.every((el, i) => i === 0 || order[i - 1]!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    })

    it('shows "Read on" a date-only readAt as the civil day, and an instant with the date formatter', () => {
      renderDrawer('help=x', {
        getArticles: () => [
          { id: 'a', title: 'A', steps: [], readAt: '2026-11-03' },
          { id: 'b', title: 'B', steps: [], readAt: new Date(2026, 10, 5, 12) },
        ],
      })
      openCard('A')
      expect(screen.getByRole('article', { name: 'A' })).toHaveTextContent('Read on Nov 03, 2026')
      fireEvent.click(screen.getByRole('button', { name: 'All guides for this screen' }))
      openCard('B')
      expect(screen.getByRole('article', { name: 'B' })).toHaveTextContent('Read on Nov 05, 2026')
    })

    it('without new props: no search, no copy link, no read line', () => {
      renderDrawer('help=orders')
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Copy link/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      expect(screen.getByRole('dialog')).not.toHaveTextContent('Read on')
    })

    it('has no tabs without extraTab', () => {
      renderDrawer('help=orders')
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('closing removes the param (replace, other params kept)', () => {
      renderDrawer('page=2&help=orders')
      expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1)
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(replace).toHaveBeenCalledWith('/admin/orders?page=2', { scroll: false })
    })

    it('"Mark as read" calls onRead with the article id', () => {
      const onRead = vi.fn()
      renderDrawer('help=orders', { onRead })
      openCard('Create an order')
      fireEvent.click(screen.getByRole('button', { name: 'Mark as read: Create an order' }))
      expect(onRead).toHaveBeenCalledWith('create-order')
    })

    it('"Mark as unread" replaces "Mark as read" on an article with readAt', () => {
      const onRead = vi.fn()
      const onUnread = vi.fn()
      renderDrawer('help=x', {
        getArticles: () => [
          { id: 'a', title: 'A', steps: [], readAt: '2026-11-03' },
          { id: 'b', title: 'B', steps: [] },
        ],
        onRead,
        onUnread,
      })
      openCard('A')
      expect(screen.queryByRole('button', { name: 'Mark as read: A' })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Mark as unread: A' }))
      expect(onUnread).toHaveBeenCalledWith('a')
      fireEvent.click(screen.getByRole('button', { name: 'All guides for this screen' }))
      openCard('B')
      fireEvent.click(screen.getByRole('button', { name: 'Mark as read: B' }))
      expect(onRead).toHaveBeenCalledWith('b')
      expect(screen.queryByRole('button', { name: 'Mark as unread: B' })).not.toBeInTheDocument()
    })

    it('search filters the articles by title, ignoring case and accents', async () => {
      const user = userEvent.setup()
      renderDrawer('help=billing', { searchable: true })
      const search = screen.getByRole('searchbox', { name: 'Search articles' })
      expect(search).toHaveAttribute('placeholder', 'Search')
      const cardIds = () => Array.from(document.querySelectorAll('[data-article-id]')).map(c => c.getAttribute('data-article-id'))
      await user.type(search, 'CREDITOS')
      expect(cardIds()).toEqual(['credit'])
      await user.clear(search)
      await user.type(search, 'xyz')
      expect(cardIds()).toEqual([])
      expect(screen.getByText('No article matches your search.')).toBeInTheDocument()
      await user.clear(search)
      expect(cardIds()).toHaveLength(3)
    })

    it('"Copy link" writes the page URL with the param set to the article id, other params kept', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
      renderDrawer('page=2&help=orders', { getArticle })
      expect(screen.queryByRole('button', { name: /Copy link/ })).not.toBeInTheDocument()
      openCard('Create an order')
      fireEvent.click(screen.getByRole('button', { name: 'Copy link: Create an order' }))
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/admin/orders?page=2&help=create-order`)
      expect(await screen.findByText('Link copied')).toBeInTheDocument()
      expect(screen.queryByRole('textbox', { name: 'Link to this article' })).not.toBeInTheDocument()
    })

    it('switches to the extra tab', async () => {
      const user = userEvent.setup()
      renderDrawer('help=orders', { extraTab: { label: 'Contact', content: <p>Write to the team.</p> } })
      expect(screen.getByRole('tab', { name: 'On this screen' })).toHaveAttribute('aria-selected', 'true')
      await user.click(screen.getByRole('tab', { name: 'Contact' }))
      expect(screen.getByText('Write to the team.')).toBeVisible()
    })

    it('a link to the key already in the URL goes back to its article; other links do not', async () => {
      const user = userEvent.setup()
      // jsdom does not navigate
      const stay = (e: Event) => e.preventDefault()
      document.addEventListener('click', stay)
      renderDrawer('help=statuses', {
        getArticle,
        extraTab: {
          label: 'Search',
          content: (
            <>
              <a href='#top'>Anchor</a>
              <a href='/admin/orders?help=refunds'>Another</a>
              <a href='/admin/orders?help=statuses' target='_blank'>New tab</a>
              <a href='/admin/orders?help=statuses'>Same</a>
            </>
          ),
        },
      })
      await user.click(screen.getByRole('tab', { name: 'Search' }))
      for (const name of ['Anchor', 'Another', 'New tab']) {
        await user.click(screen.getByRole('link', { name }))
        expect(screen.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'true')
      }
      await user.click(screen.getByRole('link', { name: 'Same' }))
      expect(screen.getByRole('tab', { name: 'On this screen' })).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByRole('article', { name: 'Order statuses' })).toBeInTheDocument()
      document.removeEventListener('click', stay)
    })
  })

  describe('State Management', () => {
    it('uses a custom param', () => {
      const { getArticles } = renderDrawer('guide=orders', { param: 'guide' })
      expect(getArticles).toHaveBeenCalledWith('orders')
      expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1)
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(replace).toHaveBeenCalledWith('/admin/orders', { scroll: false })
    })

    it('getArticle finds an article id: shows it alone, without calling getArticles', () => {
      const { getArticles } = renderDrawer('help=create-order', { getArticle })
      expect(getArticles).not.toHaveBeenCalled()
      expect(screen.getAllByRole('article').map(a => a.getAttribute('data-testid'))).toEqual(['help-article-create-order'])
    })

    it('getArticle finds nothing: falls back to getArticles(key)', () => {
      const lookup = vi.fn(getArticle)
      const { getArticles } = renderDrawer('help=orders', { getArticle: lookup })
      expect(lookup).toHaveBeenCalledWith('orders')
      expect(getArticles).toHaveBeenCalledWith('orders')
      expect(document.querySelectorAll('[data-article-id]')).toHaveLength(2)
    })

    it('"Copied" goes away after a moment', async () => {
      vi.useFakeTimers()
      try {
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true })
        renderDrawer('help=statuses', { getArticle })
        fireEvent.click(screen.getByRole('button', { name: 'Copy link: Order statuses' }))
        await act(async () => {})
        expect(screen.getByRole('status')).toHaveTextContent('Link copied')
        act(() => vi.advanceTimersByTime(2000))
        expect(screen.getByRole('status')).toHaveTextContent('')
      } finally {
        vi.useRealTimers()
      }
    })

    it('the search resets when the key changes', async () => {
      const user = userEvent.setup()
      const { rerender, getArticles } = renderDrawer('help=billing', { searchable: true })
      await user.type(screen.getByRole('searchbox'), 'tax')
      mockSearch = 'help=orders'
      rerender(<HelpDrawer getArticles={getArticles} searchable />)
      expect(screen.getByRole('searchbox')).toHaveValue('')
      expect(document.querySelectorAll('[data-article-id]')).toHaveLength(2)
    })

    it('follows the param when it changes', () => {
      const { rerender, getArticles } = renderDrawer('help=orders')
      mockSearch = 'help=unknown'
      rerender(<HelpDrawer getArticles={getArticles} />)
      expect(getArticles).toHaveBeenLastCalledWith('unknown')
      expect(screen.getByText('There is no guide for this screen yet.')).toBeInTheDocument()
    })
  })

  describe('Async articles', () => {
    function deferredArticles() {
      let resolve!: (a: readonly HelpArticle[]) => void
      let reject!: (e: unknown) => void
      const promise = new Promise<readonly HelpArticle[]>((res, rej) => {
        resolve = res
        reject = rej
      })
      return { promise, resolve, reject }
    }

    it('shows a skeleton while getArticles resolves, then the articles; one call per key', async () => {
      const d = deferredArticles()
      const getArticles = vi.fn(() => d.promise)
      const { rerender } = renderDrawer('help=orders', { getArticles })
      expect(screen.getByTestId('help-loading')).toHaveAccessibleName('Loading help…')
      rerender(<HelpDrawer getArticles={getArticles} />)
      await act(async () => d.resolve(articles.orders))
      expect(screen.queryByTestId('help-loading')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Create an order/ })).toBeInTheDocument()
      expect(getArticles).toHaveBeenCalledTimes(1)
    })

    it('a rejected getArticles shows an error line', async () => {
      const d = deferredArticles()
      renderDrawer('help=orders', { getArticles: () => d.promise })
      await act(async () => d.reject(new Error('down')))
      expect(screen.getByRole('alert')).toHaveTextContent('Could not load the help')
    })

    it('an async getArticle is tried first, then getArticles', async () => {
      const getArticles = vi.fn(async () => articles.billing)
      renderDrawer('help=billing', { getArticle: async () => undefined, getArticles })
      expect(await screen.findByRole('button', { name: /^Issue an invoice/ })).toBeInTheDocument()
      expect(getArticles).toHaveBeenCalledWith('billing')
    })

    it('reloads after onRead settles, keeping the articles on screen meanwhile', async () => {
      let read = false
      const getArticles = vi.fn(async () => [{ ...articles.orders[1], readAt: read ? '2026-11-03' : undefined }])
      const onRead = vi.fn(async () => {
        read = true
      })
      renderDrawer('help=orders', { getArticles, onRead })
      await userEvent.click(await screen.findByRole('button', { name: 'Mark as read: Order statuses' }))
      expect(await screen.findByText(/Read on/)).toBeInTheDocument()
      expect(screen.queryByTestId('help-loading')).not.toBeInTheDocument()
      expect(getArticles).toHaveBeenCalledTimes(2)
    })
  })

  describe('Edge Cases', () => {
    it('shows the empty line for a key without articles', () => {
      renderDrawer('help=nothing')
      expect(screen.getByText('There is no guide for this screen yet.')).toBeInTheDocument()
    })

    it('hides "Mark as read" without onRead, and the footer without onFeedback and checkedAt', () => {
      renderDrawer('help=orders')
      openCard('Order statuses')
      expect(screen.queryByRole('button', { name: /Mark as read/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    })

    it('"Copy link" falls back to a selectable link when the clipboard API is missing', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
      renderDrawer('help=statuses', { getArticle })
      fireEvent.click(screen.getByRole('button', { name: 'Copy link: Order statuses' }))
      expect(await screen.findByText('Could not copy. Copy the link below.')).toBeInTheDocument()
      expect(screen.getByRole('textbox', { name: 'Link to this article' })).toHaveValue(`${window.location.origin}/admin/orders?help=statuses`)
    })

    it('"Copy link" falls back when writeText rejects', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true })
      renderDrawer('help=statuses', { getArticle })
      fireEvent.click(screen.getByRole('button', { name: 'Copy link: Order statuses' }))
      expect(await screen.findByRole('textbox', { name: 'Link to this article' })).toBeInTheDocument()
    })

    it('readAt without onUnread hides "Mark as read"; an invalid readAt shows no read line', () => {
      renderDrawer('help=x', {
        getArticles: () => [
          { id: 'a', title: 'A', steps: [], readAt: '2026-11-03' },
          { id: 'b', title: 'B', steps: [], readAt: 'not a date' },
        ],
        onRead: () => {},
      })
      openCard('A')
      expect(screen.queryByRole('button', { name: /Mark as/ })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'All guides for this screen' }))
      openCard('B')
      expect(screen.getByRole('article', { name: 'B' })).not.toHaveTextContent('Read on')
    })

    it('search with nothing typed beyond spaces shows every article', async () => {
      const user = userEvent.setup()
      renderDrawer('help=billing', { searchable: true })
      await user.type(screen.getByRole('searchbox'), '   ')
      expect(document.querySelectorAll('[data-article-id]')).toHaveLength(3)
    })

    it('localizes the new labels in pt-BR', () => {
      mockSearch = 'help=import-products'
      render(<HelpDrawer getArticles={() => []} getArticle={getArticle} searchable onUnread={() => {}} />)
      expect(screen.getByRole('region', { name: 'Antes de começar' })).toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'Se der errado' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Copiar link: Import products' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Buscar na ajuda' }))
      expect(screen.getByRole('searchbox', { name: 'Buscar artigos' })).toHaveAttribute('placeholder', 'Buscar')
    })

    it('uses a custom title and localizes in pt-BR', () => {
      mockSearch = 'help=nothing'
      render(<HelpDrawer getArticles={() => []} />)
      expect(screen.getByRole('dialog', { name: 'Ajuda' })).toBeInTheDocument()
      expect(screen.getByText('Ainda não há guia para esta tela.')).toBeInTheDocument()
    })
  })

  describe('Width, open as page and free-form body', () => {
    it.each([
      [undefined, 'sm:max-w-md'],
      ['lg', 'sm:max-w-xl'],
      ['xl', 'sm:max-w-2xl'],
    ] as const)('size %s gives %s', (size, cls) => {
      renderDrawer('help=orders', { size })
      const drawer = screen.getByRole('dialog')
      expect(drawer).toHaveClass(cls)
      for (const other of ['sm:max-w-md', 'sm:max-w-xl', 'sm:max-w-2xl'].filter(c => c !== cls))
        expect(drawer).not.toHaveClass(other)
    })

    it('href shows an "Open as page" link next to the title, beside "Copy link"', () => {
      renderDrawer('help=orders', {
        getArticles: () => [{ id: 'a', title: 'Statuses', href: '/admin/help/statuses' }],
        getArticle: () => undefined,
      })
      const link = screen.getByRole('link', { name: 'Open as page: Statuses' })
      expect(link).toHaveAttribute('href', '/admin/help/statuses')
      expect(link).toHaveAttribute('data-tooltip-text', 'Open as page')
      expect(screen.getByRole('button', { name: 'Copy link: Statuses' })).toBeInTheDocument()
    })

    it('href alone (no getArticle) still shows the link; no href, no link', () => {
      renderDrawer('help=orders', {
        getArticles: () => [
          { id: 'a', title: 'Statuses', href: '/admin/help/statuses' },
          { id: 'b', title: 'Refunds' },
        ],
      })
      openCard('Statuses')
      expect(screen.getByRole('link', { name: 'Open as page: Statuses' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Copy link/ })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'All guides for this screen' }))
      openCard('Refunds')
      expect(screen.queryByRole('link', { name: /Open as page/ })).not.toBeInTheDocument()
    })

    it('content renders after the summary, outside the numbered list, without steps', () => {
      renderDrawer('help=orders', {
        getArticles: () => [
          {
            id: 'doc',
            title: 'Fields',
            summary: 'What each field means.',
            content: (
              <table>
                <tbody>
                  <tr>
                    <td>Code</td>
                  </tr>
                </tbody>
              </table>
            ),
          },
        ],
      })
      const article = screen.getByTestId('help-article-doc')
      const cell = within(article).getByRole('cell', { name: 'Code' })
      expect(cell.closest('ol')).toBeNull()
      expect(cell.closest('.text-muted-foreground')).toBeNull()
      expect(article.querySelector('ol')).toBeNull()
      const summary = within(article).getByText('What each field means.')
      expect(summary.compareDocumentPosition(cell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('content comes before the steps when both are set', () => {
      renderDrawer('help=orders', {
        getArticles: () => [{ id: 'mix', title: 'Mixed', content: <p>Intro text</p>, steps: [{ body: 'Step one' }] }],
      })
      const intro = screen.getByText('Intro text')
      const step = screen.getByText('Step one')
      expect(intro.compareDocumentPosition(step) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(step.closest('ol')).not.toBeNull()
    })
  })

  describe('Over an open modal dialog', () => {
    const entity = { id: '1', name: 'Alice' }

    function renderOverDialog() {
      mockSearch = ''
      const onDialogOpenChange = vi.fn()
      const ui = () => (
        <>
          <ViewDialog<typeof entity>
            id='1'
            open
            onOpenChange={onDialogOpenChange}
            fetchAction={async () => entity}
            title='Order'
            renderContent={e => <button type='button'>{`Edit ${e.name}`}</button>}
          />
          <HelpDrawer getArticles={key => articles[key] ?? []} />
        </>
      )
      const utils = render(ui(), { wrapper })
      const setSearch = (search: string) => {
        mockSearch = search
        utils.rerender(ui())
      }
      return { ...utils, onDialogOpenChange, setSearch }
    }

    it('stacks above the dialog; Escape closes only the drawer and focus returns to the dialog', async () => {
      replace.mockClear()
      const { onDialogOpenChange, setSearch } = renderOverDialog()
      const dialog = await screen.findByRole('dialog', { name: 'Order' })
      const inside = within(dialog).getByRole('button', { name: 'Edit Alice' })
      inside.focus()

      setSearch('help=orders')
      const drawer = screen.getByRole('dialog', { name: 'Help' })
      // portalled after the dialog: same z-layer, later in the DOM, so on top
      expect(dialog.compareDocumentPosition(drawer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(drawer.contains(document.activeElement)).toBe(true)

      await userEvent.keyboard('{Escape}')
      expect(replace).toHaveBeenCalledTimes(1)
      expect(String(replace.mock.calls[0]![0])).not.toContain('help=')
      expect(onDialogOpenChange).not.toHaveBeenCalled()

      setSearch('') // the router applies the replace
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Help' })).not.toBeInTheDocument())
      expect(screen.getByRole('dialog', { name: 'Order' })).toBeInTheDocument()
      await waitFor(() => expect(document.activeElement).toBe(inside))
      expect(onDialogOpenChange).not.toHaveBeenCalled()
    })

    it('a click inside the drawer does not dismiss the dialog', async () => {
      const { onDialogOpenChange, setSearch } = renderOverDialog()
      const dialog = await screen.findByRole('dialog', { name: 'Order' })
      setSearch('help=orders')
      const drawer = screen.getByRole('dialog', { name: 'Help' })
      await userEvent.click(within(drawer).getByText('Create an order'))
      await userEvent.click(within(drawer).getByRole('link', { name: 'Refund an order' }))
      expect(onDialogOpenChange).not.toHaveBeenCalled()
      // aria-hidden under the drawer (Radix hides what sits below a modal), still open
      expect(dialog).toBeInTheDocument()
      expect(dialog).toHaveAttribute('data-state', 'open')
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

    it('has no axe violations with search, copy link, open as page, content, read state and the named sections', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
      renderDrawer('help=billing', {
        getArticles: () => [{ ...rich, readAt: '2026-11-03', href: '/admin/help/import', content: <h4>Columns</h4> }, ...articles.orders!],
        getArticle: () => undefined,
        searchable: true,
        onRead: () => {},
        onUnread: () => {},
      })
      openCard('Import products')
      fireEvent.click(screen.getByRole('button', { name: 'Copy link: Import products' }))
      await screen.findByRole('textbox', { name: 'Link to this article' })
      expect(await axe(document.body)).toHaveNoViolations()
    })
  })
})

describe('HelpDrawer footer', () => {
  const footer = <a href='/support'>Open a ticket</a>
  const line = () => screen.getByRole('link', { name: 'Open a ticket' }).closest('[data-slot="help-app-footer"]')

  it('stays under the cards and under an article, below "Was this helpful?", outside what scrolls', () => {
    renderDrawer('help=orders', { footer, onFeedback: vi.fn() })
    expect(line()).toHaveClass('shrink-0', 'pb-[calc(env(safe-area-inset-bottom)+0.625rem)]')
    openCard('Create an order')
    const feedback = screen.getByText('Was this helpful?').closest('footer')
    expect(feedback?.nextElementSibling).toBe(line())
    expect(document.querySelector('[data-slot="help-body"]')).not.toContainElement(line() as HTMLElement)
  })

  it('shows in the second tab and while the articles load', async () => {
    renderDrawer('help=orders', {
      footer,
      getArticles: () => new Promise(() => undefined),
      extraTab: { label: 'Contact', content: <p>Write to us</p> },
    })
    expect(screen.getByTestId('help-loading')).toBeInTheDocument()
    expect(line()).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Contact' }))
    expect(screen.getByText('Write to us')).toBeInTheDocument()
    expect(line()).toBeInTheDocument()
  })

  it('without it there is no line, and with it no accessibility violations', async () => {
    const { unmount } = renderDrawer('help=orders')
    expect(document.querySelector('[data-slot="help-app-footer"]')).not.toBeInTheDocument()
    unmount()
    renderDrawer('help=orders', { footer })
    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations()
  })
})
