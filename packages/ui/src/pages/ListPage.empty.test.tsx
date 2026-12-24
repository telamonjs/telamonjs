import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { useDataTableStore } from '../stores/datatable-store'
import { ListPage } from './ListPage'
import type { ListPageProps } from './list-page/types'
import type { CrudConfig } from '../types/crud'

vi.unmock('../ui/dialog')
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

describe('ListPage with no results for the search and filters', () => {
  // `defaultValue` is the slice the list opens on: clearing goes back to it, not to "all"
  const toolbar = {
    filters: [
      {
        key: 'status',
        label: 'Status',
        allValue: 'all',
        defaultValue: 'PENDING',
        options: [
          { value: 'all', label: 'All' },
          { value: 'PENDING', label: 'Pending' },
          { value: 'DONE', label: 'Done' },
        ],
      },
    ],
  }
  const chip = { key: 'customer', label: 'Customer: Acme', onRemove: vi.fn() }
  const clearButton = () => screen.queryByRole('button', { name: 'Clear search and filters' })

  function setup(overrides: ListOverrides, props: Partial<ListPageProps<User>> = {}) {
    useDataTableStore.setState({ tables: {} })
    const queryFn = vi.fn(async () => ({ data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 }))
    const config = makeConfig(true, overrides)
    renderConfig({ ...config, query: { queryKey: ['users-no-results'], queryFn } }, props)
    return { queryFn }
  }
  const search = (text: string) =>
    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: text } })

  it('infinite list: names the term, and clearing empties the search and restores the filter defaults', async () => {
    const onClearFilters = vi.fn()
    const { queryFn } = setup({ toolbar }, { filtersPanel: <p>panel</p>, activeFilters: [chip], onClearFilters })
    search('zz top')
    fireEvent.click(screen.getByTestId('filter-button-DONE'))
    expect(await screen.findByRole('heading', { name: 'No results for “zz top”' })).toBeInTheDocument()
    await waitFor(() =>
      expect(queryFn).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'zz top', filters: { status: 'DONE' } })
      )
    )

    fireEvent.click(clearButton()!)
    await waitFor(() =>
      expect(queryFn).toHaveBeenLastCalledWith(expect.objectContaining({ filters: { status: 'PENDING' } }))
    )
    expect(useDataTableStore.getState().tables['/admin/users'].globalFilter).toBe('')
    expect(screen.getByPlaceholderText('Search...')).toHaveValue('')
    // the panel belongs to the app: its own clear, once, and no chip removed behind it
    expect(onClearFilters).toHaveBeenCalledTimes(1)
    expect(chip.onRemove).not.toHaveBeenCalled()
  })

  it.each(['table', 'cards'] as const)('paginated DataTable (%s): the same message and button', async view => {
    setup({ infiniteScroll: false })
    act(() => useDataTableStore.getState().setCurrentViewMode('/admin/users', view))
    search('zz')
    expect(await screen.findByRole('heading', { name: 'No results for “zz”' })).toBeInTheDocument()

    fireEvent.click(clearButton()!)
    expect(await screen.findByText('Nothing pending')).toBeInTheDocument()
    expect(clearButton()).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('Search...')).toHaveValue('')
  })

  it('paginated DataTable: the column filters are cleared too', async () => {
    setup({ infiniteScroll: false })
    act(() => useDataTableStore.getState().setColumnFilter('/admin/users', 'name', 'zz'))
    await screen.findByText('No results found')
    fireEvent.click(clearButton()!)
    expect(await screen.findByText('Nothing pending')).toBeInTheDocument()
  })

  it('panel chips without onClearFilters are removed one by one, except the ones that filter nothing', async () => {
    const all = { ...chip, key: 'region', isAll: true, onRemove: vi.fn() }
    const active = { ...chip, onRemove: vi.fn() }
    setup({}, { filtersPanel: <p>panel</p>, activeFilters: [active, all] })
    await screen.findByText('No results found')
    fireEvent.click(clearButton()!)
    expect(active.onRemove).toHaveBeenCalledTimes(1)
    expect(all.onRemove).not.toHaveBeenCalled()
  })

  it('a search typed right before clearing does not come back', async () => {
    setup({})
    search('zz')
    await screen.findByText('No results for “zz”')
    search('zz to')
    fireEvent.click(clearButton()!)
    await new Promise(resolve => setTimeout(resolve, 350)) // past the search debounce
    expect(screen.getByPlaceholderText('Search...')).toHaveValue('')
    expect(screen.getByText('Nothing pending')).toBeInTheDocument()
  })
})

describe('ListPage create button inside the empty state', () => {
  type Overrides = Partial<CrudConfig<User, { name: string }>>
  function setup(infiniteScroll: boolean, list: ListOverrides = {}, overrides: Overrides = {}, embedded = false) {
    useDataTableStore.setState({ tables: {} })
    renderConfig(
      {
        ...makeConfig(infiniteScroll, list),
        dialogs: { create: { title: 'New approval' } },
        ...overrides,
      } as CrudConfig<User, { name: string }>,
      { embedded },
    )
  }
  const emptyBox = async () => (await screen.findByText('Nothing pending')).parentElement as HTMLElement

  it.each([
    ['infinite', true, false, 'New'],
    ['paginated, embedded', false, true, 'New'],
    ['paginated', false, false, 'Add'],
  ])('%s: the same text as the toolbar button (%s)', async (_, infiniteScroll, embedded, label) => {
    setup(infiniteScroll, {}, {}, embedded)
    expect(within(await emptyBox()).getByRole('button', { name: label })).toBeInTheDocument()
  })

  it.each([true, false])('list.createLabel names it, and it opens the create dialog (infinite: %s)', async infinite => {
    setup(infinite, { createLabel: 'Request approval' })
    fireEvent.click(within(await emptyBox()).getByRole('button', { name: 'Request approval' }))
    // the dialog's chunk loads on the click
    expect(await screen.findByRole('dialog', {}, { timeout: 10_000 })).toBeInTheDocument()
  }, 15_000)

  it.each([
    ['no create dialog', { dialogs: undefined }, {}],
    ['permissions.create denied', { permissions: { can: () => false, create: 'approvals.create' } }, {}],
    ['toolbar.showAdd false (the page has its own button)', {}, { toolbar: { showAdd: false } }],
  ] as [string, Overrides, ListOverrides][])('none with %s', async (_, overrides, list) => {
    for (const infinite of [true, false]) {
      setup(infinite, list, overrides)
      expect(within(await emptyBox()).queryByRole('button')).not.toBeInTheDocument()
      cleanup()
    }
  })
})

describe('ListPage error state title (list.errorTitle)', () => {
  const failing = (infiniteScroll: boolean, list: ListOverrides) => ({
    ...makeConfig(infiniteScroll, list),
    query: {
      queryKey: ['users-error', String(infiniteScroll)],
      queryFn: async () => {
        throw new Error('Timeout')
      },
    },
  })

  it.each([true, false])('replaces the fixed title (infinite: %s)', async infinite => {
    renderConfig(failing(infinite, { errorTitle: 'Could not load the approvals' }))
    expect(await screen.findByText('Could not load the approvals')).toBeInTheDocument()
    expect(screen.queryByText('Failed to load data')).not.toBeInTheDocument()
    expect(screen.getByText('Timeout')).toBeInTheDocument()
  })

  it('without it, the default title stays', async () => {
    renderConfig(failing(true, {}))
    expect(await screen.findByText('Failed to load data')).toBeInTheDocument()
  })
})
