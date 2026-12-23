/**
 * useUrlSync writes that race a navigation. The router mock only records what
 * was asked: a navigation "lands" when the test says so, as in Next, where the
 * snapshot of `useSearchParams` changes some time after `router.push`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMemo, useSyncExternalStore } from 'react'
import { act, renderHook } from '@testing-library/react'
import { useUrlSync } from './useUrlSync'

const PATH = '/admin/orders'
let search = new URLSearchParams()
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ ...nav, refresh: vi.fn() }),
  usePathname: () => PATH,
  // As in Next: every component gets an object of its own
  useSearchParams: () => {
    const current = useSyncExternalStore(subscribe, () => search)
    return useMemo(() => new URLSearchParams(current), [current])
  },
}))

/** The navigation to `query` commits: the address bar, then the snapshot */
const land = (query: string) =>
  act(() => {
    window.history.replaceState(null, '', `${PATH}?${query}`)
    search = new URLSearchParams(query)
    listeners.forEach(fn => fn())
  })

const REPLACE = { replace: true }
const NO_SCROLL = { scroll: false }

beforeEach(() => {
  land('tab=a')
  nav.push.mockClear()
  nav.replace.mockClear()
})

/** Two components of the page: the tabs and the list */
const setup = () => {
  const tabs = renderHook(() => useUrlSync())
  const list = renderHook(() => useUrlSync())
  return {
    tabs: tabs.result,
    list: list.result,
    unmount: () => [tabs, list].forEach(h => h.unmount()),
  }
}

describe('useUrlSync: a write that races a navigation', () => {
  it('a late replace keeps the tab of a push in flight, and its history entry', () => {
    const { tabs, list } = setup()
    act(() => tabs.current.setParam('tab', 'b'))
    expect(nav.push).toHaveBeenLastCalledWith(`${PATH}?tab=b`, NO_SCROLL)

    // Next discards the push when this one starts: as a replace, Back would skip tab a
    act(() => list.current.setParam('search', 'acme', REPLACE))
    expect(nav.replace).not.toHaveBeenCalled()
    expect(nav.push).toHaveBeenLastCalledWith(`${PATH}?tab=b&search=acme`, NO_SCROLL)

    // Landed: the next replace is a replace again
    land('tab=b&search=acme')
    act(() => list.current.setParam('search', 'acme inc', REPLACE))
    expect(nav.replace).toHaveBeenLastCalledWith(`${PATH}?tab=b&search=acme+inc`, NO_SCROLL)
  })

  it('an earlier write landing does not forget the tab still in flight', () => {
    const { tabs, list } = setup()
    act(() => list.current.setParam('search', 'ac', REPLACE))
    act(() => tabs.current.setParam('tab', 'b'))
    land('tab=a&search=ac')

    act(() => list.current.setParam('search', 'acme', REPLACE))
    expect(nav.push).toHaveBeenLastCalledWith(`${PATH}?tab=b&search=acme`, NO_SCROLL)
  })

  it('a component that mounts while the tab is loading does not forget it', () => {
    const { tabs, list } = setup()
    act(() => tabs.current.setParam('tab', 'b'))
    renderHook(() => useUrlSync())
    act(() => list.current.setParam('search', 'acme', REPLACE))
    expect(nav.push).toHaveBeenLastCalledWith(`${PATH}?tab=b&search=acme`, NO_SCROLL)
  })

  it('a navigation that never landed is forgotten when the page unmounts', () => {
    const first = setup()
    act(() => first.tabs.current.setParam('tab', 'b'))
    first.unmount()
    const second = setup()
    act(() => second.tabs.current.setParam('tab', 'b'))
    expect(nav.push).toHaveBeenCalledTimes(2)
  })

  it('builds on the address bar when window.history changed it before the snapshot did', () => {
    const { list } = setup()
    window.history.pushState(null, '', `${PATH}?tab=b`)

    act(() => list.current.setParam('search', 'acme', REPLACE))
    expect(nav.replace).toHaveBeenLastCalledWith(`${PATH}?tab=b&search=acme`, NO_SCROLL)
    // The snapshot catches up with the tab; the search is still in flight
    land('tab=b')
    act(() => list.current.setParam('status', 'open', REPLACE))
    expect(nav.replace).toHaveBeenLastCalledWith(`${PATH}?tab=b&search=acme&status=open`, NO_SCROLL)
  })

  it('a setter kept from an old render writes over the current URL', () => {
    const { list } = setup()
    const { setParam } = list.current
    land('tab=b')
    land('tab=c')

    act(() => setParam('search', 'acme', REPLACE))
    expect(nav.replace).toHaveBeenLastCalledWith(`${PATH}?tab=c&search=acme`, NO_SCROLL)
  })

  it('after Back, a write builds on the URL the user went back to', () => {
    const { tabs, list } = setup()
    act(() => tabs.current.setParam('tab', 'b'))
    act(() => tabs.current.setParam('tab', 'c'))
    land('tab=c')
    land('tab=b')

    act(() => list.current.setParam('search', 'acme', REPLACE))
    expect(nav.replace).toHaveBeenLastCalledWith(`${PATH}?tab=b&search=acme`, NO_SCROLL)
  })

  it('a write undone before it landed is not kept for a later URL', () => {
    const { list } = setup()
    act(() => list.current.setParam('status', 'open', REPLACE))
    // Back to the committed URL: Next never changes the snapshot for this one
    act(() => list.current.setParam('status', null, REPLACE))
    land('tab=a&status=open') // a link

    act(() => list.current.setParam('search', 'acme', REPLACE))
    expect(nav.replace).toHaveBeenLastCalledWith(`${PATH}?tab=a&status=open&search=acme`, NO_SCROLL)
  })

  it('does nothing once the user is on another page', () => {
    const { list, unmount } = setup()
    const { setParam } = list.current
    window.history.pushState(null, '', '/admin/customers')
    act(() => setParam('search', 'acme', REPLACE))
    unmount()
    act(() => setParam('search', 'acme', REPLACE))
    expect(nav.replace).not.toHaveBeenCalled()
    expect(nav.push).not.toHaveBeenCalled()
  })
})
