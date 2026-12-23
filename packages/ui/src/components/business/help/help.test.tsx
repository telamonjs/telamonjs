/**
 * The help primitives, the spotlight and the redesigned HelpDrawer parts
 * (section pills, feedback, footer date), against the real Sheet and Tabs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../../test/intl'
import { HelpDrawer, type HelpArticle } from '../HelpDrawer'
import {
  HelpCallout,
  HelpExample,
  HelpFaq,
  HelpFieldCards,
  HelpLinkGrid,
  HelpSection,
  HelpShortcuts,
  HelpShowOnScreen,
  HelpStatusList,
  HelpSteps,
  Kbd,
} from './primitives'
import { HelpSearchResults } from './search-results'
import { highlightMatches, pickActiveSection } from './utils'
import { Popover, PopoverContent, PopoverTrigger } from '../../../ui/popover'
import { Tabs, TabsList, TabsTrigger } from '../../../ui/tabs'
import { dismissHelpTarget, showHelpTarget, useHelpTarget } from './spotlight'

expect.extend(axeMatchers)

vi.unmock('../../../ui/button')
vi.unmock('../../../ui/tabs')
vi.unmock('../../../ui/input')
vi.unmock('../../../ui/popover')
vi.mock('../../../hooks/use-mobile', () => ({ useIsMobile: () => false }))

let mockSearch = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(mockSearch),
}))

const wrapper = withAppMessages({})

/** jsdom lays nothing out: give an element a box. */
function layOut(el: HTMLElement, rect = { top: 100, left: 100, width: 120, height: 32 }) {
  el.getClientRects = () => [rect] as unknown as DOMRectList
  el.getBoundingClientRect = () =>
    ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top }) as DOMRect
}

beforeEach(() => {
  mockSearch = ''
  localStorage.clear()
})
afterEach(() => {
  dismissHelpTarget()
  document.querySelectorAll('[data-test-target]').forEach(el => el.remove())
})

describe('pickActiveSection (scroll-spy)', () => {
  const tops = [
    { id: 'steps', top: 0 },
    { id: 'fields', top: 400 },
    { id: 'faq', top: 900 },
  ]
  it('marks the last section whose top passed the offset', () => {
    expect(pickActiveSection(tops, 0)).toBe('steps')
    expect(pickActiveSection(tops, 300)).toBe('steps')
    expect(pickActiveSection(tops, 380)).toBe('fields')
    expect(pickActiveSection(tops, 899)).toBe('faq')
    expect(pickActiveSection(tops, 5000)).toBe('faq')
    expect(pickActiveSection([], 10)).toBeUndefined()
  })
})

describe('highlightMatches', () => {
  it('marks matches ignoring case and accents, keeping the original text', () => {
    const { container } = render(<p>{highlightMatches('Ação em lote: ACAO final', 'acao')}</p>)
    expect(Array.from(container.querySelectorAll('mark')).map(m => m.textContent)).toEqual(['Ação', 'ACAO'])
    expect(container.textContent).toBe('Ação em lote: ACAO final')
  })
  it('an empty query marks nothing', () => {
    const { container } = render(<p>{highlightMatches('Orders', '  ')}</p>)
    expect(container.querySelector('mark')).toBeNull()
  })
})

describe('HelpSearchResults', () => {
  it('shows the count, kind pills, highlighted snippet, scopes and the empty state', () => {
    const onScopeChange = vi.fn()
    const { rerender } = render(
      <HelpSearchResults
        query='credito'
        results={[
          { kind: 'guide', title: 'Créditos', where: 'Billing', snippet: 'How a crédito works', href: '/help/credits' },
          { kind: 'faq', title: 'Refunds', href: '/help/refunds' },
        ]}
        scopes={[
          { value: 'all', label: 'All' },
          { value: 'area', label: 'This area' },
        ]}
        scope='all'
        onScopeChange={onScopeChange}
      />,
      { wrapper }
    )
    expect(screen.getByRole('status')).toHaveTextContent('2 results')
    expect(screen.getByRole('link', { name: /Créditos/ })).toHaveAttribute('href', '/help/credits')
    expect(Array.from(document.querySelectorAll('mark')).map(m => m.textContent)).toEqual(['Crédito', 'crédito'])
    expect(screen.getByRole('radio', { name: 'All' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'This area' }))
    expect(onScopeChange).toHaveBeenCalledWith('area')
    rerender(<HelpSearchResults query='zzz' results={[]} />)
    expect(screen.getByText('Nothing found for “zzz”.')).toBeInTheDocument()
  })
})

describe('HelpFieldCards', () => {
  const fields = [
    { name: 'Code', description: 'Unique per customer.', required: true, caution: 'Cannot change later.' },
    { name: 'Notes', description: 'Free text.' },
  ]
  it('shows cards by default and remembers the table view', () => {
    const { unmount } = render(<HelpFieldCards fields={fields} />, { wrapper })
    expect(document.querySelector('[data-help-fields="cards"]')).not.toBeNull()
    expect(screen.getByText('required')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Table' }))
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toEqual(['Field', 'Description', 'Notes'])
    expect(localStorage.getItem('telamonjs:help-fields-view')).toBe('table')
    unmount()

    render(<HelpFieldCards fields={fields} />, { wrapper })
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Table' })).toHaveAttribute('aria-checked', 'true')
  })
})

describe('HelpFaq', () => {
  it('opens the first item, one at a time', () => {
    render(
      <HelpFaq
        items={[
          { question: 'Why?', answer: 'Because.' },
          { question: 'How?', answer: 'Like this.' },
        ]}
      />
    )
    const [why, how] = screen.getAllByRole('button')
    expect(why).toHaveAttribute('aria-expanded', 'true')
    expect(how).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(how!)
    expect(why).toHaveAttribute('aria-expanded', 'false')
    expect(how).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Like this.')).toBeVisible()
    expect(screen.getByText('Because.')).not.toBeVisible()
  })
})

describe('showHelpTarget', () => {
  function target(id: string, attrs: Record<string, string> = {}) {
    const el = document.createElement('button')
    el.setAttribute('data-help-target', id)
    el.setAttribute('data-test-target', '')
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
    document.body.appendChild(el)
    return el
  }

  it('returns "missing" for no element and does not throw on odd ids', () => {
    expect(showHelpTarget('nowhere')).toBe('missing')
    expect(showHelpTarget('a"]b')).toBe('missing')
    expect(document.querySelector('[data-help-spotlight]')).toBeNull()
  })

  it('returns "hidden" for an element without a box or inside something closed', () => {
    target('no-box') // jsdom: no client rects, like display:none
    expect(showHelpTarget('no-box')).toBe('hidden')
    const panel = document.createElement('div')
    panel.setAttribute('role', 'tabpanel')
    panel.setAttribute('data-state', 'inactive')
    panel.setAttribute('data-test-target', '')
    document.body.appendChild(panel)
    const inTab = document.createElement('span')
    inTab.setAttribute('data-help-target', 'in-tab')
    panel.appendChild(inTab)
    layOut(inTab)
    expect(showHelpTarget('in-tab')).toBe('hidden')
    expect(document.querySelector('[data-help-spotlight]')).toBeNull()
  })

  it('shows the cut-out with the label; Esc dismisses it and returns focus', async () => {
    const el = target('save')
    layOut(el)
    const back = target('back')
    const result = showHelpTarget('save', { label: 'Save the order', returnFocus: back })
    expect(result).toBe('shown')
    const layer = document.querySelector('[data-help-spotlight="save"]')!
    expect(layer).toHaveTextContent('Save the order')
    expect(document.body).toHaveAttribute('data-help-peek')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(document.querySelector('[data-help-spotlight]')).toBeNull()
    expect(document.body).not.toHaveAttribute('data-help-peek')
    await act(() => new Promise(r => requestAnimationFrame(() => r(undefined))))
    expect(document.activeElement).toBe(back)
  })

  it('ignores a target inside the help drawer and dismisses after the timeout', () => {
    vi.useFakeTimers()
    try {
      const drawer = document.createElement('div')
      drawer.setAttribute('data-help-drawer', '')
      drawer.setAttribute('data-test-target', '')
      document.body.appendChild(drawer)
      const inside = document.createElement('span')
      inside.setAttribute('data-help-target', 'x')
      drawer.appendChild(inside)
      layOut(inside)
      expect(showHelpTarget('x')).toBe('missing')
      const page = target('x')
      layOut(page)
      expect(showHelpTarget('x', { timeoutMs: 1000 })).toBe('shown')
      act(() => vi.advanceTimersByTime(1000))
      expect(document.querySelector('[data-help-spotlight]')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows the closed trigger of a menu or popover and a tab that is not the open one', () => {
    // Radix writes data-state="closed"/"inactive" on them: it is about what they open
    render(
      <>
        <Popover>
          <PopoverTrigger data-help-target='filters'>Filters</PopoverTrigger>
          <PopoverContent>Panel</PopoverContent>
        </Popover>
        <Tabs value='a'>
          <TabsList>
            <TabsTrigger value='a'>A</TabsTrigger>
            <TabsTrigger value='b' data-help-target='tab-b'>B</TabsTrigger>
          </TabsList>
        </Tabs>
      </>
    )
    const filters = screen.getByRole('button', { name: 'Filters' })
    expect(filters).toHaveAttribute('data-state', 'closed')
    layOut(filters)
    expect(showHelpTarget('filters')).toBe('shown')
    const tab = screen.getByRole('tab', { name: 'B' })
    expect(tab).toHaveAttribute('data-state', 'inactive')
    layOut(tab)
    expect(showHelpTarget('tab-b')).toBe('shown')
  })

  describe('label beside the collapsed drawer', () => {
    const tagOf = (id: string) => document.querySelector<HTMLElement>(`[data-help-spotlight="${id}"]`)!.lastElementChild as HTMLElement
    let width: { mockRestore: () => void }
    beforeEach(() => {
      width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300)
    })
    afterEach(() => width.mockRestore())
    // near the right edge of the 1024 px window, just left of the 56 px strip
    const nearEdge = { top: 100, left: 860, width: 90, height: 32 }

    it('ends left of the strip', () => {
      const drawer = target('drawer')
      drawer.setAttribute('data-help-drawer', '')
      layOut(target('new'), nearEdge)
      expect(showHelpTarget('new', { label: 'Open New order' })).toBe('shown')
      expect(parseFloat(tagOf('new').style.left) + 300).toBeLessThanOrEqual(window.innerWidth - 56)
    })

    it('uses the whole width without a drawer, or when the strip is out of the way', () => {
      layOut(target('new'), nearEdge)
      showHelpTarget('new', { label: 'Open New order' })
      expect(parseFloat(tagOf('new').style.left)).toBe(window.innerWidth - 300 - 8)
      const drawer = target('drawer')
      drawer.setAttribute('data-help-drawer', '')
      layOut(target('under'), { ...nearEdge, left: 930 })
      showHelpTarget('under', { label: 'Open New order' })
      expect(parseFloat(tagOf('under').style.left)).toBe(window.innerWidth - 300 - 8)
    })
  })

  describe('a target that several elements carry (a row action)', () => {
    it('points at the first one in view, not at a row scrolled out of its list', () => {
      const list = target('list')
      list.style.overflowY = 'auto'
      layOut(list, { top: 100, left: 0, width: 500, height: 300 })
      const rows = [60, 140, 180].map(top => {
        const el = target('row-approve')
        list.appendChild(el)
        layOut(el, { top, left: 10, width: 40, height: 30 })
        el.scrollIntoView = vi.fn()
        return el
      })
      expect(showHelpTarget('row-approve')).toBe('shown')
      const hole = document.querySelector('[data-help-spotlight]')!.firstElementChild as HTMLElement
      expect(hole.style.top).toBe(`${140 - 8}px`)
      rows.forEach(r => expect(r.scrollIntoView).not.toHaveBeenCalled())
    })

    it('scrolls to the first one when none is in view, also inside a scrolling list', () => {
      const list = target('list')
      list.style.overflowY = 'auto'
      layOut(list, { top: 100, left: 0, width: 500, height: 300 })
      const [first, second] = [420, 460].map(top => {
        const el = target('row-approve')
        list.appendChild(el)
        layOut(el, { top, left: 10, width: 40, height: 30 })
        el.scrollIntoView = vi.fn()
        return el
      })
      expect(showHelpTarget('row-approve')).toBe('shown')
      expect(first!.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'center' }))
      expect(second!.scrollIntoView).not.toHaveBeenCalled()
    })

    it('finds one id among several on an element that stands for them (a "⋯" menu)', () => {
      layOut(target('orders-export orders-refresh'))
      expect(showHelpTarget('orders-refresh')).toBe('shown')
      expect(showHelpTarget('orders')).toBe('missing')
    })
  })

  it('useHelpTarget returns the attribute', () => {
    function Marked() {
      return <button {...useHelpTarget('new-order')}>New</button>
    }
    render(<Marked />)
    expect(screen.getByRole('button', { name: 'New' })).toHaveAttribute('data-help-target', 'new-order')
  })

  it('HelpShowOnScreen says "Not on screen now" for 2 s when the target is missing', () => {
    vi.useFakeTimers()
    try {
      render(<HelpShowOnScreen target='gone' />, { wrapper })
      const button = screen.getByRole('button', { name: 'Show on screen' })
      fireEvent.click(button)
      expect(button).toHaveTextContent('Not on screen now')
      act(() => vi.advanceTimersByTime(2000))
      expect(button).toHaveTextContent('Show on screen')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('HelpDrawer redesign', () => {
  const article: HelpArticle = {
    id: 'orders-guide',
    title: 'Orders',
    eyebrow: 'Sales · Orders',
    summary: 'Create, track and close orders.',
    checkedAt: '2026-11-03',
    sections: [
      { id: 'steps', label: 'Steps' },
      { id: 'faq', label: 'FAQ', count: 2 },
    ],
    content: (
      <>
        <HelpSection id='steps' title='Steps'>
          <HelpSteps steps={[{ title: 'Open New order', body: 'Top right.', chips: ['New order'], target: 'new-order' }]} />
        </HelpSection>
        <HelpSection id='faq' title='FAQ' aside='2 questions'>
          <HelpFaq items={[{ question: 'Q1', answer: 'A1' }]} />
        </HelpSection>
      </>
    ),
  }

  function open(props: Partial<Parameters<typeof HelpDrawer>[0]> = {}, a: HelpArticle = article) {
    mockSearch = 'help=orders'
    return render(<HelpDrawer getArticles={() => [a]} {...props} />, { wrapper })
  }

  it('renders the header (eyebrow, title, icon tile), the lead and the section pills', () => {
    open()
    const dialog = screen.getByRole('dialog', { name: 'Help' })
    const header = dialog.querySelector('[data-slot="help-header"]') as HTMLElement
    expect(header).toHaveTextContent('Sales · Orders')
    expect(within(header).getByRole('heading', { name: 'Orders' })).toBeInTheDocument()
    expect(within(header).getByTestId('icon-bookopen')).toBeInTheDocument()
    const nav = within(header).getByRole('navigation', { name: 'Sections of this guide' })
    expect(within(nav).getAllByRole('link').map(l => l.textContent)).toEqual(['Steps', 'FAQ2'])
    expect(within(nav).getByRole('link', { name: 'Steps' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Create, track and close orders.')).toHaveClass('text-base', 'leading-relaxed')
  })

  it('the footer shows the date-only "Updated on" day, whatever the time zone', () => {
    open()
    // 2026-11-03 at UTC midnight is Nov 2 west of UTC: the civil day must not shift
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Updated on Nov 03, 2026')
  })

  it('calls onFeedback once and thanks for the rest of the session', () => {
    const onFeedback = vi.fn()
    const { unmount } = open({ onFeedback }, { ...article, id: 'feedback-once' })
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
    expect(onFeedback).toHaveBeenCalledTimes(1)
    expect(onFeedback).toHaveBeenCalledWith('feedback-once', true)
    expect(screen.queryByRole('button', { name: 'No' })).not.toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Thanks for the feedback')
    unmount()
    open({ onFeedback }, { ...article, id: 'feedback-once' })
    expect(screen.queryByRole('button', { name: 'Yes' })).not.toBeInTheDocument()
    expect(onFeedback).toHaveBeenCalledTimes(1)
  })

  it('no footer without onFeedback and checkedAt', () => {
    open({}, { ...article, checkedAt: undefined })
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
  })

  it('a dialog article shows the parent banner and the "Dialog · parent" eyebrow', () => {
    open({}, { id: 'new-order-dialog', title: 'New order', parent: { title: 'Orders', href: '/help/orders' } })
    expect(screen.getByText('Part of the guide Orders')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See the full guide' })).toHaveAttribute('href', '/help/orders')
    expect(screen.getByText('Dialog · Orders')).toBeInTheDocument()
  })

  it('with a search tab there is no second Search button: the tab focuses its input', async () => {
    const user = userEvent.setup()
    open({ searchable: true, extraTab: { label: 'Search', search: true, content: <input aria-label='Query' /> } })
    expect(screen.queryByRole('button', { name: 'Search help' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Search' }))
    expect(screen.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'true')
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Query' })).toHaveFocus())
  })

  it('arrow keys reach the search tab without leaving the tab list', async () => {
    const user = userEvent.setup()
    open({ extraTab: { label: 'Search', search: true, content: <input aria-label='Query' /> } })
    act(() => screen.getByRole('tab', { name: 'On this screen' }).focus())
    await user.keyboard('{ArrowRight}')
    const tab = screen.getByRole('tab', { name: 'Search' })
    expect(tab).toHaveAttribute('aria-selected', 'true')
    await act(() => new Promise(r => setTimeout(r, 50)))
    expect(tab).toHaveFocus()
  })

  it('"Show on screen" collapses the drawer to a strip; the strip restores it', () => {
    const page = document.createElement('button')
    page.setAttribute('data-help-target', 'new-order')
    page.setAttribute('data-test-target', '')
    document.body.appendChild(page)
    layOut(page)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Show on screen' }))
    const drawer = screen.getByRole('dialog', { name: 'Help' })
    expect(drawer).toHaveAttribute('data-peek')
    expect(document.querySelector('[data-help-spotlight]')).toHaveTextContent('Open New order')
    fireEvent.click(within(drawer).getByRole('button', { name: 'Show the help again' }))
    expect(drawer).not.toHaveAttribute('data-peek')
    expect(document.querySelector('[data-help-spotlight]')).toBeNull()
  })

  it('has no axe violations with every primitive', async () => {
    open(
      { onFeedback: () => {} },
      {
        ...article,
        content: (
          <>
            {article.content}
            <HelpSection id='more' title='More'>
              <HelpFieldCards fields={[{ name: 'Code', description: 'Unique.', required: true, caution: 'Fixed.' }]} />
              <HelpStatusList items={[{ label: 'Open', tone: 'info', description: 'Waiting.' }]} />
              <HelpExample title='Example' items={[{ label: 'Total', value: '$10', emphasis: true }]} />
              <HelpCallout tone='warning'>Careful.</HelpCallout>
              <HelpLinkGrid links={[{ title: 'New order', href: '/help/new' }]} />
              <HelpShortcuts items={[{ keys: [['Ctrl', 'K'], ['/']], description: 'Search' }]} />
              <p>
                Press <Kbd>N</Kbd>.
              </p>
            </HelpSection>
          </>
        ),
      }
    )
    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('HelpStatusList: a long label is not cut', () => {
    render(<HelpStatusList items={[{ label: 'Waiting for approval', tone: 'warning', description: 'x' }]} />)
    expect(screen.getByText('Waiting for approval')).not.toHaveClass('truncate')
  })
})
