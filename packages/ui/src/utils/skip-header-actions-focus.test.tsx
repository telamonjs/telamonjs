/**
 * Initial focus of the REAL Dialog and Sheet primitives with controls in the header.
 */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { DialogDefaultsProvider } from '../providers/DialogDefaultsProvider'
import { DialogFrame } from '../components/dialog/DialogFrame'
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog'

vi.unmock('../ui/dialog')
vi.unmock('../ui/sheet')
let mockIsMobile = false
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))

const frame = (children: ReactNode) => (
  <DialogDefaultsProvider headerActions={() => <button type='button'>Help</button>}>
    <DialogFrame open onOpenChange={vi.fn()} title='Route'>
      {children}
    </DialogFrame>
  </DialogDefaultsProvider>
)

describe('initial focus with header actions', () => {
  it.each([
    ['dialog', false],
    ['phone sheet', true],
  ])('%s: goes to the first field, past the header actions; Shift+Tab still reaches them', async (_, mobile) => {
    mockIsMobile = mobile
    render(
      frame(
        <>
          <a href='/docs'>Docs</a>
          <input aria-label='Off' disabled />
          <input aria-label='Name' defaultValue='Ana' />
        </>
      )
    )
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' })
    expect(field).toHaveFocus()
    // as Radix does: a text field opens with its value selected
    expect(field.selectionEnd! - field.selectionStart!).toBe(3)
    await userEvent.tab({ shift: true })
    await userEvent.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Help' })).toHaveFocus()
  })

  it('nothing else to focus: the close button, last in the dialog', () => {
    mockIsMobile = false
    render(frame(<p>Text</p>))
    expect(screen.getAllByRole('button').at(-1)).toHaveFocus()
  })

  it("the caller's own onOpenAutoFocus wins", () => {
    render(
      <Dialog open>
        <DialogContent onOpenAutoFocus={e => { e.preventDefault(); screen.getByTestId('mine').focus() }}>
          <DialogTitle>T</DialogTitle>
          <div data-slot='dialog-header-actions'><button type='button'>Help</button></div>
          <input />
          <button type='button' data-testid='mine'>Mine</button>
        </DialogContent>
      </Dialog>
    )
    expect(screen.getByTestId('mine')).toHaveFocus()
  })
})
