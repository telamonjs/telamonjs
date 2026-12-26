/** `dialogs.create.renderContent`: the create dialog of the library around a flow of the app. */
import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useDialogDirty } from '../hooks/useDialogDirty'
import { withAppMessages } from '../test/intl'
import type { CreateDialogContentApi, ReadOnlyCrudConfig } from '../types/crud'
import { ListPage } from './ListPage'

vi.unmock('../ui/dialog')
vi.unmock('../ui/alert-dialog')
vi.unmock('../ui/button')
vi.unmock('../ui/input')
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => false }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/members',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('../data/InfiniteList', () => ({ InfiniteList: () => null }))

const queryFn = vi.fn(async () => ({ data: [] as { id: string }[], total: 0, page: 1, totalPages: 0 }))
const afterCreated = vi.fn()

function Flow({ close, created }: CreateDialogContentApi) {
  const [name, setName] = useState('')
  useDialogDirty(name !== '')
  return (
    <>
      <input aria-label='Person' value={name} onChange={e => setName(e.target.value)} />
      <button onClick={close}>Not now</button>
      <button onClick={() => void created().then(afterCreated)}>Finish</button>
    </>
  )
}

// no `form` and no `mutations`
const config: ReadOnlyCrudConfig<{ id: string }> = {
  module: { name: 'members', title: 'Members', route: '/members' },
  list: { columns: [{ accessorKey: 'id', header: 'Id' }] },
  query: { queryKey: ['members'], queryFn },
  dialogs: { create: { title: 'New member', urlParam: 'create', renderContent: api => <Flow {...api} /> } },
}
const newButton = () => screen.queryAllByRole('button', { name: /new|add/i })[0]

async function open() {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ListPage config={config} />
    </QueryClientProvider>,
    { wrapper: withAppMessages({}) }
  )
  await user.click(newButton()!)
  await screen.findByRole('dialog', { name: 'New member' }, { timeout: 8_000 })
  return user
}
const dialog = () => screen.queryByRole('dialog')

beforeEach(() => vi.clearAllMocks())

describe('dialogs.create.renderContent', () => {
  it('opens in the frame of the create dialog, with no form and no footer of its own', async () => {
    await open()
    expect(screen.getByRole('textbox', { name: 'Person' })).toBeInTheDocument()
    expect(screen.queryByTestId('form-submit-button')).toBeNull()
    expect((await axe(dialog()!)).violations).toEqual([])
  })

  it('created() closes without asking, refreshes the list', async () => {
    const user = await open()
    await user.type(screen.getByRole('textbox', { name: 'Person' }), 'Ana')
    const before = queryFn.mock.calls.length
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(afterCreated).toHaveBeenCalled())
    await waitFor(() => expect(dialog()).toBeNull())
    expect(screen.queryByRole('alertdialog')).toBeNull()
    await waitFor(() => expect(queryFn.mock.calls.length).toBeGreaterThan(before))
  })

  it('close() asks first when something was typed, and starts again on the next opening', async () => {
    const user = await open()
    await user.type(screen.getByRole('textbox', { name: 'Person' }), 'Ana')
    await user.click(screen.getByRole('button', { name: 'Not now' }))
    await user.click(await screen.findByTestId('modal-confirm'))
    await waitFor(() => expect(dialog()).toBeNull())
    await user.click(newButton()!)
    expect(await screen.findByRole('textbox', { name: 'Person' })).toHaveValue('')
  })
})
