/** `dialogs.create.confirmSave` and `dialogs.edit.confirmSave`: a question between the validation and the request. */
import { useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { z } from 'zod'
import { DialogDefaultsProvider } from '../providers/DialogDefaultsProvider'
import { withAppMessages } from '../test/intl'
import type { CrudConfig } from '../types/crud'
import { CrudEditDialog } from '../components/dialog/crud-edit-dialog'
import { ListPage } from './ListPage'

vi.unmock('../ui/dialog')
vi.unmock('../ui/alert-dialog')
vi.unmock('../ui/button')
vi.unmock('../ui/input')
vi.unmock('../ui/label')
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => false }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
const row = { id: '7', name: 'Acme', plan: 'basic', openInvoices: 3 }
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/customers',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('../data/InfiniteList', () => ({ InfiniteList: () => null }))

type Customer = typeof row
const create = vi.fn()
const update = vi.fn()
const askEdit = vi.fn((values: Record<string, unknown>, item: Customer) =>
  values.plan === item.plan
    ? null
    : { title: 'Change the open invoices too?', description: `${item.openInvoices} of ${item.name}`, confirmText: 'Go on' }
)
const askCreate = vi.fn((values: Record<string, unknown>) => (values.plan === 'gold' ? { title: 'Create in gold?' } : undefined))

// ListPage draws the same CrudEditDialog
function Edit({ config }: { config: CrudConfig<Customer> }) {
  const [shown, setShown] = useState(true)
  return <CrudEditDialog<Customer> config={config} id='7' open={shown} onOpenChange={setShown} />
}

async function open(dialog: 'create' | 'edit', confirmHeader?: 'tinted') {
  const config: CrudConfig<Customer> = {
    module: { name: 'customers', title: 'Customers', route: '/customers' },
    list: { columns: [{ accessorKey: 'name', header: 'Name' }] },
    query: { queryKey: ['customers'], queryFn: async () => ({ data: [row], total: 1, page: 1, totalPages: 1 }) },
    form: {
      validation: z.object({ name: z.string().min(2, 'Too short'), plan: z.string().optional() }),
      sections: [{ label: 'Customer', fields: [{ name: 'name', label: 'Name', type: 'text' }, { name: 'plan', label: 'Plan', type: 'text' }] }],
    },
    mutations: {
      getForEdit: async () => row,
      create: { mutationFn: create },
      update: { mutationFn: update },
    },
    dialogs: {
      create: { title: 'New customer', confirmSave: askCreate, submitActions: [{ label: 'Save as gold', values: { plan: 'gold' } }] },
      edit: { title: 'Edit customer', confirmSave: askEdit },
    },
  }
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DialogDefaultsProvider confirmHeader={confirmHeader}>
        {dialog === 'edit' ? <Edit config={config} /> : <ListPage<Customer> config={config} />}
      </DialogDefaultsProvider>
    </QueryClientProvider>,
    { wrapper: withAppMessages({}) }
  )
  const user = userEvent.setup()
  if (dialog === 'create') await user.click((await screen.findAllByRole('button', { name: /new|add/i }))[0]!)
  await screen.findByRole('textbox', { name: 'Name' }, { timeout: 8_000 })
  return user
}
const field = (name: string) => screen.getByRole('textbox', { name })
const submit = () => screen.getByTestId('form-submit-button')
const question = () => screen.queryByRole('alertdialog')

beforeEach(() => {
  vi.clearAllMocks()
  create.mockResolvedValue({ success: true, data: row })
  update.mockResolvedValue({ success: true, data: row })
})

describe('confirmSave', () => {
  it('edit: no question when it answers nothing', async () => {
    const user = await open('edit')
    await user.type(field('Name'), ' Ltd')
    await user.click(submit())
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(question()).toBeNull()
    expect(askEdit).toHaveBeenCalledWith({ name: 'Acme Ltd', plan: 'basic' }, expect.objectContaining({ openInvoices: 3 }))
  })

  it('edit: comes after the validation; Cancel sends nothing, keeps the form and gives the focus back', async () => {
    const user = await open('edit')
    await user.clear(field('Plan'))
    await user.type(field('Plan'), 'gold')
    await user.clear(field('Name'))
    await user.click(submit())
    expect((await screen.findAllByText('Too short')).length).toBeGreaterThan(0)
    expect(askEdit).not.toHaveBeenCalled()

    await user.type(field('Name'), 'Acme')
    await user.click(submit())
    const dialog = await screen.findByRole('alertdialog', { name: 'Change the open invoices too?' })
    expect(dialog).toHaveAccessibleDescription('3 of Acme')
    expect((await axe(dialog)).violations).toEqual([])
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(question()).toBeNull())
    expect(update).not.toHaveBeenCalled()
    // it was not leaving: no other question, and the dialog is there
    expect(field('Plan')).toHaveValue('gold')
    await waitFor(() => expect(submit()).toHaveFocus())

    await user.click(submit())
    await user.click(await screen.findByRole('button', { name: 'Go on' }))
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('edit: Escape answers no; a request that fails leaves the form there to try again', async () => {
    update.mockRejectedValueOnce(new Error('Down'))
    const user = await open('edit')
    await user.type(field('Plan'), '+{Enter}')
    await screen.findByRole('alertdialog')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(question()).toBeNull())
    expect(field('Plan')).toHaveValue('basic+')
    for (const calls of [1, 2]) {
      await user.click(submit())
      await user.click(await screen.findByRole('button', { name: 'Go on' }))
      await waitFor(() => expect(update).toHaveBeenCalledTimes(calls))
      if (calls === 1) expect((await screen.findAllByText('Down')).length).toBeGreaterThan(0)
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('create: gets what the pressed button sets, in the look of the app', async () => {
    const user = await open('create', 'tinted')
    await user.type(field('Name'), 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save as gold' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Create in gold?' })
    expect(dialog.querySelector('[data-slot=confirm-header]')).not.toBeNull()
    expect(askCreate).toHaveBeenLastCalledWith({ name: 'Acme', plan: 'gold' })
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]![0]).toMatchObject({ plan: 'gold' })
  })
})
