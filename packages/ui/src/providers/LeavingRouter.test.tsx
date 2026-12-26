import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useContext,
  useEffect,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import { fireEvent, render, renderHook } from '@testing-library/react'
import { LeavingRouter } from './LeavingRouter'
import { setLeaving, writeAddress } from '../hooks/address'

type Router = NonNullable<ComponentProps<typeof AppRouterContext.Provider>['value']>
const router = { push: vi.fn(), replace: vi.fn(), back: vi.fn(), bfcacheId: '7' } as unknown as Router

const useSeen = () => useContext(AppRouterContext)
const mount = (value: Router | null = router) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppRouterContext.Provider value={value}>
      <LeavingRouter>{children}</LeavingRouter>
    </AppRouterContext.Provider>
  )
  const { result, rerender } = renderHook(useSeen, { wrapper })
  return { router: () => result.current!, rerender }
}

/** The state a late write leaves in the entry: Next's own (it does not follow) or none (it does) */
const lateWrite = () => {
  writeAddress(new URL('?search=acme', window.location.href))
  return window.history.state as unknown
}

beforeEach(() => {
  window.history.replaceState({ __NA: true }, '', '/orders')
  // As in Next, which patches it
  window.history.pushState = window.history.pushState.bind(window.history)
})
afterEach(() => {
  delete (window.history as Partial<History>).pushState
  setLeaving()
  vi.clearAllMocks()
})

describe('LeavingRouter', () => {
  // Chromium calls them in the order they were added, capture or not
  it('listens to Back before Next does, on the first load', () => {
    const add = vi.spyOn(window, 'addEventListener')
    const nextListener = vi.fn()
    function NextRouter() {
      useEffect(() => window.addEventListener('popstate', nextListener), [])
      return <LeavingRouter>{null}</LeavingRouter>
    }
    render(<NextRouter />)
    const calls = add.mock.calls.filter(([type]) => type === 'popstate')
    expect(calls).toHaveLength(2)
    expect(calls[1][1]).toBe(nextListener)
    window.removeEventListener('popstate', nextListener)
    add.mockRestore()
  })

  it('passes every call and property on, and stays the same object', () => {
    const { router: used, rerender } = mount()
    const first = used()
    first.push('/invoices', { scroll: false })
    first.replace('/invoices')
    expect(router.push).toHaveBeenCalledWith('/invoices', { scroll: false })
    expect(router.replace).toHaveBeenCalledWith('/invoices', undefined)
    expect(first).toMatchObject({ back: router.back, bfcacheId: '7' })
    rerender()
    expect(used()).toBe(first)
  })

  it('a late write goes unseen by Next while a push to another page loads', () => {
    mount().router().push('/invoices')
    expect(lateWrite()).toEqual({ __NA: true })
  })

  it('a push that stays on the page leaves the next write as it was', () => {
    mount().router().push('/orders?tab=b')
    expect(lateWrite()).toBeNull()
  })

  it('the wait ends when the page arrives: coming back to the same page is not leaving it', () => {
    const at = (pathname: string) => (
      <PathnameContext.Provider value={pathname}>
        <LeavingRouter>
          <a href='/invoices' onClick={e => e.preventDefault()}>
            Invoices
          </a>
        </LeavingRouter>
      </PathnameContext.Provider>
    )
    const { rerender, getByText } = render(at('/orders'))
    fireEvent.click(getByText('Invoices'))
    expect(lateWrite()).toEqual({ __NA: true })
    for (const pathname of ['/invoices', '/orders']) {
      window.history.replaceState({ __NA: true }, '', pathname)
      rerender(at(pathname))
    }
    expect(lateWrite()).toBeNull()
  })

  it('without a router (Storybook, a test) renders the children', () => {
    expect(mount(null).router()).toBeNull()
  })
})
