/** `maximizable` of the CRUD dialogs and of the frames, on the real dialog. */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { CreateDialog } from './create-dialog'
import { DialogFrame } from './DialogFrame'
import { EditDialog } from './edit-dialog'
import { SplitDialogFrame } from './SplitDialogFrame'
import { ViewDialog } from './view-dialog'
import { ViewPortalDialog } from './view-portal-dialog'

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/sheet')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('@radix-ui/react-slot')
const mobile = vi.hoisted(() => ({ value: false }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }) }))
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => mobile.value }))
beforeEach(() => {
  mobile.value = false
})

type Order = Record<string, unknown> & { id: string; code: string }
const order: Order = { id: '1', code: 'A-1' }
const fetchAction = async () => order
const sections = [{ label: 'Data', fields: [{ name: 'code', label: 'Code', type: 'text' as const }] }]
const save = async () => ({ success: true as const })
type Frame = { open: boolean; onOpenChange: (open: boolean) => void; maximizable?: boolean }

const dialogs: Record<string, (frame: Frame) => React.ReactNode> = {
  view: frame => <ViewDialog<Order> {...frame} id='1' title='Order' fetchAction={fetchAction} renderContent={() => <input aria-label='Code' />} navigation={{ onNext: vi.fn() }} />,
  create: frame => <CreateDialog<Order> {...frame} title='Order' sections={sections} onSubmitValues={save} />,
  edit: frame => <EditDialog<Order> {...frame} id='1' title='Order' fetchAction={fetchAction} sections={sections} onSubmitValues={save} />,
  portal: frame => <ViewPortalDialog<Order> {...frame} id='1' title='Order' fetchAction={fetchAction} sections={() => [{ value: 'data', label: 'Data', content: <input aria-label='Code' /> }]} defaultSection='data' />,
  frame: frame => <DialogFrame {...frame} title='Order' footer={<button>Save</button>}><input aria-label='Code' /></DialogFrame>,
  split: frame => <SplitDialogFrame {...frame} title='Order' sidePanel={<input aria-label='Code' />}>Map</SplitDialogFrame>,
}
function Host({ kind, maximizable = true }: { kind: string; maximizable?: boolean }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button onClick={() => setOpen(true)}>open</button>
      {dialogs[kind]!({ open, onOpenChange: setOpen, maximizable })}
    </>
  )
}
const field = () => screen.findByLabelText('Code')
const maximize = () => screen.getByRole('button', { name: 'Maximizar' })
const restore = () => screen.getByRole('button', { name: 'Sair da tela cheia' })

describe.each(Object.keys(dialogs))('maximizable: %s', kind => {
  it('fills the screen and comes back, with what was typed and the focus on the button', async () => {
    render(<Host kind={kind} />)
    const input = await field()
    await userEvent.clear(input)
    await userEvent.type(input, 'B-2')
    await userEvent.click(maximize())
    expect(screen.getByRole('dialog')).toHaveClass('!h-dvh', '!w-full')
    // a form under the default header grows, so its buttons go to the bottom
    expect(screen.getByRole('dialog').hasAttribute('data-maximized-form')).toBe(kind === 'create' || kind === 'edit')
    expect(restore()).toHaveFocus()
    expect(screen.getByLabelText('Code')).toBe(input)
    expect(input).toHaveValue('B-2')
    await userEvent.click(restore())
    expect(screen.getByRole('dialog')).not.toHaveClass('!h-dvh')
    expect(input).toHaveValue('B-2')
  })

  it('has no button by default, nor on a phone', async () => {
    const { unmount } = render(<Host kind={kind} maximizable={false} />)
    await field()
    expect(screen.queryByRole('button', { name: 'Maximizar' })).toBeNull()
    unmount()
    mobile.value = true
    render(<Host kind={kind} />)
    await field()
    expect(screen.queryByRole('button', { name: 'Maximizar' })).toBeNull()
  })
})

describe('maximizable', () => {
  it('opens in the normal size again', async () => {
    render(<Host kind='view' />)
    await field()
    await userEvent.click(maximize())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await userEvent.click(screen.getByText('open'))
    await field()
    expect(maximize()).toBeInTheDocument()
    expect(screen.getByRole('dialog')).not.toHaveClass('!h-dvh')
  })

  it.each(['create', 'frame', 'split'])('does not take the first focus from the content: %s', async kind => {
    render(<Host kind={kind} />)
    await waitFor(async () => expect(await field()).toHaveFocus())
  })

  it.each([DialogFrame, SplitDialogFrame])('$name: a header leaves the room of the button, what is in the body does not', Frame => {
    const probe = <i style={{ paddingRight: 'var(--dialog-nav, 0px)' }} />
    const dialog = (props: object) => (
      <Frame open onOpenChange={vi.fn()} title='Order' maximizable sidePanel={null} {...props}>
        {probe}
      </Frame>
    )
    const { rerender } = render(dialog({ actions: <button>Help</button> }))
    expect(screen.getByRole('dialog')).toHaveClass('[--dialog-nav:2.75rem]')
    expect(screen.getByText('Help').closest('[class*="--dialog-nav))"]')).toHaveClass('pr-[calc(1.5rem+var(--dialog-nav))]')
    expect(screen.getByRole('dialog').querySelector('i')!.closest('[class*="--dialog-nav:"]')).toHaveClass('[--dialog-nav:0px]')
    rerender(dialog({ renderHeader: () => <p>Mine</p> }))
    expect(screen.getByText('Mine').closest('[class*="--dialog-nav:"]')).toBe(screen.getByRole('dialog'))
    rerender(dialog({ maximizable: false }))
    expect(screen.getByRole('dialog').outerHTML).not.toContain('--dialog-nav:')
  })

  it('a frame kept centered on a phone (`forceDesktopMode`) has no button either', () => {
    mobile.value = true
    render(<DialogFrame open onOpenChange={vi.fn()} title='Order' maximizable forceDesktopMode>Body</DialogFrame>)
    expect(screen.queryByRole('button', { name: 'Maximizar' })).toBeNull()
  })

  it('has no axe violations', async () => {
    const { baseElement } = render(<Host kind='view' />)
    await field()
    await userEvent.click(maximize())
    expect((await axe(baseElement)).violations).toEqual([])
  })
})
