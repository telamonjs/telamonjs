/**
 * The row of `QueuesTable` that opens in place: rendered through the table, with
 * the real modals and tooltips. Time is fixed (22 Dec 2026, 15:00 in São Paulo).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import type { ReactNode } from 'react'
import { withAppMessages } from '../../test/intl'
import { QueueApiProvider } from '../api/provider'
import type { QueueApiAdapter } from '../api/types'
import type { JobInfo, QueueHealth, QueueStats } from '../types'
import QueuesTable from './QueuesTable'
import { QueueReadOnlyContext } from './read-only-context'

expect.extend(axeMatchers)

declare module 'vitest' {
  interface Assertion<T = unknown> extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}

const at = (iso: string) => new Date(`${iso}-03:00`).getTime()
const NOW = at('2026-12-22T15:00:00')

const queue: QueueStats = {
  name: 'billing_send-invoices',
  displayName: 'Send invoices',
  module: 'billing',
  description: '',
  dispatchable: true,
  waiting: 0,
  active: 0,
  completed: 2,
  failed: 1,
  delayed: 0,
  paused: false,
}
const other: QueueStats = { ...queue, name: 'billing_close-month', displayName: 'Close month', dispatchable: false }

const health: QueueHealth = {
  name: queue.name,
  displayName: queue.displayName,
  module: 'billing',
  dispatchable: true,
  manualRetry: true,
  paused: false,
  schedule: null,
  nextRunAt: null,
  lastCompletedAt: at('2026-12-21T10:00:00'),
  lastFailedAt: at('2026-12-22T14:30:00'),
  completedLastHour: 0,
  failedLastHour: 1,
  waiting: 0,
  active: 0,
  status: 'failing',
}

const run = (id: string, status: 'completed' | 'failed', finished: string, extra: Partial<JobInfo> = {}): JobInfo => ({
  id,
  name: 'send',
  queueName: queue.name,
  data: {},
  progress: 0,
  attemptsMade: 1,
  attemptsMax: 1,
  timestamp: 1,
  finishedOn: at(finished),
  status,
  ...extra,
})
const failed = run('f1', 'failed', '2026-12-22T14:30:00', { failedReason: 'Gateway timeout' })
const done = run('c1', 'completed', '2026-12-21T10:00:00')

interface Options {
  jobs?: JobInfo[]
  getHistory?: QueueApiAdapter['getHistory']
  health?: QueueHealth | null
  queues?: QueueStats[]
  readOnly?: boolean
  rowAction?: (queueName: string) => ReactNode
  locale?: 'en' | 'pt-BR'
}

function setup({
  jobs = [failed, done],
  getHistory = vi.fn().mockResolvedValue({ jobs }),
  health: entry = health,
  queues = [queue],
  readOnly = false,
  rowAction,
  locale = 'pt-BR',
}: Options = {}) {
  const adapter = {
    getHistory,
    getJobs: vi.fn().mockResolvedValue({ jobs: [], total: 0 }),
    dispatchJob: vi.fn(),
  } as unknown as QueueApiAdapter
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const Intl = locale === 'en' ? withAppMessages({}) : ({ children }: { children: ReactNode }) => <>{children}</>
  const view = render(
    <Intl>
      <QueryClientProvider client={queryClient}>
        <QueueApiProvider adapter={adapter}>
          <QueueReadOnlyContext.Provider value={readOnly}>
            <QueuesTable
              queues={queues}
              health={entry ? new Map([[entry.name, entry]]) : undefined}
              rowAction={rowAction}
            />
          </QueueReadOnlyContext.Provider>
        </QueueApiProvider>
      </QueryClientProvider>
    </Intl>
  )
  return { ...view, getHistory, user: userEvent.setup() }
}

const arrow = (label = 'Send invoices') => screen.getByRole('button', { name: `Detalhes: ${label}` })

async function open(options?: Options) {
  const view = setup(options)
  await view.user.click(screen.getByTestId('queue-module-toggle-billing'))
  await view.user.click(arrow())
  return view
}

const details = () => screen.getByRole('group', { name: 'Detalhes: Send invoices' })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('QueuesTable: the row that opens in place', () => {
  describe('Rendering', () => {
    it('shows the error, the runs from oldest to newest and the streak', async () => {
      await open({ health: { ...health, failureStreak: { count: 3, since: at('2026-12-22T03:10:00'), atLeast: false } } })
      expect(await within(details()).findByText('Gateway timeout')).toBeInTheDocument()
      expect(within(details()).getByText('Último erro, 14:30')).toBeInTheDocument()
      expect(within(details()).getByText('3 falhas seguidas, desde 03:10')).toBeInTheDocument()
      const runs = within(within(details()).getByRole('list', { name: 'Últimas execuções' })).getAllByRole('button')
      expect(runs.map(r => r.getAttribute('aria-label'))).toEqual(['Concluído, 21/12/2026, 10:00', 'Falha, 14:30'])
      // not by colour alone
      expect(within(runs[0]).getByTestId('icon-checkcircle')).toBeInTheDocument()
      expect(within(runs[1]).getByTestId('icon-xcircle')).toBeInTheDocument()
    })

    it('the streak has the date when it did not start today, and "or more" when older ones may be gone', async () => {
      await open({ health: { ...health, failureStreak: { count: 5, since: at('2026-12-20T03:10:00'), atLeast: true } } })
      expect(await screen.findByText('5 ou mais falhas seguidas, desde 20/12/2026, 03:10')).toBeInTheDocument()
    })

    it('an older server, without the streak, shows everything else', async () => {
      await open()
      expect(await screen.findByText('Gateway timeout')).toBeInTheDocument()
      expect(screen.queryByText(/falhas? seguidas?|desde/)).not.toBeInTheDocument()
    })

    it('says the error is of an earlier run when the last one completed', async () => {
      await open({ jobs: [run('c2', 'completed', '2026-12-22T14:45:00'), failed, done] })
      expect(
        await screen.findByText('Erro de uma execução anterior, 14:30. A última concluiu.')
      ).toBeInTheDocument()
    })

    it('has no error block when nothing failed, nor when the failure has no message', async () => {
      const { unmount } = await open({ jobs: [done] })
      expect(await screen.findByRole('list', { name: 'Últimas execuções' })).toBeInTheDocument()
      expect(screen.queryByText(/erro/i)).not.toBeInTheDocument()
      unmount()
      await open({ jobs: [{ ...failed, failedReason: '' }] })
      expect(await screen.findByRole('list', { name: 'Últimas execuções' })).toBeInTheDocument()
      expect(screen.queryByText(/erro/i)).not.toBeInTheDocument()
    })

    it('has English texts', async () => {
      const { user } = setup({ locale: 'en' })
      await user.click(screen.getByTestId('queue-module-toggle-billing'))
      await user.click(screen.getByRole('button', { name: 'Details: Send invoices' }))
      expect(await screen.findByRole('button', { name: 'View log' })).toBeInTheDocument()
      expect(screen.getByRole('list', { name: 'Last runs' })).toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('the arrow is a disclosure button; several rows open, and the history is read only while open', async () => {
      const { user, getHistory } = setup({ queues: [queue, other] })
      await user.click(screen.getByTestId('queue-module-toggle-billing'))
      expect(getHistory).not.toHaveBeenCalled()
      expect(arrow()).toHaveAttribute('aria-expanded', 'false')
      expect(arrow()).not.toHaveAttribute('aria-controls')

      await user.click(arrow())
      expect(arrow()).toHaveAttribute('aria-expanded', 'true')
      expect(document.getElementById(arrow().getAttribute('aria-controls')!)).toContainElement(details())
      expect(getHistory).toHaveBeenCalledTimes(1)
      expect(getHistory).toHaveBeenCalledWith(queue.name, 12)

      await user.click(arrow('Close month'))
      expect(getHistory).toHaveBeenLastCalledWith(other.name, 12)
      expect(screen.getAllByRole('group', { name: /^Detalhes:/ })).toHaveLength(2)

      await user.click(arrow())
      expect(screen.queryByRole('group', { name: 'Detalhes: Send invoices' })).not.toBeInTheDocument()
    })

    it('cuts a long error, and "Show all" brings the rest', async () => {
      const failedReason = ['line 1', 'line 2', 'line 3', 'line 4 <b>bold</b>'].join('\n')
      const { user } = await open({ jobs: [{ ...failed, failedReason }] })
      const more = await screen.findByRole('button', { name: 'Mostrar tudo' })
      expect(details()).not.toHaveTextContent('line 4')
      await user.click(more)
      // text, never HTML
      expect(details()).toHaveTextContent('line 4 <b>bold</b>')
      await user.click(screen.getByRole('button', { name: 'Mostrar menos' }))
      expect(details()).not.toHaveTextContent('line 4')
    })

    it('"Run now" opens the dispatch modal', async () => {
      const { user } = await open()
      await user.click(within(details()).getByRole('button', { name: 'Executar Agora' }))
      expect(screen.getByText('Executar Job')).toBeInTheDocument()
    })

    it('"View log" opens the newest run, a mark opens its own, and Escape closes it', async () => {
      const { user } = await open()
      await user.click(await screen.findByRole('button', { name: 'Ver log' }))
      expect(screen.getByText('f1')).toBeInTheDocument()
      await user.keyboard('{Escape}')
      expect(screen.queryByText('f1')).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Concluído, 21/12/2026, 10:00' }))
      expect(screen.getByText('c1')).toBeInTheDocument()
    })

    it('a mark shows its status and time on keyboard focus', async () => {
      await open()
      const mark = await screen.findByRole('button', { name: 'Falha, 14:30' })
      act(() => mark.focus())
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Falha, 14:30')
    })

    it('the name button still opens the dispatch modal, and does not open the row', async () => {
      const { user } = setup()
      await user.click(screen.getByTestId('queue-module-toggle-billing'))
      await user.click(screen.getByTestId(`queue-detail-${queue.name}`))
      expect(screen.getByRole('dialog', { name: 'Executar Job' })).toBeInTheDocument()
      await user.keyboard('{Escape}')
      expect(arrow()).toHaveAttribute('aria-expanded', 'false')
    })
  })

  describe('State Management', () => {
    it('loading, then an error with a retry', async () => {
      const getHistory = vi
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue({ jobs: [failed] })
      const { user } = await open({ getHistory })
      expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar as execuções desta fila.')
      await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
      expect(await screen.findByText('Gateway timeout')).toBeInTheDocument()
    })

    it('says it is loading', async () => {
      await open({ getHistory: vi.fn(() => new Promise<never>(() => {})) })
      expect(screen.getByRole('status')).toHaveTextContent('Carregando execuções...')
    })

    it('says when no run is kept, without "View log"', async () => {
      await open({ jobs: [] })
      expect(await screen.findByText('Nenhuma execução guardada.')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Ver log' })).not.toBeInTheDocument()
    })

    it('orders the runs itself: an older server sends them by creation', async () => {
      await open({ jobs: [done, failed] })
      expect(await screen.findByText('Último erro, 14:30')).toBeInTheDocument()
    })
  })

  describe('rowAction', () => {
    it('draws the button of the app after the others, also when read-only', async () => {
      const rowAction = vi.fn((name: string) => <a href={`/runs/${name}`}>Open runs</a>)
      await open({ rowAction, readOnly: true })
      await screen.findByText('Gateway timeout')
      expect(within(details()).queryByRole('button', { name: 'Executar Agora' })).not.toBeInTheDocument()
      const link = within(details()).getByRole('link', { name: 'Open runs' })
      expect(link).toHaveAttribute('href', `/runs/${queue.name}`)
      const log = within(details()).getByRole('button', { name: 'Ver log' })
      expect(log.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('null draws nothing', async () => {
      await open({ rowAction: () => null })
      await screen.findByText('Gateway timeout')
      expect(within(details()).queryByRole('link')).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('no arrow on a queue that never ran; a last finish alone gives it one', async () => {
      const never = { ...queue, completed: 0, failed: 0 }
      const { user, unmount } = setup({ queues: [never], health: null })
      await user.click(screen.getByTestId('queue-module-toggle-billing'))
      expect(screen.queryByRole('button', { name: /^Detalhes/ })).not.toBeInTheDocument()
      unmount()

      const view = setup({ queues: [never] })
      await view.user.click(screen.getByTestId('queue-module-toggle-billing'))
      expect(arrow()).toBeInTheDocument()
    })

    it('no "Run now" on a queue that cannot be dispatched', async () => {
      await open({ queues: [{ ...queue, dispatchable: false }] })
      await screen.findByText('Gateway timeout')
      expect(within(details()).queryByRole('button', { name: 'Executar Agora' })).not.toBeInTheDocument()
    })

    it('shows at most 12 runs', async () => {
      const jobs = Array.from({ length: 14 }, (_, i) => run(`j${i}`, 'completed', `2026-12-22T14:${10 + i}:00`))
      await open({ jobs })
      const list = await screen.findByRole('list', { name: 'Últimas execuções' })
      expect(within(list).getAllByRole('listitem')).toHaveLength(12)
      expect(within(list).getAllByRole('button').at(-1)).toHaveAccessibleName('Concluído, 14:23')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations while open', async () => {
      const { container } = await open({
        health: { ...health, failureStreak: { count: 1, since: at('2026-12-22T14:30:00'), atLeast: false } },
      })
      await screen.findByText('Gateway timeout')
      await waitFor(async () => expect(await axe(container)).toHaveNoViolations())
    })
  })
})
