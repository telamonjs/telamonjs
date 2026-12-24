/**
 * Floating content (tooltip, hover card, dropdown submenu) renders in a portal
 * under document.body, so a clipping (`overflow-hidden`) or stacking (`z-20`
 * header) ancestor of the trigger cannot cut it off or cover it.
 */
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AlertDialog, AlertDialogContent, AlertDialogTitle } from './alert-dialog'
import { Dialog, DialogContent, DialogTitle } from './dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'
import { HoverCard, HoverCardContent, HoverCardTrigger } from './hover-card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from './dropdown-menu'

vi.unmock('./dropdown-menu')
vi.unmock('./dialog')
vi.unmock('./alert-dialog')
vi.unmock('@radix-ui/react-dialog')

const outsideClip = (content: HTMLElement) => {
  const clip = screen.getByTestId('clip')
  expect(clip.contains(content)).toBe(false)
  expect(document.body.contains(content)).toBe(true)
}

describe('floating content is portaled out of the trigger’s ancestors', () => {
  it('TooltipContent', () => {
    render(
      <div data-testid='clip' className='overflow-hidden'>
        <TooltipProvider>
          <Tooltip open>
            <TooltipTrigger>Info</TooltipTrigger>
            <TooltipContent data-testid='content'>The hint</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    )
    const content = screen.getByTestId('content')
    outsideClip(content)
    expect(content).toHaveClass('z-[110]')
  })

  it('HoverCardContent', () => {
    render(
      <div data-testid='clip' className='overflow-hidden'>
        <HoverCard open>
          <HoverCardTrigger>Card</HoverCardTrigger>
          <HoverCardContent data-testid='content'>Details</HoverCardContent>
        </HoverCard>
      </div>
    )
    outsideClip(screen.getByTestId('content'))
  })

  it('DropdownMenuSubContent leaves the parent menu (overflow-hidden)', () => {
    render(
      <DropdownMenu open>
        <DropdownMenuContent data-testid='clip'>
          <DropdownMenuSub open>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent data-testid='content'>Sub item</DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    outsideClip(screen.getByTestId('content'))
  })
})

describe('a tooltip inside a dialog', () => {
  const hint = (
    <TooltipProvider>
      <Tooltip defaultOpen>
        <TooltipTrigger>Info</TooltipTrigger>
        <TooltipContent data-testid='content'>The hint</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )

  it('opens above the dialog; a press on it keeps the dialog, one outside closes it', async () => {
    const onOpenChange = vi.fn()
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Order</DialogTitle>
          {hint}
        </DialogContent>
      </Dialog>
    )
    const content = screen.getByTestId('content')
    expect(screen.getByRole('dialog').contains(content)).toBe(false)
    expect(screen.getByRole('dialog')).toHaveClass('z-50')
    expect(content).toHaveClass('z-[110]')
    // Radix listens for outside presses from the next task on
    await new Promise(resolve => setTimeout(resolve, 0))
    fireEvent.pointerDown(content)
    fireEvent.click(content)
    expect(onOpenChange).not.toHaveBeenCalled()
    fireEvent.pointerDown(document.body)
    fireEvent.click(document.body)
    // Radix handles a scripted (untrusted) click in a microtask; a real one is synchronous
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('opens above an alert dialog (z-[100]); Esc closes the tooltip, then the dialog', async () => {
    const onOpenChange = vi.fn()
    render(
      <AlertDialog open onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogTitle>Delete?</AlertDialogTitle>
          {hint}
        </AlertDialogContent>
      </AlertDialog>
    )
    expect(screen.getByRole('alertdialog')).toHaveClass('z-[100]')
    expect(screen.getByRole('alertdialog').contains(screen.getByTestId('content'))).toBe(false)
    expect(screen.getByTestId('content')).toHaveClass('z-[110]')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByTestId('content')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
