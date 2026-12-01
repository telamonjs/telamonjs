import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { ListPage } from './ListPage'
import type { CrudConfig } from '../types/crud'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/users',
  useSearchParams: () => new URLSearchParams(),
}))

type User = { id: string; name: string }
type ListOverrides = Partial<CrudConfig<User, { name: string }>['list']>
const makeConfig = (infiniteScroll: boolean, overrides: ListOverrides = {}): CrudConfig<User, { name: string }> => ({
  module: { name: 'users', title: 'Users', description: 'd', route: '/admin/users' },
  list: {
    title: 'Users',
    description: 'd',
    columns: [{ accessorKey: 'name', header: 'Name' }],
    infiniteScroll,
    emptyTitle: 'Nothing pending',
    emptyDescription: 'Approvals show up here.',
    ...overrides,
  },
  form: { sections: [], validation: undefined as never },
  query: {
    queryKey: ['users-empty', String(infiniteScroll)],
    queryFn: async () => ({ data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 }),
  },
  mutations: {} as never,
})

function renderPage(infiniteScroll: boolean, overrides: ListOverrides = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale='en' messages={telamonjsMessages.en}>
        <ListPage<User> config={makeConfig(infiniteScroll, overrides)} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  )
}

describe('ListPage custom empty state (list.emptyTitle / emptyDescription)', () => {
  it('paginated DataTable shows the custom texts', async () => {
    renderPage(false)
    expect(await screen.findByText('Nothing pending')).toBeInTheDocument()
    expect(screen.getByText('Approvals show up here.')).toBeInTheDocument()
  })

  it('InfiniteList shows the custom texts as an h2', async () => {
    renderPage(true)
    expect(await screen.findByRole('heading', { level: 2, name: 'Nothing pending' })).toBeInTheDocument()
  })
})

describe('ListPage empty-state icon (list.emptyIcon)', () => {
  it.each([
    ['InfiniteList', true],
    ['paginated DataTable', false],
  ])('%s draws the named icon instead of the generic list icon', async (_, infiniteScroll) => {
    renderPage(infiniteScroll, { emptyIcon: 'Package' })
    // the empty state: icon, title and description in one box (the toolbar has icons of its own)
    const empty = (await screen.findByText('Nothing pending')).parentElement as HTMLElement
    expect(empty.querySelector('[data-icon="Package"]')).toBeInTheDocument()
    expect(empty.querySelector('[data-icon="List"]')).not.toBeInTheDocument()
  })

  it('without it, the generic list icon stays', async () => {
    renderPage(true)
    const empty = (await screen.findByText('Nothing pending')).parentElement as HTMLElement
    expect(empty.querySelector('[data-icon="List"]')).toBeInTheDocument()
  })
})
