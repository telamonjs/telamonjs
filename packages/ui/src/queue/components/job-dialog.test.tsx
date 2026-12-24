/** The modals of the jobs dashboard share one frame: a named dialog that holds the focus and gives it back. */
import { useState, type ReactNode } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { QueueApiProvider } from '../api/provider'
import type { QueueApiAdapter } from '../api/types'
import type { JobConfig } from '../types'
import DispatchJobModal from './DispatchJobModal'
import FailureGroupsModal from './FailureGroupsModal'
import JobConfigDialog from './JobConfigDialog'
import JobsListModal from './JobsListModal'

const adapter = {
  getJobsAll: vi.fn().mockResolvedValue({ jobs: [], total: 0 }),
  getFailureGroups: vi.fn().mockResolvedValue({ queueName: 'sync', manualRetry: true, total: 0, scanned: 0, groups: [] }),
} as unknown as QueueApiAdapter

const job = { name: 'sync', displayName: 'Sync', module: 'core', description: 'Pulls orders', dispatchable: true }
const config = { jobName: 'sync', module: 'core', enabled: true, priority: 5 } as unknown as JobConfig

type Modal = (open: boolean, onClose: () => void) => ReactNode
const modals: Array<[name: string, title: RegExp, description: RegExp, modal: Modal]> = [
  ['JobsListModal', /^Jobs Falhas$/, /0 jobs?/, (open, onClose) => <JobsListModal status={open ? 'failed' : null} onClose={onClose} />],
  ['FailureGroupsModal', /^Falhas por causa/, /./, (open, onClose) => (
    <FailureGroupsModal queueName={open ? 'sync' : null} onClose={onClose} />
  )],
  ['DispatchJobModal', /^Executar Job$/, /./, (open, onClose) => <DispatchJobModal job={open ? job : null} onClose={onClose} />],
  ['JobConfigDialog', /./, /^sync$/, (open, onClose) => (
    <JobConfigDialog job={open ? config : null} onClose={onClose} onUpdate={vi.fn()} />
  )],
]

function Opener({ modal }: { modal: Modal }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>open</button>
      {modal(open, () => setOpen(false))}
    </>
  )
}

describe.each(modals)('%s in the frame of the job dialogs', (_, title, description, modal) => {
  const open = async () => {
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <QueueApiProvider adapter={adapter}>
          <Opener modal={modal} />
        </QueueApiProvider>
      </QueryClientProvider>
    )
    await user.click(screen.getByRole('button', { name: 'open' }))
    return user
  }

  it('is a dialog with a name and a description, and the page behind it is out of reach', async () => {
    await open()
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAccessibleName(title)
    expect(dialog).toHaveAccessibleDescription(description)
    expect(screen.queryByRole('button', { name: 'open' })).not.toBeInTheDocument()
  })

  it('takes the focus and gives it back on Escape', async () => {
    const user = await open()
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'open' })).toHaveFocus())
  })

  it('closes with a click outside', async () => {
    const user = await open()
    await user.click(document.querySelector('.fixed.inset-0') as HTMLElement)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
