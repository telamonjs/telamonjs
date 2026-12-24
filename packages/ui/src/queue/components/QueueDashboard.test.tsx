import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { QueueApiProvider } from '../api/provider'
import type { QueueApiAdapter } from '../api/types'
import QueueDashboard from './QueueDashboard'

describe('QueueDashboard', () => {
  it('draws rowAction in the open row of a queue', async () => {
    const adapter = {
      getStats: vi.fn().mockResolvedValue({
        totalWaiting: 0,
        totalActive: 0,
        totalCompleted: 1,
        totalFailed: 0,
        totalDelayed: 0,
        queues: [
          {
            name: 'billing_send-invoices',
            displayName: 'Send invoices',
            module: 'billing',
            description: '',
            dispatchable: false,
            waiting: 0,
            active: 0,
            completed: 1,
            failed: 0,
            delayed: 0,
            paused: false,
          },
        ],
      }),
      getHistory: vi.fn().mockResolvedValue({ jobs: [] }),
      getHistoryAll: vi.fn().mockResolvedValue({ jobs: [], total: 0 }),
      getJobs: vi.fn().mockResolvedValue({ jobs: [], total: 0 }),
      getJobsAll: vi.fn().mockResolvedValue({ jobs: [], total: 0 }),
      getRedisMetrics: vi.fn().mockResolvedValue({}),
    } as unknown as QueueApiAdapter
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <QueueApiProvider adapter={adapter}>
          <QueueDashboard rowAction={name => <a href={`/runs/${name}`}>Open runs</a>} />
        </QueueApiProvider>
      </QueryClientProvider>
    )
    await user.click(await screen.findByTestId('queue-module-toggle-billing'))
    await user.click(screen.getByRole('button', { name: 'Detalhes: Send invoices' }))
    expect(screen.getByRole('link', { name: 'Open runs' })).toHaveAttribute('href', '/runs/billing_send-invoices')
  })
})
