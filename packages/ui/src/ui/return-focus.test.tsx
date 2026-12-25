/**
 * Where the focus goes when a dialog with no Radix trigger closes, against the real primitives.
 */
import { useState, type ReactNode } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as Menu from '@radix-ui/react-dropdown-menu'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useReturnFocus } from '../index'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from './dialog'
import { Sheet, SheetContent, SheetTitle } from './sheet'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogTitle } from './alert-dialog'

vi.unmock('../ui/dialog')
vi.unmock('./dialog')
vi.unmock('./alert-dialog')

/** Radix hands the focus back on the next tick. */
const settle = () => act(() => new Promise(r => setTimeout(r, 20)))
const button = (name: string) => screen.getByRole('button', { name })
const close = async () => {
  await userEvent.keyboard('{Escape}')
  await settle()
}

function MyDialog({ open, onClose, name, children, ...props }: {
  open: boolean
  onClose: () => void
  name: string
  children?: ReactNode
  onCloseAutoFocus?: (e: Event) => void
}) {
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent {...props}>
        <DialogTitle>{name}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}

describe('focus after a dialog with no trigger closes', () => {
  const kinds: Record<string, (p: { open: boolean; onOpenChange: (o: boolean) => void }) => ReactNode> = {
    Dialog: p => <Dialog {...p}><DialogContent><DialogTitle>D</DialogTitle></DialogContent></Dialog>,
    Sheet: p => <Sheet {...p}><SheetContent><SheetTitle>D</SheetTitle></SheetContent></Sheet>,
    AlertDialog: p => (
      <AlertDialog {...p}>
        <AlertDialogContent>
          <AlertDialogTitle>D</AlertDialogTitle>
          <AlertDialogCancel>No</AlertDialogCancel>
        </AlertDialogContent>
      </AlertDialog>
    ),
    'a dialog with autoFocus': p => (
      <Dialog {...p}><DialogContent><DialogTitle>D</DialogTitle><input autoFocus aria-label='Name' /></DialogContent></Dialog>
    ),
  }

  it.each(Object.keys(kinds))('%s: returns to the element that had it', async kind => {
    const Kind = kinds[kind]!
    function Page() {
      const [open, setOpen] = useState(false)
      return <><button>Before</button><button onClick={() => setOpen(true)}>Row</button><Kind open={open} onOpenChange={setOpen} /></>
    }
    render(<Page />)
    await userEvent.click(button('Row'))
    expect(screen.getByText('D').parentElement).toContainElement(document.activeElement as HTMLElement)
    await close()
    expect(button('Row')).toHaveFocus()
  })

  it('a dialog mounted only while open returns it too', async () => {
    function Page() {
      const [open, setOpen] = useState(false)
      return <><button onClick={() => setOpen(true)}>Row</button>{open && <MyDialog open name='View' onClose={() => setOpen(false)} />}</>
    }
    render(<Page />)
    await userEvent.click(button('Row'))
    await close()
    expect(button('Row')).toHaveFocus()
  })

  it('a dialog with a trigger returns it to the trigger, whoever opened it', async () => {
    function Page() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Other</button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger>Trigger</DialogTrigger>
            <DialogContent><DialogTitle>D</DialogTitle></DialogContent>
          </Dialog>
        </>
      )
    }
    render(<Page />)
    await userEvent.click(button('Other'))
    await close()
    expect(button('Trigger')).toHaveFocus()
  })

  it('an onCloseAutoFocus that prevents the default decides', async () => {
    function Page() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Row</button>
          <button>Mine</button>
          <MyDialog open={open} name='View' onClose={() => setOpen(false)} onCloseAutoFocus={e => { e.preventDefault(); button('Mine').focus() }} />
        </>
      )
    }
    render(<Page />)
    await userEvent.click(button('Row'))
    await close()
    expect(button('Mine')).toHaveFocus()
  })

  /** A list whose row opens the view; the view opens the edit in its place, or a confirmation over it. */
  function List() {
    const [rows, setRows] = useState(['Row 1', 'Row 2'])
    const [view, setView] = useState<string | null>(null)
    const [edit, setEdit] = useState<string | null>(null)
    const [confirm, setConfirm] = useState(false)
    return (
      <>
        {rows.map(r => <button key={r} onClick={() => setView(r)}>{r}</button>)}
        <MyDialog open={!!view} name='View' onClose={() => setView(null)}>
          <button onClick={() => { setEdit(view); setView(null) }}>Edit</button>
          <button onClick={() => setConfirm(true)}>Delete</button>
        </MyDialog>
        <MyDialog open={!!edit} name='Edit' onClose={() => setEdit(null)} />
        <AlertDialog open={confirm} onOpenChange={setConfirm}>
          <AlertDialogContent>
            <AlertDialogTitle>Sure?</AlertDialogTitle>
            <button onClick={() => { setRows(rs => rs.filter(r => r !== view)); setView(null); setConfirm(false) }}>Yes</button>
            <button onClick={() => { setView(null); setConfirm(false) }}>Close all</button>
          </AlertDialogContent>
        </AlertDialog>
      </>
    )
  }

  it('one over another: back inside the first, then to the row', async () => {
    render(<List />)
    await userEvent.click(button('Row 2'))
    await userEvent.click(button('Delete'))
    await close()
    expect(button('Delete')).toHaveFocus()
    await close()
    expect(button('Row 2')).toHaveFocus()
  })

  it('one in place of another: the new one keeps the focus, and closing it goes back to the row', async () => {
    render(<List />)
    await userEvent.click(button('Row 2'))
    await userEvent.click(button('Edit'))
    await settle()
    expect(screen.getByRole('dialog', { name: 'Edit' })).toContainElement(document.activeElement as HTMLElement)
    await close()
    expect(button('Row 2')).toHaveFocus()
  })

  it('both closed at once: to the row', async () => {
    render(<List />)
    await userEvent.click(button('Row 1'))
    await userEvent.click(button('Delete'))
    await userEvent.click(button('Close all'))
    await settle()
    expect(button('Row 1')).toHaveFocus()
  })

  it('a row deleted meanwhile takes nothing down', async () => {
    render(<List />)
    await userEvent.click(button('Row 1'))
    await userEvent.click(button('Delete'))
    await userEvent.click(button('Yes'))
    await settle()
    expect(screen.queryByRole('button', { name: 'Row 1' })).not.toBeInTheDocument()
    expect(document.body).toHaveFocus()
  })

  it('a row deleted meanwhile, in a list that takes the focus: to the list', async () => {
    render(<div role='region' aria-label='Records' tabIndex={0}><List /></div>)
    await userEvent.click(button('Row 1'))
    await userEvent.click(button('Delete'))
    await userEvent.click(button('Yes'))
    await settle()
    expect(screen.queryByRole('button', { name: 'Row 1' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Records' })).toHaveFocus()
  })

  it('opened from a menu: to the button of the menu, since the item is gone', async () => {
    function Page() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <Menu.Root>
            <Menu.Trigger>More</Menu.Trigger>
            <Menu.Portal>
              <Menu.Content><Menu.Item onSelect={() => setOpen(true)}>Edit</Menu.Item></Menu.Content>
            </Menu.Portal>
          </Menu.Root>
          <MyDialog open={open} name='Edit' onClose={() => setOpen(false)} />
        </>
      )
    }
    render(<Page />)
    button('More').focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('menuitem')).toHaveFocus())
    await userEvent.keyboard('{Enter}')
    await settle()
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    await close()
    expect(button('More')).toHaveFocus()
  })

  it('does not take the focus from where the person already put it', async () => {
    function Page() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Row</button>
          <input aria-label='Search' />
          <Dialog open={open} onOpenChange={setOpen} modal={false}>
            <DialogContent><DialogTitle>D</DialogTitle></DialogContent>
          </Dialog>
        </>
      )
    }
    render(<Page />)
    await userEvent.click(button('Row'))
    await settle()
    await userEvent.click(screen.getByRole('textbox'))
    await settle()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveFocus()
  })
})

/** Safari: a click on a button focuses what is around it that takes the focus, or nothing. */
describe('a click that does not focus the button', () => {
  const click = (name: string) => act(async () => void fireEvent.click(button(name)))

  function Page({ children }: { children?: ReactNode }) {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button onClick={() => setOpen(true)}><span>Row</span></button>
        <button>Other</button>
        <p>Text</p>
        <MyDialog open={open} name='View' onClose={() => setOpen(false)}>{children}</MyDialog>
      </>
    )
  }

  it('returns to the clicked button', async () => {
    render(<Page />)
    await act(async () => void fireEvent.click(screen.getByText('Row')))
    await close()
    expect(button('Row')).toHaveFocus()
  })

  it('in a list that took the focus instead: still to the button', async () => {
    render(<div role='region' aria-label='Records' tabIndex={0}><Page /></div>)
    screen.getByRole('region').focus()
    await click('Row')
    await close()
    expect(button('Row')).toHaveFocus()
  })

  it('one over another: back inside the first, then to the row', async () => {
    function Inner() {
      const [open, setOpen] = useState(false)
      return <><button onClick={() => setOpen(true)}>Delete</button><MyDialog open={open} name='Sure?' onClose={() => setOpen(false)} /></>
    }
    render(<Page><Inner /></Page>)
    await click('Row')
    await click('Delete')
    await close()
    expect(button('Delete')).toHaveFocus()
    await close()
    expect(button('Row')).toHaveFocus()
  })

  it('opened by a key, with the focus in a field: to the field, not to the last click', async () => {
    function Keys() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button>Other</button>
          <input aria-label='Search' onKeyDown={e => e.key === 'Enter' && setOpen(true)} />
          <MyDialog open={open} name='View' onClose={() => setOpen(false)} />
        </>
      )
    }
    render(<Keys />)
    await click('Other')
    screen.getByRole('textbox').focus()
    await userEvent.keyboard('{Enter}')
    await close()
    expect(screen.getByRole('textbox')).toHaveFocus()
  })

  it('opened later, after a click on nothing: takes the focus nowhere', async () => {
    const later = (open: boolean) => (
      <><button>Other</button><p>Text</p><MyDialog open={open} name='View' onClose={() => {}} /></>
    )
    const { rerender } = render(later(false))
    await click('Other')
    fireEvent.click(screen.getByText('Text'))
    rerender(later(true))
    rerender(later(false))
    await settle()
    expect(document.body).toHaveFocus()
  })
})

it('useReturnFocus: the same for a window of the app, built on Radix', async () => {
  function Window({ onClose }: { onClose: () => void }) {
    const { openerMarker, onCloseAutoFocus } = useReturnFocus()
    return (
      <DialogPrimitive.Root open onOpenChange={o => !o && onClose()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Content aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
            {openerMarker}
            <DialogPrimitive.Title>Map</DialogPrimitive.Title>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    )
  }
  function Page() {
    const [open, setOpen] = useState(false)
    return <><button onClick={() => setOpen(true)}>Open map</button>{open && <Window onClose={() => setOpen(false)} />}</>
  }
  render(<Page />)
  await userEvent.click(button('Open map'))
  await close()
  expect(button('Open map')).toHaveFocus()
})
