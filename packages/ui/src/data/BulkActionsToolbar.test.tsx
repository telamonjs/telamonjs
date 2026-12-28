/**
 * BulkActionsToolbar: legacy actions, `permission`, `preview` (blocked rows
 * left out of the batch) and batch `undo`. Runs against the REAL Radix
 * AlertDialog and DropdownMenu so the dialog and axe see production markup.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { ReactNode } from 'react'

import { BulkActionsToolbar, type BulkAction } from './BulkActionsToolbar'
import { PermissionsProvider } from '../providers/PermissionsProvider'
import { msg } from '../i18n/msg'

expect.extend(axeMatchers)

vi.unmock('../ui/button')
vi.unmock('../ui/alert-dialog')
vi.unmock('@radix-ui/react-slot')

// dropdown-menu is swapped by a resolve.alias in vitest.config.ts; point the
// specifier back at the real module through an absolute path.
vi.mock('../ui/dropdown-menu', async () => {
  return await vi.importActual<typeof import('../ui/dropdown-menu')>(
    new URL('../ui/dropdown-menu.tsx', import.meta.url).pathname
  )
})

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}))

interface Invoice {
  id: string
  number: string
  status: 'open' | 'cancelled'
}

const invoices: Invoice[] = [
  { id: '1', number: 'INV-001', status: 'open' },
  { id: '2', number: 'INV-002', status: 'cancelled' },
  { id: '3', number: 'INV-003', status: 'open' },
]
const open = invoices.filter(i => i.status === 'open')

const blockCancelled = async (rows: Invoice[]) => ({
  summary: <p>{`Mark ${rows.length} invoices as paid`}</p>,
  blocked: rows
    .filter(r => r.status === 'cancelled')
    .map(row => ({ row, reason: 'Invoice is cancelled' })),
})

function renderToolbar(
  actions: BulkAction<Invoice>[],
  { rows = invoices, wrapper }: { rows?: Invoice[]; wrapper?: (p: { children: ReactNode }) => ReactNode } = {}
) {
  const user = userEvent.setup()
  const onClearSelection = vi.fn()
  render(
    <BulkActionsToolbar
      selectedCount={rows.length}
      selectedRows={rows}
      actions={actions}
      onClearSelection={onClearSelection}
    />,
    wrapper ? { wrapper } : undefined
  )
  // Custom ids live in the "more" menu, or are a button when there is only one
  const pick = async (label: string) => {
    const more = screen.queryByRole('button', { name: 'Mais ações em lote' })
    if (!more) return user.click(screen.getByRole('button', { name: label }))
    await user.click(more)
    await user.click(await screen.findByRole('menuitem', { name: label }))
  }
  return { user, onClearSelection, pick }
}

/** The options object of the last toast.success call with an `action`. */
function lastUndoToast() {
  const call = toastSuccess.mock.calls.find(c => c[1]?.action)
  return call as [string, { action: { label: string; onClick: () => void } }] | undefined
}

describe('BulkActionsToolbar', () => {
  beforeEach(() => vi.clearAllMocks())

  describe('Rendering', () => {
    it('renders the selection count and the actions', () => {
      renderToolbar([{ id: 'delete', label: 'Delete', handler: vi.fn() }])
      expect(screen.getByText('3 itens selecionados')).toBeInTheDocument()
      expect(screen.getByTestId('bulk-action-delete')).toHaveTextContent('Delete')
    })

    it('a single custom action is a button, not a "more" menu', () => {
      renderToolbar([
        { id: 'delete', label: 'Delete', handler: vi.fn() },
        { id: 'pay', label: 'Mark as paid', handler: vi.fn() },
      ])
      expect(screen.getByTestId('bulk-action-pay')).toHaveTextContent('Mark as paid')
      expect(screen.queryByRole('button', { name: 'Mais ações em lote' })).not.toBeInTheDocument()
    })

    it('two or more custom actions go in the "more" menu', () => {
      renderToolbar([
        { id: 'pay', label: 'Mark as paid', handler: vi.fn() },
        { id: 'remind', label: 'Send reminder', handler: vi.fn() },
      ])
      expect(screen.getByRole('button', { name: 'Mais ações em lote' })).toBeInTheDocument()
      expect(screen.queryByTestId('bulk-action-pay')).not.toBeInTheDocument()
    })

    it('`display` chooses the button or the menu, for each action', async () => {
      const { user } = renderToolbar([
        { id: 'delete', label: 'Delete', display: 'menu', handler: vi.fn() },
        { id: 'export', label: 'Export', handler: vi.fn() },
        { id: 'pay', label: 'Mark as paid', display: 'button', handler: vi.fn() },
        { id: 'remind', label: 'Send reminder', handler: vi.fn() },
        { id: 'accept', label: 'Accept', display: 'button', handler: vi.fn() },
      ])
      expect(screen.getAllByTestId(/^bulk-action-/).map(b => b.textContent)).toEqual([
        'Mark as paid',
        'Accept',
        'Export',
      ])
      await user.click(screen.getByRole('button', { name: 'Mais ações em lote' }))
      expect((await screen.findAllByRole('menuitem')).map(i => i.textContent)).toEqual(['Send reminder', 'Delete'])
    })

    it('the bar wraps with or without `display`, and a long label is cut', () => {
      renderToolbar([{ id: 'delete', label: 'Delete', handler: vi.fn() }])
      const button = screen.getByTestId('bulk-action-delete')
      expect(button).toHaveClass('max-w-full')
      expect(button.parentElement).toHaveClass('flex-wrap')
      expect(button.parentElement!.parentElement).toHaveClass('flex-wrap')
    })

    it("a single action with `display: 'menu'` goes in the menu", () => {
      renderToolbar([{ id: 'pay', label: 'Mark as paid', display: 'menu', handler: vi.fn() }])
      expect(screen.getByRole('button', { name: 'Mais ações em lote' })).toBeInTheDocument()
      expect(screen.queryByTestId('bulk-action-pay')).not.toBeInTheDocument()
    })

    it('shows a loading state while the preview resolves', async () => {
      let resolve!: (v: Awaited<ReturnType<typeof blockCancelled>>) => void
      const preview = vi.fn(() => new Promise<Awaited<ReturnType<typeof blockCancelled>>>(r => (resolve = r)))
      const { user } = renderToolbar([{ id: 'delete', label: 'Delete', preview, handler: vi.fn() }])

      await user.click(screen.getByTestId('bulk-action-delete'))

      expect(screen.getByRole('status')).toHaveTextContent('Preparando a prévia…')
      expect(screen.getByTestId('bulk-action-delete')).toBeDisabled()
      resolve(await blockCancelled(invoices))
      expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('a legacy action runs on click with every selected row, as before', async () => {
      const handler = vi.fn(async () => undefined)
      const { user, onClearSelection } = renderToolbar([{ id: 'delete', label: 'Delete', handler }])

      await user.click(screen.getByTestId('bulk-action-delete'))

      await waitFor(() => expect(handler).toHaveBeenCalledWith(invoices))
      expect(toastSuccess).toHaveBeenCalledWith('Ação executada com sucesso')
      expect(onClearSelection).toHaveBeenCalled()
    })

    it('a legacy confirmDialog still asks before running', async () => {
      const handler = vi.fn(async () => undefined)
      const { user } = renderToolbar([
        { id: 'delete', label: 'Delete', confirmDialog: { title: 'Delete all?', description: 'Sure?' }, handler },
      ])

      await user.click(screen.getByTestId('bulk-action-delete'))
      expect(await screen.findByRole('alertdialog')).toHaveTextContent('Delete all?')
      expect(handler).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'Confirmar' }))
      await waitFor(() => expect(handler).toHaveBeenCalledWith(invoices))
    })

    it('preview opens a dialog with the summary and the blocked rows with their reasons', async () => {
      const handler = vi.fn()
      const { pick } = renderToolbar([
        { id: 'pay', label: 'Mark as paid', preview: blockCancelled, rowLabel: r => r.number, handler },
      ])

      await pick('Mark as paid')

      const dialog = await screen.findByRole('alertdialog')
      expect(dialog).toHaveTextContent('Mark as paid')
      expect(dialog).toHaveTextContent('Mark 3 invoices as paid')
      expect(dialog).toHaveTextContent('1 item será ignorado')
      const blocked = within(dialog).getByRole('list')
      expect(within(blocked).getByRole('listitem')).toHaveTextContent('INV-002: Invoice is cancelled')
      expect(handler).not.toHaveBeenCalled()
    })

    it('without rowLabel a blocked row is named by its position in the selection', async () => {
      const { pick } = renderToolbar([{ id: 'pay', label: 'Mark as paid', preview: blockCancelled, handler: vi.fn() }])

      await pick('Mark as paid')

      expect(await screen.findByRole('listitem')).toHaveTextContent('Linha 2: Invoice is cancelled')
    })

    it('a reason may be a msg() reference', async () => {
      const { pick } = renderToolbar([
        {
          id: 'pay',
          label: 'Mark as paid',
          preview: async rows => ({ summary: 'ok', blocked: [{ row: rows[0], reason: msg('telamonjs.common.cancel') }] }),
          handler: vi.fn(),
        },
      ])

      await pick('Mark as paid')

      expect(await screen.findByRole('listitem')).toHaveTextContent('Linha 1: Cancelar')
    })

    it('confirm runs the handler with only the unblocked rows', async () => {
      const handler = vi.fn(async () => ({ success: true }))
      const { user, pick, onClearSelection } = renderToolbar([
        { id: 'pay', label: 'Mark as paid', preview: blockCancelled, handler },
      ])

      await pick('Mark as paid')
      await screen.findByRole('alertdialog')
      await user.click(screen.getByRole('button', { name: 'Confirmar' }))

      await waitFor(() => expect(handler).toHaveBeenCalledWith(open))
      expect(handler).toHaveBeenCalledTimes(1)
      expect(onClearSelection).toHaveBeenCalled()
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    })

    it('cancel closes the dialog and runs nothing', async () => {
      const handler = vi.fn()
      const { user, pick, onClearSelection } = renderToolbar([
        { id: 'pay', label: 'Mark as paid', preview: blockCancelled, handler },
      ])

      await pick('Mark as paid')
      await screen.findByRole('alertdialog')
      await user.click(screen.getByRole('button', { name: 'Cancelar' }))

      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
      expect(handler).not.toHaveBeenCalled()
      expect(onClearSelection).not.toHaveBeenCalled()
    })

    it('preview takes its texts and its icon from confirmDialog, with the rows that will run', async () => {
      const n = vi.fn((rows: Invoice[]) => rows.map(r => r.number).join(' + '))
      const { pick } = renderToolbar([
        {
          id: 'pay',
          label: 'Mark as paid',
          confirmDialog: {
            title: rows => `Pay ${n(rows)}?`,
            description: 'Not shown',
            subtitle: rows => `${rows.length} invoices`,
            icon: 'Wallet',
            iconColor: 'green',
            confirmText: rows => `Pay ${rows.length} invoices`,
            cancelText: () => 'Not now',
          },
          preview: blockCancelled,
          handler: vi.fn(),
        },
      ])

      await pick('Mark as paid')

      const dialog = await screen.findByRole('alertdialog', { name: /^Pay INV-001 \+ INV-003\?/ })
      expect(dialog).toHaveTextContent('2 invoices')
      expect(dialog).toHaveTextContent('Mark 3 invoices as paid')
      expect(dialog).not.toHaveTextContent('Not shown')
      expect(within(dialog).getByRole('button', { name: 'Pay 2 invoices' })).toBeEnabled()
      expect(within(dialog).getByRole('button', { name: 'Not now' })).toBeInTheDocument()
      expect(dialog.querySelector('svg')).toBeInTheDocument()
    })

    it('preview with every row blocked: the functions of confirmDialog are not called', async () => {
      const first = vi.fn((rows: Invoice[]) => rows[0].number)
      const { pick } = renderToolbar(
        [
          {
            id: 'pay',
            label: 'Mark as paid',
            confirmDialog: { title: first, confirmText: first, cancelText: 'Close' },
            preview: blockCancelled,
            handler: vi.fn(),
          },
        ],
        { rows: [invoices[1]] }
      )

      await pick('Mark as paid')

      const dialog = await screen.findByRole('alertdialog', { name: 'Mark as paid' })
      expect(within(dialog).getByRole('button', { name: 'Confirmar' })).toBeDisabled()
      expect(within(dialog).getByRole('button', { name: 'Close' })).toBeEnabled()
      expect(first).not.toHaveBeenCalled()
    })

    it('confirmText and cancelText may be functions of the rows without a preview too', async () => {
      const { user } = renderToolbar([
        {
          id: 'delete',
          label: 'Delete',
          confirmDialog: { title: 'Delete?', confirmText: rows => `Delete ${rows.length}`, cancelText: () => 'Keep' },
          handler: vi.fn(),
        },
      ])
      await user.click(screen.getByTestId('bulk-action-delete'))
      expect(await screen.findByRole('button', { name: 'Delete 3' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Keep' })).toBeInTheDocument()
    })

    it('Undo calls undo(batchId, rows actually run) and toasts the outcome', async () => {
      const handler = vi.fn(async () => ({ batchId: 'b-42' }))
      const undo = vi.fn(async () => undefined)
      const { user, pick } = renderToolbar([
        { id: 'pay', label: 'Mark as paid', preview: blockCancelled, handler, undo },
      ])

      await pick('Mark as paid')
      await screen.findByRole('alertdialog')
      await user.click(screen.getByRole('button', { name: 'Confirmar' }))

      await waitFor(() => expect(lastUndoToast()).toBeDefined())
      const [message, options] = lastUndoToast()!
      expect(message).toBe('Concluído em 2 itens')
      expect(options.action.label).toBe('Desfazer')

      options.action.onClick()

      await waitFor(() => expect(undo).toHaveBeenCalledWith('b-42', open))
      await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Ação desfeita'))
    })
  })

  describe('State Management', () => {
    it('{ success: true, message } toasts the message and clears the selection', async () => {
      const { user, onClearSelection } = renderToolbar([
        { id: 'delete', label: 'Delete', handler: async () => ({ success: true, message: 'Deleted 3' }) },
      ])
      await user.click(screen.getByTestId('bulk-action-delete'))
      await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Deleted 3'))
      expect(onClearSelection).toHaveBeenCalled()
    })

    it('{ success: false, message } toasts the error and keeps the selection', async () => {
      const { user, onClearSelection } = renderToolbar([
        { id: 'delete', label: 'Delete', handler: async () => ({ success: false, message: 'Nope' }) },
      ])
      await user.click(screen.getByTestId('bulk-action-delete'))
      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Nope'))
      expect(onClearSelection).not.toHaveBeenCalled()
    })

    it('{ cancelled: true } closes quietly: no toast and the selection stays', async () => {
      const handler = vi.fn(async () => ({ cancelled: true }))
      const { user, onClearSelection } = renderToolbar([{ id: 'delete', label: 'Delete', handler }])
      await user.click(screen.getByTestId('bulk-action-delete'))
      await waitFor(() => expect(handler).toHaveBeenCalled())
      await waitFor(() => expect(screen.getByTestId('bulk-action-delete')).toBeEnabled())
      expect(toastError).not.toHaveBeenCalled()
      expect(toastSuccess).not.toHaveBeenCalled()
      expect(onClearSelection).not.toHaveBeenCalled()
    })

    it('{ batchId } without success counts as success; without undo it keeps the plain toast', async () => {
      const { user, onClearSelection } = renderToolbar([
        { id: 'delete', label: 'Delete', handler: async () => ({ batchId: 'b-1' }) },
      ])
      await user.click(screen.getByTestId('bulk-action-delete'))
      await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Ação executada com sucesso'))
      expect(onClearSelection).toHaveBeenCalled()
    })

    it('the undo toast carries the handler message when there is one', async () => {
      const { user } = renderToolbar([
        {
          id: 'delete',
          label: 'Delete',
          handler: async () => ({ success: true, message: 'Archived', batchId: 'b' }),
          undo: vi.fn(async () => undefined),
        },
      ])
      await user.click(screen.getByTestId('bulk-action-delete'))
      await waitFor(() => expect(lastUndoToast()?.[0]).toBe('Archived'))
    })

    it('a failed run with undo shows no undo toast', async () => {
      const { user } = renderToolbar([
        { id: 'delete', label: 'Delete', handler: async () => ({ success: false }), undo: vi.fn() },
      ])
      await user.click(screen.getByTestId('bulk-action-delete'))
      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Erro ao executar ação'))
      expect(lastUndoToast()).toBeUndefined()
    })
  })

  describe('Edge Cases', () => {
    it('every row blocked: Confirm is disabled with an explanatory line', async () => {
      const handler = vi.fn()
      const { pick } = renderToolbar(
        [{ id: 'pay', label: 'Mark as paid', preview: blockCancelled, handler }],
        { rows: [invoices[1]] }
      )

      await pick('Mark as paid')

      const dialog = await screen.findByRole('alertdialog')
      expect(dialog).toHaveTextContent('Nenhum dos itens selecionados pode ser processado.')
      expect(within(dialog).getByRole('button', { name: 'Confirmar' })).toBeDisabled()
      expect(handler).not.toHaveBeenCalled()
    })

    it('a rejected preview toasts and runs nothing', async () => {
      const handler = vi.fn()
      const { pick } = renderToolbar([
        { id: 'pay', label: 'Mark as paid', preview: async () => { throw new Error('Server down') }, handler },
      ])

      await pick('Mark as paid')

      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Server down'))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(handler).not.toHaveBeenCalled()
    })

    it('a rejected preview without a message falls back to the generic text', async () => {
      const { pick } = renderToolbar([
        { id: 'pay', label: 'Mark as paid', preview: () => Promise.reject(null), handler: vi.fn() },
      ])
      await pick('Mark as paid')
      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Não foi possível preparar a prévia'))
    })

    it('a rejected undo toasts the error', async () => {
      const { user } = renderToolbar([
        {
          id: 'delete',
          label: 'Delete',
          handler: async () => ({ batchId: 'b-7' }),
          undo: async () => { throw new Error('Too late') },
        },
      ])
      await user.click(screen.getByTestId('bulk-action-delete'))
      await waitFor(() => expect(lastUndoToast()).toBeDefined())

      lastUndoToast()![1].action.onClick()

      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Too late'))
    })

    it('undo gets an undefined batchId when the handler returned none', async () => {
      const undo = vi.fn(async () => undefined)
      const { user } = renderToolbar([{ id: 'delete', label: 'Delete', handler: async () => undefined, undo }])
      await user.click(screen.getByTestId('bulk-action-delete'))
      await waitFor(() => expect(lastUndoToast()).toBeDefined())
      lastUndoToast()![1].action.onClick()
      await waitFor(() => expect(undo).toHaveBeenCalledWith(undefined, invoices))
    })

    it('permission hides the action when the PermissionsProvider denies it', () => {
      const can = (perm: string) => perm === 'invoices.export'
      renderToolbar(
        [
          { id: 'delete', label: 'Delete', permission: 'invoices.delete', handler: vi.fn() },
          { id: 'export', label: 'Export', permission: ['invoices.admin', 'invoices.export'], handler: vi.fn() },
        ],
        { wrapper: ({ children }) => <PermissionsProvider can={can}>{children}</PermissionsProvider> }
      )
      expect(screen.queryByTestId('bulk-action-delete')).not.toBeInTheDocument()
      expect(screen.getByTestId('bulk-action-export')).toBeInTheDocument()
    })

    it('every action denied: no "more" menu is left behind', () => {
      renderToolbar([{ id: 'pay', label: 'Pay', permission: 'invoices.pay', handler: vi.fn() }], {
        wrapper: ({ children }) => <PermissionsProvider can={() => false}>{children}</PermissionsProvider>,
      })
      expect(screen.queryByRole('button', { name: 'Mais ações em lote' })).not.toBeInTheDocument()
    })

    it('without a checker, permission is not enforced (same as row actions)', () => {
      renderToolbar([{ id: 'delete', label: 'Delete', permission: 'invoices.delete', handler: vi.fn() }])
      expect(screen.getByTestId('bulk-action-delete')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('the preview dialog has no axe violations', async () => {
      const { pick } = renderToolbar([
        { id: 'pay', label: 'Mark as paid', preview: blockCancelled, rowLabel: r => r.number, handler: vi.fn() },
      ])
      await pick('Mark as paid')
      const dialog = await screen.findByRole('alertdialog')
      expect(dialog).toHaveAccessibleName('Mark as paid')
      expect(await axe(dialog)).toHaveNoViolations()
    })
  })
})

describe('the look of the actions', () => {
  const action = (id: string, extra: Partial<BulkAction<Invoice>> = {}): BulkAction<Invoice> => ({ id, label: id, handler: async () => {}, ...extra })

  it('confirmDialog takes the icon, its color and a line under the title', async () => {
    render(<BulkActionsToolbar selectedCount={2} selectedRows={open} actions={[action('void', { confirmDialog: { title: 'Void?', description: 'No way back', icon: 'Ban', iconColor: 'purple', subtitle: rows => `${rows.length} invoices` } })]} />)
    await userEvent.click(screen.getByTestId('bulk-action-void'))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('2 invoices')).toBeInTheDocument()
    expect(dialog.querySelector('[data-slot=confirm-header]')?.innerHTML).toContain('purple')
  })

  it('a destructive action of the menu is red', async () => {
    render(<BulkActionsToolbar selectedCount={2} selectedRows={open} actions={[action('send'), action('void', { variant: 'destructive' })]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mais ações em lote' }))
    expect(await screen.findByRole('menuitem', { name: 'void' })).toHaveClass('text-red-700')
    expect(screen.getByRole('menuitem', { name: 'send' })).not.toHaveClass('text-red-700')
  })
})
