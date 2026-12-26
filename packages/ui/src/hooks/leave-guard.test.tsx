/** Leaving a page with unsaved changes: links, `router.push`, Back and closing the tab */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { useRouter } from 'next/navigation'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '../test/ui-mocks'
import { LeavingRouter } from '../providers/LeavingRouter'
import { DialogParamsContext, holdTabParam, whileSaving } from './leave-guard'
import {
  useDialogGuard,
  useUnsavedChangesGuard,
  type UseUnsavedChangesGuardOptions,
} from './useUnsavedChangesGuard'

const push = vi.fn()
vi.mock('next/navigation', async () => {
  const { useContext } = await import('react')
  const { AppRouterContext: Context } =
    await import('next/dist/shared/lib/app-router-context.shared-runtime')
  return { useRouter: () => useContext(Context) }
})

function App({ children }: { children: ReactNode }) {
  return (
    <AppRouterContext.Provider value={{ push, replace: push } as never}>
      <LeavingRouter>{children}</LeavingRouter>
    </AppRouterContext.Provider>
  )
}
function Form({
  name = '',
  ...options
}: UseUnsavedChangesGuardOptions & { name?: string }) {
  const guard = useUnsavedChangesGuard(options)
  return (
    <>
      <button onClick={() => guard.setDirty(true)}>type{name}</button>
      <button onClick={guard.reset}>save{name}</button>
      {guard.dialog}
    </>
  )
}
function Buttons() {
  const router = useRouter()
  return (
    <>
      <button onClick={() => router.push('/invoices')}>push</button>
      <button
        onClick={() => void whileSaving(async () => router.push('/invoices'))}
      >
        push from the submit
      </button>
      <button onClick={() => router.push('/orders?tab=b')}>push tab</button>
      <button onClick={() => router.push('/orders?tab=a&page=2')}>
        push page
      </button>
    </>
  )
}
const followed = vi.fn()
const letGoLater = () => {}
function Links() {
  return (
    <nav
      onClick={e => {
        e.preventDefault()
        followed((e.target as HTMLAnchorElement).getAttribute('href'))
      }}
    >
      <a href='/invoices'>other page</a>
      <a href='/orders?tab=b'>tab b</a>
      <a href='#top'>top</a>
      <a href='/invoices' target='_blank'>
        new tab
      </a>
      <a href='mailto:a@example.com'>mail</a>
    </nav>
  )
}

const leaveIt = () => userEvent.click(screen.getByTestId('alert-dialog-action'))
const stay = () => userEvent.click(screen.getByTestId('alert-dialog-cancel'))
const click = (name: string) => userEvent.click(screen.getByText(name))

/** What Next would see of the history */
const popped = vi.fn(() => window.location.pathname + window.location.search)
const address = () => window.location.pathname + window.location.search
/** Turns and not one long wait: on a busy machine a single timer comes before the history does */
const settle = () =>
  act(async () => {
    for (let turn = 0; turn < 12; turn++)
      await new Promise(resolve => setTimeout(resolve, 5))
  })
const back = async () => {
  window.history.back()
  await settle()
}
const unloads = () =>
  !fireEvent(window, new Event('beforeunload', { cancelable: true }))

beforeEach(() => {
  window.history.pushState(null, '', '/customers')
  window.history.pushState(null, '', '/orders?tab=a')
  window.history.pushState(null, '', '/orders?tab=a&edit=1')
  window.addEventListener('popstate', popped)
  vi.clearAllMocks()
})
afterEach(() => window.removeEventListener('popstate', popped))

describe('useUnsavedChangesGuard({ page: true })', () => {
  const setup = (options: UseUnsavedChangesGuardOptions = { page: true }) =>
    render(
      <App>
        <Links />
        <Buttons />
        <Form {...options} />
      </App>
    )

  it('without `page`, no exit is watched', async () => {
    setup({})
    await click('type')
    await click('other page')
    await click('push')
    expect(followed).toHaveBeenCalledWith('/invoices')
    expect(push).toHaveBeenCalledTimes(1)
    expect(unloads()).toBe(false)
  })

  it('a link waits for the answer, and is the same click after it', async () => {
    setup()
    await click('type')
    await click('other page')
    expect(followed).not.toHaveBeenCalled()
    await stay()
    expect(followed).not.toHaveBeenCalled()
    await click('other page')
    await leaveIt()
    expect(followed).toHaveBeenCalledExactlyOnceWith('/invoices')
  })

  it.each(['tab b', 'top', 'new tab', 'mail'])(
    'does not ask for the link "%s"',
    async name => {
      setup()
      await click('type')
      await click(name)
      expect(followed).toHaveBeenCalledTimes(1)
    }
  )

  it('a modified click opens another tab: nothing to ask', async () => {
    setup()
    await click('type')
    fireEvent.click(screen.getByText('other page'), { metaKey: true })
    expect(followed).toHaveBeenCalledTimes(1)
  })

  it('`router.push` waits for the answer; one inside the submit does not', async () => {
    setup()
    await click('type')
    await click('push')
    expect(push).not.toHaveBeenCalled()
    await leaveIt()
    expect(push).toHaveBeenCalledExactlyOnceWith('/invoices', undefined)

    await click('type')
    await click('push from the submit')
    expect(push).toHaveBeenCalledTimes(2)
  })

  it('a param asks only when it takes the form away (`params`)', async () => {
    setup({ page: true, params: ['tab'] })
    await click('type')
    await click('push page')
    expect(push).toHaveBeenCalledTimes(1)
    await click('push tab')
    expect(push).toHaveBeenCalledTimes(1)
    await leaveIt()
    expect(push).toHaveBeenLastCalledWith('/orders?tab=b', undefined)
  })

  it('Back to another page: stays without Next knowing, or goes', async () => {
    window.history.pushState(null, '', '/invoices/new')
    setup()
    await click('type')
    await back()
    expect(address()).toBe('/invoices/new')
    expect(popped).not.toHaveBeenCalled()
    await stay()
    // again, and now it goes
    await back()
    expect(address()).toBe('/invoices/new')
    await leaveIt()
    await settle()
    expect(address()).toBe('/orders?tab=a&edit=1')
    expect(popped).toHaveBeenCalledTimes(1)
  })

  it('goes back the steps the browser went, to the nearest entry of a repeated key (WebKit)', async () => {
    const entries = ['a', 'a', 'form'].map((key, index) => ({ key, index }))
    const navigation = Object.assign(new EventTarget(), {
      currentEntry: entries[2],
      entries: () => entries,
    })
    Object.assign(window, { navigation })
    vi.resetModules()
    const { hold } = await import('./leave-guard')
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {})
    const ask = vi.fn()
    const letGo = hold({
      from: new URL('/invoices/new', window.location.href),
      params: () => [],
      ask,
      release: letGoLater,
    })
    navigation.dispatchEvent(
      Object.assign(new Event('navigate'), { navigationType: 'traverse' })
    )
    navigation.currentEntry = entries[0]
    fireEvent(window, new PopStateEvent('popstate'))
    expect(go).toHaveBeenLastCalledWith(1)
    // Back at the form, then the user agrees: the same steps again
    navigation.currentEntry = entries[2]
    fireEvent(window, new PopStateEvent('popstate'))
    ask.mock.calls[0][0]()
    expect(go).toHaveBeenLastCalledWith(-1)
    letGo()
    go.mockRestore()
    delete (window as { navigation?: unknown }).navigation
  })

  it('Back between params of the page is not leaving it', async () => {
    setup()
    await click('type')
    await back()
    expect(address()).toBe('/orders?tab=a')
    expect(popped).toHaveBeenCalledTimes(1)
  })

  it('closing the tab asks only while there is something to lose', async () => {
    const add = vi.spyOn(window, 'addEventListener')
    setup()
    expect(add.mock.calls.some(([type]) => type === 'beforeunload')).toBe(false)
    expect(unloads()).toBe(false)
    await click('type')
    expect(unloads()).toBe(true)
    await click('save')
    expect(unloads()).toBe(false)
    add.mockRestore()
  })

  it('two forms: one question, and neither asks again', async () => {
    render(
      <App>
        <Links />
        <Form page name='1' />
        <Form page name='2' />
      </App>
    )
    await click('type1')
    await click('type2')
    await click('other page')
    expect(followed).not.toHaveBeenCalled()
    await userEvent.click(screen.getAllByTestId('alert-dialog-action').at(-1)!)
    expect(followed).toHaveBeenCalledTimes(1)
    expect(unloads()).toBe(false)
  })

  it('a form that unmounts lets go of the page', async () => {
    const { rerender } = setup()
    await click('type')
    rerender(<App>{null}</App>)
    expect(unloads()).toBe(false)
  })
})

describe('the guard of the dialogs', () => {
  function Dialog() {
    const guard = useDialogGuard()
    return (
      <>
        <button onClick={() => guard.setDirty(true)}>type</button>
        {guard.dialog}
      </>
    )
  }

  it('Back takes the param of the dialog away: asks, and stays as it was', async () => {
    render(
      <DialogParamsContext.Provider value={['view', 'edit']}>
        <Dialog />
      </DialogParamsContext.Provider>
    )
    await click('type')
    await back()
    expect(address()).toBe('/orders?tab=a&edit=1')
    expect(popped).not.toHaveBeenCalled()
    await leaveIt()
    await settle()
    expect(address()).toBe('/orders?tab=a')
  })

  it('without a param, Back to another tab asks too', async () => {
    window.history.pushState(null, '', '/orders?tab=b')
    const letGo = holdTabParam('tab')
    render(<Dialog />)
    await click('type')
    await back()
    expect(address()).toBe('/orders?tab=b')
    letGo()
  })
})
