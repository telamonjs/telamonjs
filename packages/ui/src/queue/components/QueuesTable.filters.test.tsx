import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import { QueueApiProvider } from '../api/provider'
import type { QueueApiAdapter } from '../api/types'
import type { QueueHealth, QueueStats } from '../types'
import QueuesTable from './QueuesTable'

expect.extend(axeMatchers)

declare module 'vitest' {
  interface Assertion<T = unknown> extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}

const queue = (name: string, extra: Partial<QueueStats> = {}): QueueStats => ({
  name,
  displayName: name,
  module: name.split('_')[0],
  description: '',
  dispatchable: false,
  waiting: 0,
  active: 0,
  completed: 1,
  failed: 0,
  delayed: 0,
  paused: false,
  ...extra,
})
const healthOf = (q: QueueStats, extra: Partial<QueueHealth> = {}): QueueHealth => ({
  name: q.name,
  displayName: q.displayName,
  module: q.module,
  dispatchable: false,
  manualRetry: true,
  paused: q.paused,
  schedule: null,
  nextRunAt: null,
  lastCompletedAt: 1000,
  lastFailedAt: null,
  completedLastHour: 0,
  failedLastHour: 0,
  waiting: 0,
  active: 0,
  status: q.paused ? 'paused' : 'ok',
  ...extra,
})

const night = queue('billing_night') // failed at night: `status` is ok in the morning
const fine = queue('billing_fine')
const late = queue('sync_late')
const stopped = queue('mail_stopped', { paused: true })
const unknown = queue('mail_unknown') // no health entry
const queues = [night, fine, late, stopped, unknown]
const health = new Map(
  [
    healthOf(night, { lastFailedAt: 2000 }),
    healthOf(fine),
    healthOf(late, { status: 'late' }),
    healthOf(stopped),
  ].map(h => [h.name, h])
)

function setup(props: Partial<React.ComponentProps<typeof QueuesTable>> = {}) {
  const adapter = {} as QueueApiAdapter
  const client = new QueryClient()
  const ui = (extra: Partial<React.ComponentProps<typeof QueuesTable>>) => (
    <QueryClientProvider client={client}>
      <QueueApiProvider adapter={adapter}>
        <QueuesTable queues={queues} health={health} {...props} {...extra} />
      </QueueApiProvider>
    </QueryClientProvider>
  )
  const view = render(ui({}))
  return {
    ...view,
    update: (extra: Partial<React.ComponentProps<typeof QueuesTable>>) => view.rerender(ui(extra)),
    user: userEvent.setup(),
  }
}

const filter = (value: string) => screen.getByTestId(`filter-button-${value}`)
const groups = () =>
  screen.queryAllByTestId(/^queue-module-toggle-/).map(b => b.dataset.testid?.replace('queue-module-toggle-', ''))
const rows = () => screen.queryAllByTestId(/^queue-detail-/).map(b => b.dataset.testid?.replace('queue-detail-', ''))

describe('QueuesTable filters', () => {
  describe('Rendering', () => {
    it('counts each queue once, and one without health only in "All"', () => {
      setup()
      const buttons = screen.getAllByTestId(/^filter-button-/)
      expect(buttons.map(b => b.textContent)).toEqual(['Atenção2', 'Em dia1', 'Pausadas1', 'Todas5'])
      expect(filter('all')).toHaveAttribute('aria-pressed', 'true')
    })

    it('tells how many need attention when the row collapses into a dropdown', () => {
      // jsdom has no layout: a row wider than its box
      const scroll = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(500)
      const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
      try {
        const { update } = setup()
        const trigger = screen.getByRole('button', { name: 'Status: Todas, 2 precisam de atenção' })
        expect(trigger).toHaveTextContent('2 precisam de atenção')
        update({ queues: [fine] })
        expect(screen.getByRole('button', { name: 'Status: Todas' })).not.toHaveTextContent('atenção')
      } finally {
        scroll.mockRestore()
        client.mockRestore()
      }
    })

    it('has no filters without health', () => {
      setup({ health: undefined })
      expect(screen.queryByTestId(/^filter-button-/)).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('shows the groups with matches open, and "All" restores what the person had open', async () => {
      const { user } = setup()
      await user.click(screen.getByTestId('queue-module-toggle-mail'))
      expect(rows()).toEqual(['mail_stopped', 'mail_unknown'])

      await user.click(filter('attention'))
      expect(filter('attention')).toHaveAttribute('aria-pressed', 'true')
      expect(groups()).toEqual(['billing', 'sync'])
      expect(rows()).toEqual(['billing_night', 'sync_late'])

      await user.click(screen.getByTestId('queue-module-toggle-sync'))
      expect(rows()).toEqual(['billing_night'])

      await user.click(filter('paused'))
      expect(rows()).toEqual(['mail_stopped'])
      await user.click(filter('attention'))
      expect(rows()).toEqual(['billing_night', 'sync_late'])

      await user.click(filter('all'))
      expect(groups()).toEqual(['billing', 'mail', 'sync'])
      expect(rows()).toEqual(['mail_stopped', 'mail_unknown'])
    })

    it('says whether a group is open', async () => {
      const { user } = setup()
      const group = screen.getByTestId('queue-module-toggle-mail')
      expect(group).toHaveAttribute('aria-expanded', 'false')
      await user.click(group)
      expect(group).toHaveAttribute('aria-expanded', 'true')
    })

    it('works from the keyboard', async () => {
      const { user } = setup()
      filter('ok').focus()
      await user.keyboard('{Enter}')
      expect(rows()).toEqual(['billing_fine'])
    })
  })

  describe('State Management', () => {
    it('a queue with only an old failure looks failing, in its row and in its group', async () => {
      const { user } = setup()
      expect(screen.getByTestId('queue-module-status-billing')).toHaveAttribute('title', 'Falhando')
      await user.click(filter('attention'))
      expect(screen.getByTestId('queue-status-billing_night')).toHaveClass('bg-orange-500')
      expect(screen.getByTestId('queue-health-badge-billing_night')).toHaveTextContent('Falhando')
      expect(screen.getByTestId('queue-health-badge-sync_late')).toHaveTextContent('Atrasado')
    })
  })

  describe('Edge Cases', () => {
    it('has a text when no queue matches', async () => {
      const { user } = setup({ queues: [fine] })
      await user.click(filter('attention'))
      expect(screen.getByText('Nenhuma fila neste filtro.')).toBeInTheDocument()
      await user.click(filter('all'))
      expect(screen.queryByText('Nenhuma fila neste filtro.')).not.toBeInTheDocument()
    })

    it('shows every queue again when the health goes away', async () => {
      const { user, update } = setup()
      await user.click(filter('paused'))
      expect(groups()).toEqual(['mail'])
      update({ health: undefined })
      expect(groups()).toEqual(['billing', 'mail', 'sync'])
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations with a filter on', async () => {
      const { container, user } = setup()
      await user.click(filter('attention'))
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
