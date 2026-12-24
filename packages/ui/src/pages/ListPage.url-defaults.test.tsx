import { StrictMode, useSyncExternalStore } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ListPage } from './ListPage'
import type { CrudConfig } from '../types/crud'

vi.unmock('../ui/dialog')
vi.unmock('../ui/button')
vi.unmock('../ui/input')
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => false }))
vi.mock('../data/InfiniteList', () => ({ InfiniteList: () => null }))

// A router whose searchParams follow push/replace
const url = vi.hoisted(() => ({ search: '', listeners: new Set<() => void>() }))
const go = (href: string) => {
  url.search = href.split('?')[1] ?? ''
  url.listeners.forEach(l => l())
}
const push = vi.fn(go)
const replace = vi.fn(go)
const router = { push, replace, refresh: vi.fn() }
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/tasks',
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        l => {
          url.listeners.add(l)
          return () => url.listeners.delete(l)
        },
        () => url.search
      )
    ),
}))
// jsdom has no layout: the list is visible
Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get: () => document.body })

interface Task {
  id: string
  title: string
  type?: string
  hours?: number
  secret?: string
}
const create = vi.fn(async (_: unknown) => ({ success: true, data: { id: '1' } }))

function open(search: string, urlDefaults: string[] | null = ['type', 'hours'], urlParam = 'create') {
  url.search = search
  const config: CrudConfig<Task> = {
    module: { name: 'tasks', title: 'Tasks', route: '/tasks' },
    list: { columns: [{ accessorKey: 'title', header: 'Title' }] },
    query: { queryKey: ['tasks'], queryFn: async () => ({ data: [], total: 0, page: 1, totalPages: 0 }) },
    form: {
      sections: [
        {
          label: 'Task',
          fields: [
            { name: 'title', label: 'Title', type: 'text' },
            { name: 'type', label: 'Type', type: 'text' },
            { name: 'hours', label: 'Hours', type: 'text' },
            { name: 'secret', label: 'Secret', type: 'text' },
          ],
        },
      ],
    },
    mutations: { create: { mutationFn: create } },
    dialogs: { create: { title: 'New task', urlParam, defaultValues: { title: 'Call', type: 'call' }, urlDefaults: urlDefaults ?? undefined } },
  }
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <ListPage<Task> config={config} />
      </QueryClientProvider>
    </StrictMode>
  )
}
const dialog = () => screen.findByRole('dialog', { name: 'New task' }, { timeout: 10_000 })
const field = (name: string) => screen.getByRole('textbox', { name })
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
})

describe('ListPage dialogs.create.urlDefaults', () => {
  it('fills the named fields only, over defaultValues', async () => {
    open('create=1&type=visit&secret=x')
    await dialog()
    expect(field('Type')).toHaveValue('visit')
    expect(field('Title')).toHaveValue('Call')
    expect(field('Secret')).toHaveValue('')
  })

  it('fills nothing without urlDefaults', async () => {
    open('create=1&type=visit', null)
    await dialog()
    expect(field('Type')).toHaveValue('call')
  })

  it('leaves the address with `create`, keeps the rest, and the next "New" starts clean', async () => {
    const user = userEvent.setup()
    open('tab=2&create=1&type=visit&hours=3&secret=x')
    await dialog()
    await user.keyboard('{Escape}')
    await closed()
    await waitFor(() => expect(url.search).toBe('tab=2&secret=x'))

    await user.click(screen.getAllByRole('button', { name: /novo|adicionar/i })[0])
    await dialog()
    expect(field('Type')).toHaveValue('call')
  })

  it('is clean too when "New" is pressed before the address was', async () => {
    const user = userEvent.setup()
    open('create=1&type=visit')
    await dialog()
    await user.keyboard('{Escape}')
    await user.click((await screen.findAllByRole('button', { name: /novo|adicionar/i }))[0])
    await dialog()
    await waitFor(() => expect(field('Type')).toHaveValue('call'))
    await user.keyboard('{Escape}')
    await closed()
    await waitFor(() => expect(url.search).toBe(''))
  })

  it('a param of the same name stays when the button opened the dialog', async () => {
    const user = userEvent.setup()
    open('type=visit')
    await user.click(screen.getAllByRole('button', { name: /novo|adicionar/i })[0])
    await dialog()
    expect(field('Type')).toHaveValue('call')
    await user.keyboard('{Escape}')
    await closed()
    await waitFor(() => expect(url.search).toBe('type=visit'))
  })

  it('follows the browser Back, and an own param name', async () => {
    open('', ['type'], 'newTask')
    act(() => go('?newTask=1&type=visit'))
    await dialog()
    expect(field('Type')).toHaveValue('visit')
    act(() => go(''))
    await closed()
    act(() => go('?newTask=1'))
    await dialog()
    expect(field('Type')).toHaveValue('call')
  })
})
