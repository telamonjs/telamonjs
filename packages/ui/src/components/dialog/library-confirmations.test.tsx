/** The library's own confirmations go through ConfirmActionDialog: the button they had, and the app's look. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import { BulkActionsToolbar } from '../../data/BulkActionsToolbar'
import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard'
import { QueueApiProvider } from '../../queue/api/provider'
import FailureGroupsModal from '../../queue/components/FailureGroupsModal'
import QueuesTable from '../../queue/components/QueuesTable'
import { SubList } from '../crud/sub-list'
import { ActionButton } from '../data/DataTableActions'
import { ViewDialog } from './view-dialog'

vi.unmock('../../ui/alert-dialog')
vi.unmock('../../ui/button')
vi.unmock('@radix-ui/react-slot')
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => false }))

const click = async (el: Element) => userEvent.click(el)
const onLeave = vi.fn()

function Guarded() {
  const guard = useUnsavedChangesGuard()
  return (
    <>
      <button onClick={() => { guard.setDirty(true); guard.guard(onLeave) }}>leave</button>
      {guard.dialog}
    </>
  )
}
const api = {
  getJobsAll: async () => ({ jobs: [], total: 0 }),
  getDispatchableJobs: async () => [],
  getFailureGroups: async () => ({
    queueName: 'mail', manualRetry: true, total: 1, scanned: 1,
    groups: [{ reason: 'timeout', sample: 'timeout', count: 1, firstAt: 1, lastAt: 1, jobIds: ['1'] }],
  }),
} as never
const mail = { name: 'mail', displayName: 'Mail', module: 'core', description: '', dispatchable: false, waiting: 1, active: 0, completed: 1, failed: 1, delayed: 0, paused: false }
const bulk = (id: string, variant?: 'destructive', preview = false) => (
  <BulkActionsToolbar
    selectedCount={1}
    selectedRows={[{ id: '1' }]}
    actions={[{ id, label: 'Run', variant, handler: async () => {}, ...(preview ? { preview: async () => ({ summary: 'One order' }) } : { confirmDialog: { title: 'Run?', description: 'Sure?' } }) }]}
  />
)
const queues = <QueuesTable queues={[mail]} onAction={async () => {}} />
const openQueue = async (action: RegExp) => {
  const all = () => screen.getAllByRole('button')
  if (!all().some(b => action.test(b.title))) await click(all()[0]!)
  await click(all().find(b => action.test(b.title))!)
}

const cases: [string, React.ReactNode, () => Promise<unknown>, { button: string; tinted?: string; icon: string; testId?: string }][] = [
  ['delete of a view', <ViewDialog key='v' id='1' open onOpenChange={vi.fn()} title='Order' fetchAction={async () => ({ id: '1' })} renderContent={() => <p>loaded</p>} onDelete={async () => {}} />,
    async () => { await screen.findByText('loaded'); await click(screen.getByTestId('view-dialog-delete-button')) }, { button: 'bg-red-500', icon: 'Trash2' }],
  ['unsaved changes', <Guarded key='g' />, () => click(screen.getByText('leave')), { button: 'bg-red-500', icon: 'AlertTriangle' }],
  ['delete of a sub-list', <SubList key='s' data={[{ id: '1', code: 'A' }]} listFields={[{ header: 'Code', accessorKey: 'code' }]} deleteFn={vi.fn()} />,
    () => click(screen.getAllByTestId('row-action-delete-1')[0]!), { button: 'bg-red-500', icon: 'Trash2' }],
  ['delete of a row', <ActionButton key='r' actionId='delete' row={{ id: '1' } as never} action={{ confirmDialog: true, label: 'Delete', handler: async () => {} }} />,
    () => click(screen.getByRole('button')), { button: 'bg-primary', tinted: 'bg-red-500', icon: 'Trash2' }],
  ['bulk delete', bulk('delete', 'destructive'), () => click(screen.getByTestId('bulk-action-delete')), { button: 'bg-destructive', icon: 'Trash2' }],
  ['bulk preview', bulk('ship', undefined, true), () => click(screen.getByTestId('bulk-action-ship')), { button: 'bg-primary', icon: 'HelpCircle' }],
  ['clean of a queue', queues, () => openQueue(/Limpar/), { button: 'bg-destructive', icon: 'Trash2' }],
  ['discard of a failure group', <FailureGroupsModal key='f' queueName='mail' onClose={vi.fn()} />,
    async () => click(await screen.findByRole('button', { name: /Descartar/ })), { button: 'bg-destructive', icon: 'Trash2', testId: 'failure-groups-confirm' }],
]

describe.each(cases)('%s', (_name, ui, open, expected) => {
  const show = async (confirmHeader?: 'tinted') => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <QueueApiProvider adapter={api}>
          <DialogDefaultsProvider confirmHeader={confirmHeader}>{ui}</DialogDefaultsProvider>
        </QueueApiProvider>
      </QueryClientProvider>
    )
    await open()
    return waitFor(() => screen.getByRole('alertdialog'))
  }

  it('is plain, with the button it had', async () => {
    const dialog = await show()
    expect(dialog.querySelector('[data-slot=confirm-header]')).toBeNull()
    expect(screen.getByTestId(expected.testId ?? 'modal-confirm')).toHaveClass(expected.button)
  })

  it('takes the tinted header of the app, without an icon in the button', async () => {
    const dialog = await show('tinted')
    expect(dialog.querySelector('[data-slot=confirm-header] svg')).toHaveAttribute('data-icon', expected.icon)
    const button = screen.getByTestId(expected.testId ?? 'modal-confirm')
    expect(button.querySelector('svg')).toBeNull()
    if (expected.tinted) expect(button).toHaveClass(expected.tinted)
  })
})

it('tinted: the variant of a row delete, when it has one, is the one of the button and of the band', async () => {
  render(
    <DialogDefaultsProvider confirmHeader='tinted'>
      <ActionButton actionId='delete' row={{ id: '1' } as never} action={{ confirmDialog: { title: 'Archive?', variant: 'default' }, label: 'Archive', handler: async () => {} }} />
    </DialogDefaultsProvider>
  )
  await click(screen.getByRole('button'))
  const dialog = await waitFor(() => screen.getByRole('alertdialog'))
  expect(screen.getByTestId('modal-confirm')).toHaveClass('bg-primary')
  expect(dialog.querySelector('[data-slot=confirm-header] .bg-blue-600 svg')).toHaveAttribute('data-icon', 'Trash2')
})
