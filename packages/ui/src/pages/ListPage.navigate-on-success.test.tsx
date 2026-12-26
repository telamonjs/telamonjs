/**
 * The app navigates in `mutations.*.onSuccess` to a screen that is slow to come, from a dialog
 * with `urlParam`. In Next a navigation cancels the one in flight, so the list may not start one
 * of its own to take the dialog off the address.
 */
import { useMemo, useSyncExternalStore } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import type { CrudConfig } from '../types/crud'

vi.unmock('../ui/dialog')
vi.unmock('../ui/alert-dialog')
vi.unmock('../ui/button')
vi.unmock('../ui/input')
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

/** A router as Next's: one navigation at a time, a new one cancels the one in flight */
const next = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const router = {
    search: '',
    subscribe: (fn: () => void) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    land: (search: string) => {
      router.search = search
      listeners.forEach(fn => fn())
    },
    /** It is still following a `history.replaceState`: what is asked for now gets lost */
    settling: false,
    go: (url: string) => {
      if (router.settling) return
      clearTimeout(timer)
      const land = () => {
        native.call(window.history, null, '', url)
        if (url.startsWith('/orders')) router.land(window.location.search)
      }
      if (url.startsWith('/orders')) land()
      else timer = setTimeout(land, 900)
    },
  }
  const native = window.history.replaceState
  return { router, native, refresh: vi.fn() }
})
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: next.router.go, replace: next.router.go, refresh: next.refresh }),
  usePathname: () => '/orders',
  useSearchParams: () => {
    const search = useSyncExternalStore(next.router.subscribe, () => next.router.search)
    return useMemo(() => new URLSearchParams(search), [search])
  },
}))
vi.mock('../data/InfiniteList', () => ({ InfiniteList: () => null }))

interface Order {
  id: string
  code: string
}
const order: Order = { id: '1', code: 'ORD-1' }

function open(search: string, onSuccess?: () => void, submitActions?: { label: string; keepOpen: boolean }[]) {
  next.native.call(window.history, null, '', '/orders' + search)
  next.router.search = search
  const done = { mutationFn: async () => ({ success: true, data: order }), onSuccess }
  const config: CrudConfig<Order> = {
    module: { name: 'orders', title: 'Orders', route: '/orders' },
    list: { columns: [{ accessorKey: 'code', header: 'Code' }] },
    query: { queryKey: ['orders'], queryFn: async () => ({ data: [order], total: 1, page: 1, totalPages: 1 }) },
    form: { sections: [{ label: 'Order', fields: [{ name: 'code', label: 'Code', type: 'text' }] }] },
    mutations: { create: done, update: done, delete: done, getForEdit: async () => order, getForView: async () => order },
    dialogs: {
      create: { title: 'New', urlParam: 'create', submitActions },
      edit: { title: 'Edit', urlParam: 'edit' },
      view: { title: 'View', urlParam: 'view', renderContent: o => <p>{o.code}</p> },
    },
    actionsConfig: { standard: { view: true, edit: true, delete: true } },
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ListPage config={config} />
    </QueryClientProvider>
  )
  return userEvent.setup()
}
const wait = (ms: number) => act(() => new Promise(r => setTimeout(r, ms)))

beforeEach(() => {
  // Next follows `history.replaceState` too
  window.history.replaceState = (state, title, url) => {
    next.native.call(window.history, state, title, url)
    next.router.settling = true
    setTimeout(() => {
      next.router.settling = false
      next.router.land(window.location.search)
    })
  }
  Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get: () => document.body })
})
afterEach(() => {
  window.history.replaceState = next.native
  next.native.call(window.history, null, '', '/')
})

describe('ListPage: the app navigates when a mutation succeeds', () => {
  it.each(['create', 'edit'])('%s: arrives at a slow screen', async param => {
    const user = open(`?tab=2&${param}=1`, () => next.router.go('/invoices'))
    await user.type(await screen.findByRole('textbox', { name: 'Code' }, { timeout: 10_000 }), 'x')
    await user.click(screen.getByTestId('form-submit-button'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(window.location.search).toBe('?tab=2')
    await wait(1100)
    expect(window.location.pathname).toBe('/invoices')
  })

  // Next 15 forgets a `router.refresh()` in flight when the address changes
  it('edit without an onSuccess: the param is off the address before the route is refreshed', async () => {
    next.refresh.mockImplementation(() => void seen.push(window.location.search))
    const seen: string[] = []
    const user = open('?tab=2&edit=1')
    await user.type(await screen.findByRole('textbox', { name: 'Code' }, { timeout: 10_000 }), 'x')
    await user.click(screen.getByTestId('form-submit-button'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(seen).toEqual(['?tab=2'])
  })

  it('delete from the view dialog: arrives at a slow screen', async () => {
    const user = open('?view=1', () => next.router.go('/invoices'))
    await user.click(await screen.findByTestId('view-dialog-delete-button', {}, { timeout: 10_000 }))
    await user.click(screen.getByRole('alertdialog').querySelector('button:last-child')!)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await wait(1100)
    expect(window.location.pathname).toBe('/invoices')
  })

  it('a dialog that stays open (`keepOpen`) is not closed by it', async () => {
    const user = open('?create=1', () => undefined, [{ label: 'Save and new', keepOpen: true }])
    await user.type(await screen.findByRole('textbox', { name: 'Code' }, { timeout: 10_000 }), 'x')
    await user.click(screen.getByRole('button', { name: 'Save and new' }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Code' })).toHaveValue(''))
    await wait(50)
    expect(screen.getByRole('dialog', { name: 'New' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await wait(50)
    expect(window.location.search).toBe('')
  })
})
