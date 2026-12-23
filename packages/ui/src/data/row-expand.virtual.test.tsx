/**
 * An open row in the REAL virtualizer: the item is measured whole, again when its
 * content grows, and the scroll follows a row above the screen. Element sizes are
 * stubbed (jsdom has no layout); the browser's own behavior is checked by hand.
 */
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InfiniteList, type InfiniteListProps } from './InfiniteList'
import { withAppMessages } from '../test/intl'

vi.unmock('../ui/table')

type Item = { id: string; name: string }
const items: Item[] = Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, name: `Row ${i}` }))
const ROW = 40
const BOX = 400

/** Height of what a row opened, by row id. */
const opened: Record<string, number> = {}
let observers: { callback: ResizeObserverCallback; targets: Set<Element> }[] = []

const heightOf = (el: Element) => {
  const id = /Row (\d+)/.exec(el.textContent ?? '')?.[1]
  return el.tagName === 'TBODY' && id ? ROW + (el.children.length > 1 ? (opened[`r${id}`] ?? 0) : 0) : ROW
}
/** What the browser does after layout: reports each observed <tbody>. */
const layout = () =>
  act(() => {
    for (const { callback, targets } of [...observers]) {
      const entries = [...targets].filter(t => t.tagName === 'TBODY').map(target => ({ target }) as ResizeObserverEntry)
      if (entries.length > 0) callback(entries, {} as ResizeObserver)
    }
  })

const original = { ResizeObserver: global.ResizeObserver, rect: Element.prototype.getBoundingClientRect }
beforeEach(() => {
  observers = []
  for (const id of Object.keys(opened)) delete opened[id]
  global.ResizeObserver = class {
    targets = new Set<Element>()
    constructor(callback: ResizeObserverCallback) {
      observers.push({ callback, targets: this.targets })
    }
    observe(el: Element) {
      this.targets.add(el)
    }
    unobserve(el: Element) {
      this.targets.delete(el)
    }
    disconnect() {
      this.targets.clear()
    }
  } as unknown as typeof ResizeObserver
  Element.prototype.getBoundingClientRect = function () {
    return { height: heightOf(this), width: 800 } as DOMRect
  }
  for (const [key, value] of Object.entries({ offsetHeight: BOX, offsetWidth: 800, clientHeight: BOX, scrollHeight: 1e6 })) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value })
  }
  Element.prototype.scrollTo = function (this: Element, options?: ScrollToOptions | number) {
    if (typeof options === 'object') this.scrollTop = options.top ?? 0
  } as typeof Element.prototype.scrollTo
})
afterEach(() => {
  global.ResizeObserver = original.ResizeObserver
  Element.prototype.getBoundingClientRect = original.rect
  for (const key of ['offsetHeight', 'offsetWidth', 'clientHeight', 'scrollHeight']) {
    delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key]
  }
})

const List = (props: Partial<InfiniteListProps<Item>>) => (
  <InfiniteList<Item>
    columns={[{ accessorKey: 'name', header: 'Name' }]}
    data={items}
    total={200}
    isLoading={false}
    isFetchingNextPage={false}
    hasNextPage={false}
    fetchNextPage={vi.fn()}
    estimatedRowHeight={ROW}
    {...props}
  />
)
const expand = (...expandedIds: string[]) => ({ render: () => <p>open</p>, expandedIds })
const box = () => screen.getByRole('region')
const scrollTo = (top: number) =>
  act(() => {
    box().scrollTop = top
    box().dispatchEvent(new Event('scroll'))
  })
/** Total height of the list: the paddings plus the rendered items. */
const total = () => {
  const bodies = [...box().querySelectorAll('tbody')]
  const px = (el: Element) => parseFloat(el.querySelector('td')?.style.height || '0')
  return px(bodies[0]) + px(bodies.at(-1)!) + bodies.slice(1, -1).reduce((sum, el) => sum + heightOf(el), 0)
}

describe('an open row in the virtualizer', () => {
  it('counts the content in the height of the item, again when it grows', () => {
    opened.r2 = 100
    render(<List expand={expand('r2')} />, { wrapper: withAppMessages({}) })
    layout()
    scrollTo(2000) // away from it: the spacers alone hold its height
    expect(total()).toBe(200 * ROW + 100)
    scrollTo(0)
    opened.r2 = 260
    layout()
    scrollTo(2000)
    expect(total()).toBe(200 * ROW + 260)
  })

  it('moves the scroll with an open row above the screen, also while scrolling up', () => {
    opened.r2 = 20
    render(<List expand={expand('r2')} />, { wrapper: withAppMessages({}) })
    layout()
    scrollTo(420)
    scrollTo(400) // up, and still scrolling
    opened.r2 = 220
    layout()
    expect(box().scrollTop).toBe(600)
  })

  it('leaves the scroll alone when the row that grows is on screen', () => {
    opened.r12 = 20
    render(<List expand={expand('r12')} />, { wrapper: withAppMessages({}) })
    layout()
    scrollTo(400)
    layout()
    opened.r12 = 220
    layout()
    expect(box().scrollTop).toBe(400)
  })

  it('keeps the height with the row when a refetch moves it', () => {
    opened.r2 = 100
    const { rerender } = render(<List expand={expand('r2')} />, { wrapper: withAppMessages({}) })
    layout()
    const more = [...Array.from({ length: 3 }, (_, i) => ({ id: `n${i}`, name: `New ${i}` })), ...items]
    rerender(<List expand={expand('r2')} data={more} />)
    layout()
    scrollTo(2000) // the open row is out of the rendered window
    layout()
    expect(total()).toBe(203 * ROW + 100)
  })

  it('stripes by item, not by table row', () => {
    render(<List expand={expand('r0')} />, { wrapper: withAppMessages({}) })
    const row = (n: number) => screen.getByText(`Row ${n}`).closest('tr')!
    expect(row(0)).toHaveClass('bg-primary/10')
    expect(row(1)).toHaveClass('bg-muted/40')
    expect(row(2)).not.toHaveClass('bg-muted/40')
  })
})
