/**
 * The overflow ("...") menu of a row: its groups and texts, and `confirmDialog`, honoured like in inline buttons.
 * Runs against the REAL Radix DropdownMenu + AlertDialog: the bug only shows
 * when the menu closes while the dialog opens.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Row } from '@tanstack/react-table'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { msg } from '../../i18n/msg'
import { DataTableActions } from './DataTableActions'
import type { DataTableActionsConfig, TooltipConfig } from '../../types/actions'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/badge')
vi.unmock('../../ui/alert-dialog')
vi.unmock('@radix-ui/react-slot')
vi.unmock('../../ui/input')
vi.unmock('../../ui/textarea')
vi.unmock('../../ui/label')
vi.unmock('@radix-ui/react-label')

// dropdown-menu is swapped by a resolve.alias in vitest.config.ts; point the
// specifier back at the real module through an absolute path.
vi.mock('../../ui/dropdown-menu', async () => {
  return await vi.importActual<typeof import('../../ui/dropdown-menu')>(
    new URL('../../ui/dropdown-menu.tsx', import.meta.url).pathname
  )
})

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/items',
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

interface Item {
  id: string
  name: string
}

const item: Item = { id: '1', name: 'Alpha' }
const row = { original: item } as unknown as Row<Item> & {
  original: Item & { id: string }
}

function renderMenu(config: DataTableActionsConfig<Item>) {
  const user = userEvent.setup()
  const utils = render(<DataTableActions row={row} config={config} />)
  const openMenu = async () =>
    user.click(screen.getByRole('button', { name: 'Mais ações' }))
  return { ...utils, user, openMenu }
}

describe('DataTableActions overflow menu confirmation', () => {
  beforeEach(() => vi.clearAllMocks())

  describe('Interactions', () => {
    it('opens the confirm dialog and runs only after confirming', async () => {
      const onClick = vi.fn()
      const { user, openMenu } = renderMenu({
        custom: [
          {
            id: 'archive',
            label: 'Archive',
            position: 'dropdown',
            onClick,
            confirmDialog: { title: 'Archive item?', confirmText: 'Yes' },
          },
        ],
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Archive' }))

      const dialog = await screen.findByRole('alertdialog')
      expect(dialog).toHaveTextContent('Archive item?')
      expect(onClick).not.toHaveBeenCalled()

      await user.click(screen.getByRole('button', { name: 'Yes' }))

      await waitFor(() => expect(onClick).toHaveBeenCalledWith(item))
      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      )
    })

    it('does not run when the confirmation is cancelled', async () => {
      const onClick = vi.fn()
      const { user, openMenu } = renderMenu({
        custom: [
          {
            id: 'archive',
            label: 'Archive',
            position: 'dropdown',
            onClick,
            confirmDialog: true,
          },
        ],
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Archive' }))
      await user.click(await screen.findByTestId('modal-cancel'))

      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      )
      expect(onClick).not.toHaveBeenCalled()
    })

    it('runs immediately when the action has no confirmDialog', async () => {
      const onClick = vi.fn()
      const { user, openMenu } = renderMenu({
        custom: [{ id: 'copy', label: 'Copy', position: 'dropdown', onClick }],
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Copy' }))

      await waitFor(() => expect(onClick).toHaveBeenCalledWith(item))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })

    it('confirms the standard delete when it lands in the menu', async () => {
      const handler = vi.fn()
      const { user, openMenu } = renderMenu({
        standard: { delete: { handler } },
        display: { mode: 'dropdown' },
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Excluir' }))

      expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
      expect(handler).not.toHaveBeenCalled()

      await user.click(screen.getByTestId('modal-confirm'))
      await waitFor(() => expect(handler).toHaveBeenCalledWith('1'))
    })
  })

  describe('Confirm inputs', () => {
    it('renders confirmDialog.inputs and passes their values as the second argument', async () => {
      const handler = vi.fn().mockResolvedValue({ success: true })
      const { user, openMenu } = renderMenu({
        custom: [
          {
            id: 'reject',
            label: 'Reject',
            position: 'dropdown',
            handler,
            confirmDialog: {
              title: 'Reject?',
              inputs: [
                { name: 'reason', label: 'Reason', type: 'textarea', required: true },
              ],
            },
          },
        ],
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Reject' }))
      await user.click(await screen.findByTestId('modal-confirm'))
      // required and empty: nothing runs
      expect(handler).not.toHaveBeenCalled()

      await user.type(screen.getByRole('textbox', { name: /Reason/ }), 'spam')
      await user.click(screen.getByTestId('modal-confirm'))

      await waitFor(() =>
        expect(handler).toHaveBeenCalledWith(item, { inputs: { reason: 'spam' } })
      )
      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      )
    })

    it('confirmDialog.disableUntilValid and minLength reach the row confirmation', async () => {
      const handler = vi.fn().mockResolvedValue({ success: true })
      const { user, openMenu } = renderMenu({
        custom: [
          {
            id: 'remove',
            label: 'Remove',
            position: 'dropdown',
            handler,
            confirmDialog: {
              disableUntilValid: true,
              size: 'md',
              grid: '2',
              inputs: [
                { name: 'reason', label: 'Reason', type: 'textarea', required: true, minLength: 5 },
              ],
            },
          },
        ],
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Remove' }))
      const confirm = await screen.findByTestId('modal-confirm')
      const field = screen.getByRole('textbox', { name: /Reason/ })
      expect(confirm).toBeDisabled()
      expect(field.closest('.sm\\:grid-cols-2')).toBeInTheDocument()
      expect(field).toHaveAccessibleDescription('Faltam 5 caracteres')

      await user.type(field, 'duplicado')
      expect(confirm).toBeEnabled()
      await user.click(confirm)
      await waitFor(() =>
        expect(handler).toHaveBeenCalledWith(item, { inputs: { reason: 'duplicado' } })
      )
    })

    it('supports date inputs and per-input validate', async () => {
      const handler = vi.fn().mockResolvedValue({ success: true })
      const { user, openMenu } = renderMenu({
        custom: [
          {
            id: 'write-off',
            label: 'Write off',
            position: 'dropdown',
            handler,
            confirmDialog: {
              inputs: [
                {
                  name: 'date',
                  label: 'Date',
                  type: 'date',
                  validate: value =>
                    value > '2026-12-31' ? 'Must be this year' : undefined,
                },
              ],
            },
          },
        ],
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Write off' }))
      const field = await screen.findByLabelText('Date')
      expect(field).toHaveAttribute('type', 'date')

      fireEvent.change(field, { target: { value: '2027-01-02' } })
      await user.click(screen.getByTestId('modal-confirm'))
      expect(field).toHaveAccessibleDescription('Must be this year')
      expect(handler).not.toHaveBeenCalled()

      fireEvent.change(field, { target: { value: '2026-06-01' } })
      await user.click(screen.getByTestId('modal-confirm'))
      await waitFor(() =>
        expect(handler).toHaveBeenCalledWith(item, { inputs: { date: '2026-06-01' } })
      )
    })

    it('a failing action keeps the dialog open (inputs kept) for a retry', async () => {
      const handler = vi.fn().mockRejectedValue(new Error('boom'))
      const { user, openMenu } = renderMenu({
        custom: [
          {
            id: 'reject',
            label: 'Reject',
            position: 'dropdown',
            handler,
            confirmDialog: {
              inputs: [{ name: 'reason', label: 'Reason', type: 'text' }],
            },
          },
        ],
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Reject' }))
      await user.type(await screen.findByRole('textbox', { name: 'Reason' }), 'x')
      await user.click(screen.getByTestId('modal-confirm'))

      await waitFor(() => expect(handler).toHaveBeenCalled())
      await waitFor(() => expect(screen.getByTestId('modal-confirm')).toBeEnabled())
      expect(screen.getByRole('alertdialog')).toBeInTheDocument()
      expect(screen.getByRole('textbox', { name: 'Reason' })).toHaveValue('x')
      expect(screen.getByTestId('confirm-action-error')).toHaveTextContent('boom')
    })

    it('a rejected standard delete shows the business error inside the dialog, not only in a toast', async () => {
      const handler = vi.fn().mockRejectedValue(new Error('Item has open orders'))
      const { user, openMenu } = renderMenu({
        standard: { delete: { handler } },
        display: { mode: 'dropdown' },
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Excluir' }))
      await user.click(await screen.findByTestId('modal-confirm'))

      expect(await screen.findByTestId('confirm-action-error')).toHaveTextContent('Item has open orders')
      expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    })
  })

  describe('Groups (separatorBefore)', () => {
    const noop = vi.fn()
    /** The open menu as a list: item names, and `-` for a separator */
    const shown = () =>
      [...screen.getByRole('menu').querySelectorAll('[role=menuitem], [role=separator]')].map(el =>
        el.getAttribute('role') === 'separator' ? '-' : el.textContent
      )
    const actions = (hidden: string[]) =>
      (['A', 'B', 'C', 'D'] as const).map(id => ({
        id,
        label: id,
        position: 'dropdown' as const,
        separatorBefore: id === 'A' || id === 'B' || id === 'D',
        visible: !hidden.includes(id),
        onClick: noop,
      }))

    it.each([
      [[], ['A', '-', 'B', 'C', '-', 'D']],
      [['A'], ['B', 'C', '-', 'D']],
      // the group that B opened still starts at C
      [['B'], ['A', '-', 'C', '-', 'D']],
      [['B', 'C'], ['A', '-', 'D']],
      [['D'], ['A', '-', 'B', 'C']],
    ])('hidden %j: %j', async (hidden, expected) => {
      const { openMenu } = renderMenu({ custom: actions(hidden) })
      await openMenu()
      expect(shown()).toEqual(expected)
    })

    it('takes the place of the separator between the actions that did not fit and the menu\'s own', async () => {
      const { openMenu } = renderMenu({
        display: { mode: 'dropdown' },
        custom: [{ id: 'x', label: 'X', onClick: noop }, ...actions([])],
      })
      await openMenu()
      expect(shown()).toEqual(['X', '-', 'A', '-', 'B', 'C', '-', 'D'])
    })

    it('also before a standard action', async () => {
      const { openMenu } = renderMenu({
        display: { mode: 'dropdown' },
        standard: { edit: true, delete: { separatorBefore: true, handler: noop } },
      })
      await openMenu()
      expect(shown()).toEqual(['Editar', '-', 'Excluir'])
    })
  })

  describe('Texts', () => {
    const off = (tooltip: TooltipConfig) => ({
      custom: [{ id: 'cancel', label: 'Cancel', position: 'dropdown' as const, enabled: false, tooltip, onClick: vi.fn() }],
    })

    it('says under a disabled action why it is off (showWhenDisabled), read with its name', async () => {
      const { openMenu } = renderMenu(off({ content: 'Already invoiced', showWhenDisabled: true }))
      await openMenu()
      const entry = screen.getByRole('menuitem', { name: 'Cancel' })
      expect(entry).toHaveAccessibleDescription('Already invoiced')
      expect(screen.getByText('Already invoiced')).toBeVisible()
      expect(await axe(screen.getByRole('menu'))).toHaveNoViolations()
    })

    it('an action that says why it is off is reached with the arrows and does nothing', async () => {
      const onClick = vi.fn()
      const why = { enabled: false, position: 'dropdown' as const, onClick }
      const { user, openMenu } = renderMenu({
        custom: [
          { id: 'copy', label: 'Copy', position: 'dropdown', onClick },
          { ...why, id: 'print', label: 'Print' },
          { ...why, id: 'cancel', label: 'Cancel', tooltip: { content: 'Already invoiced', showWhenDisabled: true } },
          { ...why, id: 'drop', label: 'Drop', confirmDialog: true, tooltip: { content: 'Already sent', showWhenDisabled: true } },
        ],
      })
      await openMenu()
      await user.keyboard('{ArrowDown}')
      expect(screen.getByRole('menuitem', { name: 'Copy' })).toHaveFocus()
      // the one that is off without a reason is skipped, as before
      await user.keyboard('{ArrowDown}')
      const cancel = screen.getByRole('menuitem', { name: 'Cancel' })
      expect(cancel).toHaveFocus()
      expect(cancel).toHaveAttribute('aria-disabled', 'true')
      expect(cancel).toHaveAccessibleDescription('Already invoiced')
      await user.keyboard('{Enter}')
      await user.keyboard(' ')
      await user.click(cancel)
      await user.keyboard('{ArrowDown}{Enter}')
      await user.click(screen.getByRole('menuitem', { name: 'Drop' }))
      expect(onClick).not.toHaveBeenCalled()
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(screen.getByRole('menu')).toBeInTheDocument()
      expect(await axe(screen.getByRole('menu'))).toHaveNoViolations()
    })

    it('the reason may be of the row: a function that returns a TooltipConfig, in the menu and on a button', async () => {
      const action = {
        label: 'Cancel',
        enabled: false,
        tooltip: (r: Item) => ({ content: `${r.name} is invoiced`, showWhenDisabled: true }),
        onClick: vi.fn(),
      }
      const { openMenu } = renderMenu({
        custom: [{ ...action, id: 'a' }, { ...action, id: 'b', position: 'dropdown' }],
      })
      expect(screen.getByTestId('row-action-a-1').closest('span')).toHaveAttribute('data-tooltip-text', 'Alpha is invoiced')
      await openMenu()
      expect(screen.getByRole('menuitem', { name: 'Cancel' })).toHaveAccessibleDescription('Alpha is invoiced')
    })

    it('the reason does not name a standard action without a label', async () => {
      const { openMenu } = renderMenu({
        display: { mode: 'dropdown' },
        standard: {
          view: true,
          edit: { enabled: false, tooltip: { content: 'Already invoiced', showWhenDisabled: true }, handler: vi.fn() },
        },
      })
      await openMenu()
      const edit = screen.getByRole('menuitem', { name: 'Editar' })
      expect(edit).toHaveAccessibleDescription('Already invoiced')
      expect(edit).toHaveAttribute('aria-disabled', 'true')
    })

    it('says nothing without showWhenDisabled, nor while the action is on', async () => {
      const { openMenu, unmount } = renderMenu(off({ content: 'Already invoiced' }))
      await openMenu()
      expect(screen.queryByText('Already invoiced')).not.toBeInTheDocument()
      unmount()
      const on = renderMenu({
        custom: [{ id: 'cancel', label: 'Cancel', position: 'dropdown', tooltip: { content: 'Already invoiced', showWhenDisabled: true }, onClick: vi.fn() }],
      })
      await on.openMenu()
      expect(screen.queryByText('Already invoiced')).not.toBeInTheDocument()
    })

    it('does not repeat a tooltip that is already the name', async () => {
      const { openMenu } = renderMenu({
        custom: [{ id: 'cancel', position: 'dropdown', enabled: false, tooltip: { content: 'Cancel', showWhenDisabled: true }, onClick: vi.fn() }],
      })
      await openMenu()
      expect(screen.getByRole('menuitem')).toHaveTextContent(/^Cancel$/)
    })

    it('resolves a msg() returned by a tooltip function, in the menu and on a button', async () => {
      const tooltip = () => msg('telamonjs.common.close')
      const { openMenu } = renderMenu({
        custom: [
          { id: 'a', tooltip, onClick: vi.fn() },
          { id: 'b', position: 'dropdown', tooltip, onClick: vi.fn() },
        ],
      })
      expect(screen.getByTestId('row-action-a-1')).toHaveAttribute('data-tooltip-text', 'Fechar')
      await openMenu()
      expect(screen.getByRole('menuitem', { name: 'Fechar' })).toBeInTheDocument()
    })
  })

  it('the text of a button does not grow under the mouse', () => {
    renderMenu({ custom: [{ id: 'a', label: 'Approve', onClick: vi.fn() }] })
    expect(screen.getByTestId('row-action-a-1').className).not.toMatch(/hover:text-(lg|base|xl)/)
  })

  describe('Accessibility', () => {
    it('has no axe violations with the confirm dialog open', async () => {
      const { user, openMenu, baseElement } = renderMenu({
        custom: [
          {
            id: 'archive',
            label: 'Archive',
            position: 'dropdown',
            onClick: vi.fn(),
            confirmDialog: { title: 'Archive item?', description: 'Sure?' },
          },
        ],
      })

      await openMenu()
      await user.click(await screen.findByRole('menuitem', { name: 'Archive' }))
      await screen.findByRole('alertdialog')

      expect(await axe(baseElement)).toHaveNoViolations()
    })
  })
})

it('an action that destroys something is red in the menu, the delete of the list too', async () => {
  const { openMenu } = renderMenu({
    display: { mode: 'dropdown' },
    standard: { edit: true, delete: true },
    custom: [{ id: 'void', label: 'Void', variant: 'destructive', onClick: () => {} }],
  })
  await openMenu()
  expect(await screen.findByRole('menuitem', { name: 'Void' })).toHaveClass('text-red-700')
  expect(screen.getByRole('menuitem', { name: 'Excluir' })).toHaveClass('text-red-700')
  expect(screen.getByRole('menuitem', { name: 'Editar' })).not.toHaveClass('text-red-700')
})
