/**
 * Crossing 768px (a phone turned sideways) with a dialog open: the frame it opened with stays, and
 * so does what was typed. The next opening decides again.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, configure, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { CreateDialog } from './create-dialog'
import { EditDialog } from './edit-dialog'
import { ViewDialog } from './view-dialog'
import { DialogFrame } from './DialogFrame'
import { SplitDialogFrame } from './SplitDialogFrame'
import { DialogHeaderContent } from './DialogHeaderContent'

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/button')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

configure({ asyncUtilTimeout: 5000 })

let phone = false
const listeners = new Set<(e: { matches: boolean }) => void>()
const turn = (toPhone: boolean) =>
  act(async () => {
    phone = toPhone
    listeners.forEach(l => l({ matches: toPhone }))
  })
beforeEach(() => {
  listeners.clear()
  vi.mocked(window.matchMedia).mockImplementation(
    query =>
      ({
        media: query,
        get matches() {
          return phone
        },
        addEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.add(l),
        removeEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.delete(l),
      }) as unknown as MediaQueryList
  )
})

type Order = { id: string; code: string }
interface P {
  open: boolean
}
const order = { id: '1', code: 'A-1' }
const fetchAction = async () => order
const form = {
  title: 'Order',
  onOpenChange: () => {},
  sections: [{ label: 'Data', fields: [{ name: 'code', label: 'Code', type: 'text' as const }] }],
  onSubmitValues: async () => ({ success: true }),
}
const headerConfig = { icon: 'Package', title: 'Order', actions: <input aria-label='In the header' /> }
const input = <input aria-label='Code' />
const kinds: Record<string, (p: P) => ReactNode> = {
  DialogFrame: p => <DialogFrame {...p} title='Order' onOpenChange={() => {}} footer={<button>Ok</button>}>{input}</DialogFrame>,
  SplitDialogFrame: p => <SplitDialogFrame {...p} title='Order' onOpenChange={() => {}} sidePanel={input}>Map</SplitDialogFrame>,
  CreateDialog: p => <CreateDialog<Order> {...form} {...p} />,
  EditDialog: p => <EditDialog<Order> {...form} {...p} id='1' fetchAction={fetchAction} />,
  ViewDialog: p => (
    <ViewDialog<Order> {...p} id='1' title='Order' onOpenChange={() => {}} fetchAction={fetchAction} onEdit={() => {}} renderContent={() => input} />
  ),
}
const isSheet = () => screen.getByRole('dialog').className.includes('h-dvh')

describe.each(Object.keys(kinds))('%s', kind => {
  const Kind = kinds[kind]!

  it.each([
    ['phone to desktop', true],
    ['desktop to phone', false],
  ])('%s: keeps the frame and what was typed; the next opening decides again', async (_, startsOnPhone) => {
    phone = startsOnPhone
    // a list mounts its dialogs closed
    const { rerender } = render(<Kind open={false} />)
    rerender(<Kind open />)
    const field = await screen.findByRole('textbox', { name: /Code/ })
    await userEvent.type(field, 'xyz')
    const typed = (field as HTMLInputElement).value
    expect(isSheet()).toBe(startsOnPhone)

    await turn(!startsOnPhone)
    expect(screen.getByRole('textbox', { name: /Code/ })).toBe(field)
    expect(field).toHaveValue(typed)
    expect(isSheet()).toBe(startsOnPhone)

    rerender(<Kind open={false} />)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    rerender(<Kind open />)
    await screen.findByRole('textbox', { name: /Code/ })
    expect(isSheet()).toBe(!startsOnPhone)
  })

  it('mounted already open on a phone: full screen', async () => {
    phone = true
    render(<Kind open />)
    await screen.findByRole('textbox', { name: /Code/ })
    expect(isSheet()).toBe(true)
  })
})

it.each([true, false])('SplitDialogFrame: a map that fills its box stays in the box (phone: %s)', async startsOnPhone => {
  phone = startsOnPhone
  render(
    <SplitDialogFrame open title='Region' onOpenChange={() => {}} sidePanel={input}>
      <div className='absolute inset-0'>Map</div>
    </SplitDialogFrame>
  )
  await waitFor(() => expect(isSheet()).toBe(startsOnPhone))
  expect(screen.getByText('Map').parentElement).toHaveClass('relative')
})

describe('DialogHeaderContent', () => {
  it.each([true, false])('keeps the layout of its dialog, and what its actions hold (phone: %s)', async startsOnPhone => {
    phone = startsOnPhone
    const Frame = ({ open }: P) => (
      <DialogFrame
        open={open}
        title='Order'
        onOpenChange={() => {}}
        renderHeader={() => <DialogHeaderContent item={order} config={headerConfig} mode='view' />}
      >
        Text
      </DialogFrame>
    )
    const { rerender } = render(<Frame open={false} />)
    rerender(<Frame open />)
    const field = await screen.findByRole('textbox')
    await userEvent.type(field, 'note')
    await turn(!startsOnPhone)
    expect(screen.getByRole('textbox')).toBe(field)
  })

  it('follows the screen on a page', async () => {
    phone = false
    render(<DialogHeaderContent item={order} config={headerConfig} mode='view' />)
    const desktop = screen.getByRole('heading').className
    await turn(true)
    expect(screen.getByRole('heading').className).not.toBe(desktop)
  })
})
