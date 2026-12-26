import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ListPage } from '../../pages/ListPage'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import type { CrudConfig } from '../../types/crud'
import { AdminForm } from '../forms/AdminForm'
import { CrudEditDialog } from './crud-edit-dialog'
import { CrudViewDialog } from './crud-view-dialog'

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/button')
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => false }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('../../data/InfiniteList', () => ({ InfiniteList: () => null }))

type Order = { id: string; name: string }
const fields = [{ name: 'name', label: 'Name', type: 'text' as const }]
const config = (buttonIcons?: boolean): CrudConfig<Order> => ({
  module: { name: 'orders', title: 'Orders', route: '/orders' },
  list: { columns: [{ accessorKey: 'name', header: 'Name' }] },
  query: { queryKey: ['orders'], queryFn: async () => ({ data: [], total: 0, page: 1, totalPages: 0 }) },
  form: { sections: [{ label: 'Order', fields }] },
  mutations: {
    create: { mutationFn: vi.fn() },
    update: { mutationFn: vi.fn() },
    getForEdit: async () => ({ id: '1', name: 'Order 1' }),
  },
  dialogs: {
    create: { title: 'New order', buttonIcons },
    edit: { title: 'Edit order', buttonIcons },
    view: {
      title: 'Order',
      buttonIcons,
      portal: {
        sections: () => [{ value: 'data', label: 'Data', content: 'Data', edit: { fields } }],
        defaultSection: 'data',
        onSaveSection: vi.fn(),
      },
    },
  },
})

const opened = {
  create: async (c: CrudConfig<Order>, wrap: (ui: ReactNode) => ReactNode) => {
    render(
      <QueryClientProvider client={new QueryClient()}>{wrap(<ListPage<Order> config={c} />)}</QueryClientProvider>
    )
    await userEvent.click((await screen.findAllByRole('button', { name: /novo|adicionar/i }))[0]!)
  },
  edit: async (c: CrudConfig<Order>, wrap: (ui: ReactNode) => ReactNode) => {
    render(wrap(<CrudEditDialog<Order> config={c as never} id='1' open onOpenChange={() => {}} />))
  },
  'section edit': async (c: CrudConfig<Order>, wrap: (ui: ReactNode) => ReactNode) => {
    render(wrap(<CrudViewDialog<Order> config={c as never} id='1' open onOpenChange={() => {}} />))
    await userEvent.click(await screen.findByTestId('content-portal-edit-data', {}, { timeout: 10_000 }))
  },
}
const icons = async () => {
  const save = await screen.findByTestId('form-submit-button', {}, { timeout: 10_000 })
  return [screen.getByTestId('form-cancel-button'), save].map(b => b.querySelectorAll('svg').length)
}
const plain = (ui: ReactNode) => ui
const without = (ui: ReactNode) => <DialogDefaultsProvider buttonIcons={false}>{ui}</DialogDefaultsProvider>

describe.each(Object.entries(opened))('buttonIcons: %s', (_, open) => {
  it('icons by default', async () => {
    await open(config(), plain)
    expect(await icons()).toEqual([1, 1])
  })

  it('none with `buttonIcons: false`', async () => {
    await open(config(false), plain)
    expect(await icons()).toEqual([0, 0])
  })

  it('none by the app default', async () => {
    await open(config(), without)
    expect(await icons()).toEqual([0, 0])
  })
})

it('a dialog with `buttonIcons: true` wins over the app default', async () => {
  await opened.edit(config(true), without)
  expect(await icons()).toEqual([1, 1])
})

it('a nested provider without `buttonIcons` keeps the outer default, for a form on a page too', async () => {
  render(without(<DialogDefaultsProvider><AdminForm fields={fields} onSubmitValues={vi.fn()} /></DialogDefaultsProvider>))
  expect(await icons()).toEqual([0, 0])
})
