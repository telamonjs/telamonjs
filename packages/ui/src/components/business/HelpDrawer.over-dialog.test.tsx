/**
 * HelpDrawer opened from a dialog header and closed shortly after (#71), against
 * the REAL Dialog, Sheet and Button primitives and a router that behaves like
 * Next's: navigations commit later, and a new one discards the one in flight.
 */
import { useSyncExternalStore } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { withAppMessages } from '../../test/intl'
import { HelpDrawer } from './HelpDrawer'
import { ViewDialog } from '../dialog/view-dialog'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import { useUrlSync } from '../../hooks/useUrlSync'

vi.unmock('../../ui/button')
vi.unmock('../../ui/dialog')
vi.unmock('../../ui/tabs')
vi.unmock('../../ui/input')
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => false }))

const router = (() => {
  let search = ''
  let params = new URLSearchParams()
  let inFlight: ReturnType<typeof setTimeout> | null = null
  const listeners = new Set<() => void>()
  const navigate = (url: string) => {
    // like Next's action queue: the newer navigation discards the pending one
    if (inFlight) clearTimeout(inFlight)
    inFlight = setTimeout(() => {
      inFlight = null
      search = url.split('?')[1] ?? ''
      params = new URLSearchParams(search) // a new snapshot only when the URL changes
      listeners.forEach(l => l())
    }, 120)
  }
  return {
    push: vi.fn(navigate),
    replace: vi.fn(navigate),
    subscribe: (l: () => void) => (listeners.add(l), () => listeners.delete(l)),
    params: () => params,
    search: () => search,
  }
})()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: router.push, replace: router.replace, refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => useSyncExternalStore(router.subscribe, router.params, router.params),
}))

function HelpButton({ topic }: { topic: string }) {
  const { setParam } = useUrlSync()
  return (
    <button type='button' onClick={() => setParam('help', topic)}>
      Open help
    </button>
  )
}

describe('HelpDrawer over a dialog (#71)', () => {
  it('closing the drawer shortly after it opens, ten times, leaves the dialog open and the param gone', async () => {
    const user = userEvent.setup()
    const onDialogOpenChange = vi.fn()
    render(
      <DialogDefaultsProvider headerActions={({ helpKey }) => helpKey && <HelpButton topic={helpKey} />}>
        <ViewDialog<{ id: string; name: string }>
          id='1'
          open
          onOpenChange={onDialogOpenChange}
          helpKey='orders'
          title='Order'
          fetchAction={async () => ({ id: '1', name: 'Alice' })}
          renderContent={e => <input aria-label='Note' defaultValue={e.name} />}
        />
        <HelpDrawer getArticles={() => [{ id: 'a', title: 'Create an order' }]} />
      </DialogDefaultsProvider>,
      { wrapper: withAppMessages({}) }
    )
    const note = await screen.findByRole('textbox', { name: 'Note' })

    for (let i = 0; i < 10; i++) {
      await user.click(screen.getByRole('button', { name: 'Open help' }))
      const drawer = await screen.findByRole('dialog', { name: 'Help' })
      await within(drawer).findByText('Create an order')
      await act(() => new Promise(r => setTimeout(r, 300)))
      await user.click(within(drawer).getByRole('button', { name: 'Close' }))
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Help' })).not.toBeInTheDocument())
      await act(() => new Promise(r => setTimeout(r, 200)))

      expect(router.search()).not.toContain('help=')
      expect(screen.queryByRole('dialog', { name: 'Help' })).not.toBeInTheDocument()
      expect(note).toBeInTheDocument()
      expect(onDialogOpenChange).not.toHaveBeenCalled()
    }
  }, 20_000)
})
