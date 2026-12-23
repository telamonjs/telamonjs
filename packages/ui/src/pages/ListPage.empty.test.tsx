import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { ListPage } from './ListPage'
import type { ListPageProps } from './list-page/types'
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

function renderConfig(
  config: CrudConfig<User, { name: string }>,
  props: Partial<ListPageProps<User>> = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale='en' messages={telamonjsMessages.en}>
        <ListPage<User> config={config} {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  )
}

describe('ListPage empty description by create permission (list.emptyDescriptionReadOnly)', () => {
  const both = { emptyDescription: 'Add the first approval.', emptyDescriptionReadOnly: 'Approvals show up here.' }

  it('without the "New" button it shows the read-only text', async () => {
    renderPage(true, both)
    expect(await screen.findByText('Approvals show up here.')).toBeInTheDocument()
    expect(screen.queryByText('Add the first approval.')).not.toBeInTheDocument()
  })

  it('with the "New" button it shows emptyDescription', async () => {
    const config = makeConfig(true, both)
    renderConfig({ ...config, dialogs: { create: { title: 'New' } } } as typeof config)
    expect(await screen.findByText('Add the first approval.')).toBeInTheDocument()
    expect(screen.queryByText('Approvals show up here.')).not.toBeInTheDocument()
  })
})

describe('ListPage empty state with a toolbar filter on its defaultValue', () => {
  const status = (defaultValue: string) => ({
    toolbar: {
      filters: [
        {
          key: 'status',
          label: 'Status',
          allValue: 'all',
          defaultValue,
          options: [
            { value: 'all', label: 'All' },
            { value: 'PENDING', label: 'Pending' },
            { value: 'DONE', label: 'Done' },
          ],
        },
      ],
    },
  })

  it('opening on the default is not "filtered": the custom empty texts show', async () => {
    renderPage(true, status('PENDING'))
    expect(await screen.findByText('Nothing pending')).toBeInTheDocument()
    expect(screen.queryByText('No results found')).not.toBeInTheDocument()
  })
})

describe('ListPage empty state with a filter of the Filters panel (activeFilters)', () => {
  const chip = { key: 'customer', label: 'Customer: Acme', onRemove: vi.fn() }

  it.each([
    ['InfiniteList', true],
    ['paginated DataTable', false],
  ])('%s: an active panel filter says "no results"', async (_, infiniteScroll) => {
    renderConfig(makeConfig(infiniteScroll), { filtersPanel: <p>panel</p>, activeFilters: [chip] })
    expect(await screen.findByText('No results found')).toBeInTheDocument()
    expect(screen.queryByText('Nothing pending')).not.toBeInTheDocument()
  })

  it.each(['isDefault', 'isAll'])('a chip that is not a search (%s): the custom empty texts show', async flag => {
    renderConfig(makeConfig(true), {
      filtersPanel: <p>panel</p>,
      activeFilters: [{ ...chip, [flag]: true }],
    })
    expect(await screen.findByText('Nothing pending')).toBeInTheDocument()
    expect(screen.queryByText('No results found')).not.toBeInTheDocument()
  })
})
