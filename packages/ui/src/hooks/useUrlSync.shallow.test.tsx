/**
 * `shallow` writes: the address moves with the History API, without a request. The fake below does
 * what Next 15 and 16 do: one navigation at a time, `history.pushState/replaceState` patched so that
 * the snapshot follows, and a followed write drops the navigation in flight. A write that carries
 * Next's own state (`__NA`) is let through and not followed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StrictMode, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { LeavingRouter } from '../providers/LeavingRouter'
import { useUrlSync } from './useUrlSync'

const next = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const native = {
    pushState: window.history.pushState.bind(window.history),
    replaceState: window.history.replaceState.bind(window.history),
  }
  const app = {
    base: '',
    href: '/',
    pending: null as null | { href: string; push: boolean },
    native,
    subscribe: (fn: () => void) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    show: (href: string) => {
      app.href = href
      listeners.forEach(fn => fn())
    },
    push: vi.fn((href: string) => void (app.pending = { href, push: true })),
    replace: vi.fn((href: string) => void (app.pending = { href, push: false })),
    /** The navigation in flight arrives: the address, then the snapshot */
    land: () => {
      const nav = app.pending
      if (!nav) return
      app.pending = null
      native[nav.push ? 'pushState' : 'replaceState']({ __NA: true }, '', app.base + nav.href)
      app.show(nav.href)
    },
  }
  return app
})
vi.mock('next/navigation', () => ({
  useRouter: () => next,
  usePathname: () => useSyncExternalStore(next.subscribe, () => next.href).split('?')[0],
  useSearchParams: () => {
    const query = useSyncExternalStore(next.subscribe, () => next.href).split('?')[1] ?? ''
    return useMemo(() => new URLSearchParams(query), [query])
  },
}))

const follow = (write: History['pushState']): History['pushState'] => (state, unused, url) => {
  if (state?.__NA) return write(state, unused, url)
  write({ ...state, __NA: true }, unused, url)
  next.pending = null
  const { pathname, search } = window.location
  // Next's snapshot comes a moment after the address
  setTimeout(() => next.show(pathname.slice(next.base.length) + search))
}
const patch = () => {
  window.history.pushState = follow(next.native.pushState)
  window.history.replaceState = follow(next.native.replaceState)
}
const unpatch = () => {
  delete (window.history as Partial<History>).pushState
  delete (window.history as Partial<History>).replaceState
}

const start = (href: string, base = '') => {
  next.base = base
  next.pending = null
  next.native.replaceState({ __NA: true }, '', base + href)
  act(() => next.show(href))
  next.push.mockClear()
  next.replace.mockClear()
}
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 5)))
const back = async () => {
  const popped = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }))
  await act(async () => {
    window.history.back()
    await popped
    next.pending = null
    next.show(window.location.pathname.slice(next.base.length) + window.location.search)
  })
}
const address = () => window.location.pathname + window.location.search
const land = () => act(() => next.land())

const setup = (wrapper?: (props: { children: ReactNode }) => ReactNode) => {
  const tabs = renderHook(() => useUrlSync(), { wrapper }).result
  const list = renderHook(() => useUrlSync(), { wrapper }).result
  return { tabs, list }
}
const SHALLOW = { replace: true, shallow: true }

beforeEach(() => {
  patch()
  start('/orders?tab=a')
})
afterEach(() => {
  unpatch()
})

describe('useUrlSync: shallow writes', () => {
  it('moves the address at once, asks the router for nothing, and the snapshot follows', async () => {
    const { list } = setup()
    act(() => list.current.setParam('view', '1', { shallow: true }))
    expect(address()).toBe('/orders?tab=a&view=1')
    expect(next.push).not.toHaveBeenCalled()
    expect(next.replace).not.toHaveBeenCalled()
    await settle()
    expect(list.current.getParam('view')).toBe('1')
    await back()
    expect(address()).toBe('/orders?tab=a')
    expect(list.current.getParam('view')).toBeNull()
  })

  it('every setter takes it; without it they use the router', async () => {
    const { list } = setup()
    act(() => list.current.setParams({ a: 1, b: 2 }, SHALLOW))
    expect(address()).toBe('/orders?tab=a&a=1&b=2')
    act(() => list.current.clearParam('a', SHALLOW))
    expect(address()).toBe('/orders?tab=a&b=2')
    act(() => list.current.clearAllParams(SHALLOW))
    expect(address()).toBe('/orders')
    expect(next.replace).not.toHaveBeenCalled()
    await settle()

    act(() => list.current.setParam('a', 1, { replace: true }))
    expect(next.replace).toHaveBeenCalledWith('/orders?a=1', { scroll: false })
  })

  it('while a tab is loading: carries the tab, through the router, and Back finds the first tab', async () => {
    const { tabs, list } = setup()
    act(() => tabs.current.setParam('tab', 'b'))
    act(() => list.current.setParam('search', 'acme', SHALLOW))
    await settle()
    land()
    expect(address()).toBe('/orders?tab=b&search=acme')
    await back()
    expect(address()).toBe('/orders?tab=a')
    // Landed: the next one is shallow again
    next.push.mockClear()
    act(() => list.current.setParam('search', 'inc', SHALLOW))
    expect(address()).toBe('/orders?tab=a&search=inc')
    expect(next.push).not.toHaveBeenCalled()
  })

  it('a tab right after a shallow write keeps it, and Back finds it too', async () => {
    const { tabs, list } = setup()
    act(() => {
      list.current.setParam('search', 'acme', SHALLOW)
      tabs.current.setParam('tab', 'b')
    })
    expect(next.push).toHaveBeenCalledWith('/orders?tab=b&search=acme', { scroll: false })
    land()
    await settle()
    expect(address()).toBe('/orders?tab=b&search=acme')
    await back()
    expect(address()).toBe('/orders?tab=a&search=acme')
  })

  it.each([
    ['the filter first', true],
    ['the list first', false],
  ])('a filter (router) and the sort (shallow) in one tick, %s: one request with both, and its redirect wins', async (_, filterFirst) => {
    start('/orders?from=2026-03-01&kind=x')
    const { tabs: filters, list } = setup()
    const writes = [
      () => filters.current.setParams({ from: null, kind: null }, { replace: true }),
      () => list.current.setParam('sortBy', 'code', SHALLOW),
    ]
    act(() => (filterFirst ? writes : writes.reverse()).forEach(write => write()))
    await settle()
    expect(next.pending?.href).toBe('/orders?sortBy=code')
    // The server answers with its default period
    next.pending!.href = '/orders?sortBy=code&from=2026-01-01'
    land()
    expect(list.current.getAllParams()).toEqual({ sortBy: 'code', from: '2026-01-01' })
    act(() => list.current.setParam('page', 2, SHALLOW))
    expect(address()).toBe('/orders?sortBy=code&from=2026-01-01&page=2')
  })

  it('two in one tick both stay, one history entry each', async () => {
    const { tabs, list } = setup()
    act(() => {
      list.current.setParam('view', '1', { shallow: true })
      tabs.current.setParam('status', 'open', { shallow: true })
    })
    expect(address()).toBe('/orders?tab=a&view=1&status=open')
    await settle()
    act(() => list.current.setParam('page', 2, SHALLOW))
    expect(address()).toBe('/orders?tab=a&view=1&status=open&page=2')
    await settle()
    await back()
    expect(address()).toBe('/orders?tab=a&view=1')
  })

  it('a first snapshot landing between two writes does not undo the second', async () => {
    const { list } = setup()
    act(() => list.current.setParam('a', 1, SHALLOW))
    act(() => list.current.setParam('b', 2, SHALLOW))
    act(() => next.show('/orders?tab=a&a=1'))
    act(() => list.current.setParam('c', 3, SHALLOW))
    expect(address()).toBe('/orders?tab=a&a=1&b=2&c=3')
  })

  it('writes nothing for a page already left', () => {
    const { list } = setup()
    const { setParam } = list.current
    next.native.pushState({ __NA: true }, '', '/customers')
    act(() => setParam('search', 'acme', SHALLOW))
    expect(address()).toBe('/customers')
  })

  it('under StrictMode', async () => {
    const { list } = setup(StrictMode)
    act(() => list.current.setParam('view', '1', { shallow: true }))
    await settle()
    act(() => list.current.setParam('view', null, SHALLOW))
    await settle()
    expect(address()).toBe('/orders?tab=a')
    expect(list.current.getParam('view')).toBeNull()
  })

  it('keeps the base path and the locale prefix', async () => {
    start('/pt/orders?tab=a', '/backoffice')
    const { list } = setup()
    act(() => list.current.setParam('view', '1', { shallow: true }))
    expect(address()).toBe('/backoffice/pt/orders?tab=a&view=1')
    await settle()
    expect(list.current.getParam('view')).toBe('1')
  })

  it('before Next patches the history (the effects of the first load): the router', () => {
    unpatch()
    const { list } = setup()
    act(() => list.current.setParam('page', 1, SHALLOW))
    expect(next.replace).toHaveBeenCalledWith('/orders?tab=a&page=1', { scroll: false })
    expect(window.history.state).toEqual({ __NA: true })
  })

  describe('with a link to another page on its way', () => {
    const Link = ({ onClick }: { onClick?: () => void }) => (
      <a
        href='/invoices'
        onClick={e => {
          e.preventDefault()
          next.push('/invoices')
          onClick?.()
        }}
      >
        Invoices
      </a>
    )

    it('a late search does not cancel the link, and Back finds the search', async () => {
      render(<Link />)
      const { list } = setup()
      fireEvent.click(screen.getByText('Invoices'))
      act(() => list.current.setParam('search', 'acme', SHALLOW))
      await settle()
      expect(next.pending?.href).toBe('/invoices')
      expect(address()).toBe('/orders?tab=a&search=acme')
      land()
      expect(address()).toBe('/invoices')
      await back()
      expect(address()).toBe('/orders?tab=a&search=acme')
    })

    it.each([
      ['the list (shallow)', SHALLOW],
      ['a filter (router)', { replace: true }],
    ])('%s mounts after the click, and what it writes does not cancel the link', async (_, options) => {
      // As in an app: the provider is there from the first load, the list comes with its data
      render(
        <LeavingRouter>
          <Link />
        </LeavingRouter>
      )
      fireEvent.click(screen.getByText('Invoices'))
      const { list } = setup()
      act(() => list.current.setParam('sortBy', 'code', options))
      await settle()
      expect(next.pending?.href).toBe('/invoices')
      expect(address()).toBe('/orders?tab=a&sortBy=code')
      land()
      await back()
      expect(list.current.getParam('sortBy')).toBe('code')
    })

    it('a late filter does not cancel the link clicked while a tab was loading', async () => {
      render(<Link />)
      const { tabs, list } = setup()
      act(() => tabs.current.setParam('tab', 'b'))
      fireEvent.click(screen.getByText('Invoices'))
      act(() => list.current.setParam('kind', 'x', { replace: true }))
      await settle()
      expect(next.pending?.href).toBe('/invoices')
    })

    it('a link the app cancelled: the next click ends the wait, and the writes are followed', async () => {
      render(
        <LeavingRouter>
          <a href='/invoices' onClick={e => e.preventDefault()}>
            Preview
          </a>
          <button>Sort</button>
        </LeavingRouter>
      )
      fireEvent.click(screen.getByText('Preview'))
      const { list } = setup()
      fireEvent.click(screen.getByText('Sort'))
      act(() => list.current.setParam('sortBy', 'code', SHALLOW))
      await settle()
      expect(list.current.getParam('sortBy')).toBe('code')
    })

    it('the dialog the link is in closes with the same click: the link still arrives', async () => {
      start('/orders?view=1')
      const { list } = setup()
      render(<Link onClick={() => list.current.setParam('view', null, SHALLOW)} />)
      fireEvent.click(screen.getByText('Invoices'))
      await settle()
      expect(address()).toBe('/orders')
      expect(next.pending?.href).toBe('/invoices')
    })

    it('something opened after the link wins over it', async () => {
      render(<Link />)
      const { list } = setup()
      fireEvent.click(screen.getByText('Invoices'))
      act(() => list.current.setParam('view', '1', { shallow: true }))
      await settle()
      expect(next.pending).toBeNull()
      expect(list.current.getParam('view')).toBe('1')
      // and what comes later is followed again
      act(() => list.current.setParam('view', null, SHALLOW))
      await settle()
      expect(list.current.getParam('view')).toBeNull()
    })
  })
})
