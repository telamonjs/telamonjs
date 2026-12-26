/** The app's own form inside a library dialog: every exit of the dialog asks before it is lost */
import { useEffect, useState, type ReactNode } from 'react'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { useRouter } from 'next/navigation'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateDialog } from '../components/dialog/create-dialog'
import { ViewDialog } from '../components/dialog/view-dialog'
import { ViewPortalDialog } from '../components/dialog/view-portal-dialog'
import { LeavingRouter } from '../providers/LeavingRouter'
import { useDialogDirty } from './useDialogDirty'

vi.unmock('../ui/dialog')
vi.unmock('../ui/alert-dialog')
vi.unmock('../ui/button')
vi.unmock('../ui/input')
vi.unmock('@radix-ui/react-slot')
vi.mock('./use-mobile', () => ({ useIsMobile: () => false }))
vi.mock('next/navigation', async () => {
  const { useContext } = await import('react')
  const { AppRouterContext: Context } =
    await import('next/dist/shared/lib/app-router-context.shared-runtime')
  return { useRouter: () => useContext(Context), usePathname: () => '/orders' }
})

const push = vi.fn()
const onOpenChange = vi.fn()
const onPrevious = vi.fn()
const onNext = vi.fn()
const onEdit = vi.fn()
const followed = vi.fn()

/** An app form: a field, "Save", and nothing of the library but the hook */
function Note({ name = 'note' }: { name?: string }) {
  const [text, setText] = useState('')
  const router = useRouter()
  useDialogDirty(text !== '')
  const save = async () => {
    await Promise.resolve()
    setText('')
  }
  return (
    <>
      <input aria-label={name} value={text} onChange={e => setText(e.target.value)} />
      <button onClick={() => void save()}>save {name}</button>
      <button onClick={() => void save().then(() => router.push('/invoices'))}>save {name} and go</button>
    </>
  )
}
function Removable() {
  const [shown, setShown] = useState(true)
  return (
    <>
      {shown && <Note name='other' />}
      <button onClick={() => setShown(false)}>remove other</button>
    </>
  )
}

const App = ({ children }: { children: ReactNode }) => (
  <AppRouterContext.Provider value={{ push, replace: push, refresh: vi.fn() } as never}>
    <LeavingRouter>{children}</LeavingRouter>
  </AppRouterContext.Provider>
)
const base = {
  id: '1',
  open: true,
  onOpenChange,
  title: 'Order 1',
  fetchAction: async (id: string) => ({ id }),
  navigation: { onPrevious, onNext },
}
const content = (
  <>
    <Note />
    <Removable />
    <a href='/invoices' onClick={e => { e.preventDefault(); followed() }}>invoices</a>
  </>
)
const dialogs = {
  view: <ViewDialog {...base} onEdit={onEdit} renderContent={() => content} />,
  portal: (
    <ViewPortalDialog
      {...base}
      defaultSection='notes'
      onSaveSection={async () => ({ success: true })}
      sections={() => [
        { value: 'notes', label: 'Notes', content, edit: { fields: [{ name: 'code', label: 'Code', type: 'text' }] } },
        { value: 'items', label: 'Items', content: <p>the items</p> },
      ]}
    />
  ),
}
type Kind = keyof typeof dialogs

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
/** After the "Close" of the footer, which has the same name */
const x = () => userEvent.click(screen.getAllByRole('button', { name: 'Fechar' }).at(-1)!)
const question = () => screen.queryByRole('alertdialog')
const answer = async (name: 'Descartar' | 'Continuar editando') => {
  await userEvent.click(await screen.findByRole('button', { name }))
  await waitFor(() => expect(question()).toBeNull())
}
const type = async (name = 'note', text = 'x') => userEvent.type(await screen.findByLabelText(name), text)
const show = async (kind: Kind) => {
  render(<App>{dialogs[kind]}</App>)
  await screen.findByLabelText('note')
}

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/orders')
})

const closed = () => expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
const exits: [Kind, string, () => Promise<unknown>, () => void][] = [
  ...(['view', 'portal'] as const).flatMap((kind): [Kind, string, () => Promise<unknown>, () => void][] => [
    [kind, 'the X', x, closed],
    [kind, 'Esc', () => userEvent.keyboard('{Escape}'), closed],
    [kind, 'a click outside', () => userEvent.click(document.querySelector('.fixed.inset-0')!, { pointerEventsCheck: 0 }), closed],
    [kind, 'previous', () => click('Registro anterior'), () => expect(onPrevious).toHaveBeenCalledTimes(1)],
    [kind, 'next', () => click('Próximo registro'), () => expect(onNext).toHaveBeenCalledTimes(1)],
    [kind, 'a link', async () => fireEvent.click(screen.getByText('invoices')), () => expect(followed).toHaveBeenCalledTimes(1)],
  ]),
  ['view', '"Close"', () => userEvent.click(screen.getByTestId('view-dialog-close-button')), closed],
  ['view', '"Edit"', () => userEvent.click(screen.getByTestId('view-dialog-edit-button')), () => expect(onEdit).toHaveBeenCalledTimes(1)],
  ['portal', 'another section', () => userEvent.click(screen.getByTestId('content-portal-item-items')), () => expect(screen.getByText('the items')).toBeInTheDocument()],
  ['portal', 'the pencil of the section', () => userEvent.click(screen.getByTestId('content-portal-edit-notes')), () => expect(screen.queryByLabelText('note')).toBeNull()],
]

describe('useDialogDirty', () => {
  it.each(exits)('%s: %s asks once, "Stay" keeps what was typed, "Discard" goes on', async (kind, _name, leave, left) => {
    await show(kind)
    await type()
    await leave()
    await answer('Continuar editando')
    expect(screen.getByLabelText('note')).toHaveValue('x')
    expect(onOpenChange).not.toHaveBeenCalled()

    await leave()
    expect(await screen.findAllByRole('alertdialog')).toHaveLength(1)
    await answer('Descartar')
    left()
  })

  it.each(['view', 'portal'] as const)('%s: with nothing typed, nothing asks', async kind => {
    await show(kind)
    await x()
    closed()
    expect(question()).toBeNull()
  })

  it('stays dirty while one of the components, or the own form, is', async () => {
    await show('view')
    await type('note')
    await type('other')
    await click('save other')
    await x()
    await answer('Continuar editando')

    await type('other')
    await click('remove other')
    await x()
    await answer('Continuar editando')

    await click('save note')
    await x()
    closed()
  })

  it('a component that leaves the screen has nothing to lose any more', async () => {
    await show('view')
    await type('other')
    await click('remove other')
    await x()
    closed()
  })

  it('after "Discard" nobody asks again, until something else is typed', async () => {
    await show('view')
    await type()
    await x()
    await answer('Descartar')
    // The app kept the dialog open, with the same text in it
    await x()
    expect(onOpenChange).toHaveBeenCalledTimes(2)
    await type('note', 'y')
    await x()
    expect(question()).toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledTimes(2)
  })

  it('`router.push` asks; the one of a save that says `false` does not', async () => {
    let router: { push: (to: string) => void } | undefined
    function Grab() {
      const value = useRouter()
      useEffect(() => { router = value }, [value])
      return null
    }
    render(<App><Grab />{dialogs.view}</App>)
    await type()
    act(() => router!.push('/customers'))
    await answer('Continuar editando')
    expect(push).not.toHaveBeenCalled()
    await click('save note and go')
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1))
    expect(push.mock.calls[0]![0]).toBe('/invoices')
    expect(question()).toBeNull()
  })

  it('closing the tab asks while something is typed', async () => {
    await show('view')
    const unloads = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }))
    expect(unloads()).toBe(false)
    await type()
    expect(unloads()).toBe(true)
    await click('save note')
    expect(unloads()).toBe(false)
  })

  it('a delete never asks', async () => {
    const onDelete = vi.fn(async () => {})
    render(<App><ViewDialog {...base} onDelete={onDelete} renderContent={() => content} /></App>)
    await type()
    await userEvent.click(screen.getByTestId('view-dialog-delete-button'))
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    await waitFor(closed)
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(question()).toBeNull()
  })

  it('marks the nearest dialog only, a create dialog included', async () => {
    const inner = vi.fn()
    render(
      <App>
        <ViewDialog
          {...base}
          renderContent={() => (
            <CreateDialog
              open
              onOpenChange={inner}
              title='New note'
              sections={[{ fields: [{ name: 'memo', label: 'Memo', type: 'component', Component: () => <Note /> }] }]}
              onSubmitValues={async () => ({ success: true })}
            />
          )}
        />
      </App>
    )
    await type()
    await userEvent.keyboard('{Escape}')
    expect(await screen.findAllByRole('alertdialog')).toHaveLength(1)
    await answer('Descartar')
    expect(inner).toHaveBeenCalledExactlyOnceWith(false)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('outside a dialog does nothing', async () => {
    render(<App><Note /></App>)
    await type()
    expect(fireEvent(window, new Event('beforeunload', { cancelable: true }))).toBe(true)
  })
})
