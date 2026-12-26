/** A dialog the app opens by the address, outside a `ListPage`: `urlParam` makes Back ask */
import type { ReactNode } from 'react'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDialogDirty } from '../../hooks/useDialogDirty'
import { LeavingRouter } from '../../providers/LeavingRouter'
import type { CrudConfigWithAnyForm } from '../../types/crud'
import { CreateDialog } from './create-dialog'
import { CrudEditDialog } from './crud-edit-dialog'
import { CrudViewDialog } from './crud-view-dialog'
import { EditDialog } from './edit-dialog'
import { ViewDialog } from './view-dialog'
import { ViewPortalDialog } from './view-portal-dialog'

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/alert-dialog')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('@radix-ui/react-slot')
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => false }))

function Note() {
  useDialogDirty(true)
  return <p>unsaved</p>
}

interface Order {
  id: string
}
const base = { id: '1', open: true, onOpenChange: vi.fn(), title: 'Order 1' }
const fetchAction = async (id: string) => ({ id })
const portal = { sections: () => [{ value: 'notes', label: 'Notes', content: <Note /> }], defaultSection: 'notes' }
const edit = [{ title: 'Order', fields: [{ name: 'notes', label: 'Notes', type: 'component' as const, Component: Note }] }]
const config = (view: object) =>
  ({
    dialogs: { view: { title: 'Order 1', ...view }, edit: { title: 'Order 1' } },
    mutations: { getForView: fetchAction, getForEdit: fetchAction },
    form: { sections: edit },
  }) as unknown as CrudConfigWithAnyForm<Order>

const dialogs: Record<string, (urlParam?: string) => ReactNode> = {
  ViewDialog: urlParam => <ViewDialog {...base} fetchAction={fetchAction} renderContent={() => <Note />} urlParam={urlParam} />,
  ViewPortalDialog: urlParam => <ViewPortalDialog {...base} {...portal} fetchAction={fetchAction} urlParam={urlParam} />,
  EditDialog: urlParam => <EditDialog {...base} fetchAction={fetchAction} sections={edit} urlParam={urlParam} />,
  CreateDialog: urlParam => (
    <CreateDialog open onOpenChange={base.onOpenChange} title='New' renderContent={() => <Note />} urlParam={urlParam} />
  ),
  'CrudViewDialog, classic': urlParam => (
    <CrudViewDialog {...base} config={config({ renderContent: () => <Note /> })} urlParam={urlParam} />
  ),
  'CrudViewDialog, portal': urlParam => <CrudViewDialog {...base} config={config({ portal })} urlParam={urlParam} />,
  CrudEditDialog: urlParam => <CrudEditDialog {...base} config={config({})} urlParam={urlParam} />,
  'a dialog inside one opened by the address': urlParam => (
    <ViewDialog
      {...base}
      fetchAction={fetchAction}
      urlParam={urlParam}
      renderContent={() => (
        <CreateDialog open onOpenChange={base.onOpenChange} title='New' renderContent={() => <Note />} />
      )}
    />
  ),
}

const address = () => window.location.pathname + window.location.search
const back = () =>
  act(async () => {
    window.history.back()
    for (let turn = 0; turn < 12; turn++) await new Promise(resolve => setTimeout(resolve, 5))
  })
const show = async (dialog: ReactNode) => {
  render(
    <AppRouterContext.Provider value={{ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() } as never}>
      <LeavingRouter>{dialog}</LeavingRouter>
    </AppRouterContext.Provider>
  )
  await screen.findByText('unsaved')
}

beforeEach(() => {
  window.history.pushState(null, '', '/orders')
  window.history.pushState(null, '', '/orders?view=1')
})

describe('urlParam of a standalone dialog', () => {
  it.each(Object.entries(dialogs))('%s: Back asks, once, before it takes the param away', async (_name, dialog) => {
    await show(dialog('view'))
    await back()
    expect(await screen.findAllByRole('alertdialog')).toHaveLength(1)
    expect(address()).toBe('/orders?view=1')

    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(address()).toBe('/orders'))
  })

  it('a change of another param does not ask', async () => {
    window.history.pushState(null, '', '/orders?view=1&page=2')
    await show(dialogs.ViewDialog!('view'))
    await back()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(address()).toBe('/orders?view=1')
  })

  it('without `urlParam` it is as before: Back does not ask', async () => {
    await show(dialogs.ViewDialog!())
    await back()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(address()).toBe('/orders')
  })
})
