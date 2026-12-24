'use client'

/**
 * QueuesTable - Flat accordion queue listing grouped by module
 */

import React, { useId, useState, useMemo } from 'react'
import {
  Play,
  Pause,
  Trash2,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  Zap,
  Droplets
} from 'lucide-react'
import { cn } from '../../utils/cn'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '../../ui/alert-dialog'
import type { JobInfo, QueueHealth, QueueHealthStatus, QueueStats } from '../types'
import DispatchJobModal from './DispatchJobModal'
import JobsListModal from './JobsListModal'
import FailureGroupsModal from './FailureGroupsModal'
import JobDetailModal from './JobDetailModal'
import { QueueRunDetails } from './QueueRunDetails'
import { OPEN_ROW_CLASS } from '../../data/row-expand'
import { healthLook } from '../lib/health-look'
import { TabToolbar } from '../../components/toolbar/TabToolbar'
import { useQueueLabels } from './labels-context'
import { ModuleIcon, type QueueModuleIcon } from './module-icon'
import { useQueueApi } from '../api/provider'
import { useQueueReadOnly } from './read-only-context'
import { useTelamonjsT } from '../../i18n/use-t'
import { useFormat, useTickingNow } from '../../i18n/use-format'

type JobStatus = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed'

interface QueueJobsFilter {
  status: JobStatus
  queueName: string
  displayName: string
}

interface QueuesTableProps {
  queues: QueueStats[]
  /**
   * Per-queue health (`useQueueHealth`). When present: the filters by situation, status dots/badges,
   * "Last success" and "1h" columns, failures in the last hour, next-run
   * tooltip, and retry hidden for `manualRetry: false`. Absent (older
   * adapters, or while loading) → the plain counts table.
   */
  health?: Map<string, QueueHealth>
  onAction?: (action: QueueAction) => Promise<void>
  onRefresh?: () => void
  className?: string
  /** Custom module icons (emoji, node or icon component) for visual differentiation */
  moduleIcons?: Record<string, QueueModuleIcon>
  /**
   * A button or link of your own in the row that opens in place, after the built-in ones.
   * Also drawn when read-only: the app decides. `null` draws nothing.
   */
  rowAction?: (queueName: string) => React.ReactNode
}

export type QueueAction =
  | { type: 'pause'; queueName: string }
  | { type: 'resume'; queueName: string }
  | { type: 'clean'; queueName: string; status: 'completed' | 'failed' }
  | { type: 'retry-all'; queueName: string }
  | { type: 'drain'; queueName: string }

/** Action awaiting confirmation + how many jobs it affects (for the dialog text). */
type PendingAction = { action: QueueAction; count: number }

/** Backend caps for clean/retry-all per call (telamonjs-queue actions.ts). */
const ACTION_LIMIT = 1000

const statusMeta: Record<
  QueueHealthStatus,
  { labelKey: 'statusOk' | 'statusLate' | 'statusFailing' | 'paused'; dot: string; badge: string; rank: number }
> = {
  late: {
    labelKey: 'statusLate',
    dot: 'bg-red-500',
    badge: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    rank: 3
  },
  failing: {
    labelKey: 'statusFailing',
    dot: 'bg-orange-500',
    badge: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
    rank: 2
  },
  paused: {
    labelKey: 'paused',
    dot: 'bg-yellow-500',
    badge: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    rank: 1
  },
  ok: { labelKey: 'statusOk', dot: 'bg-green-500', badge: '', rank: 0 }
}

type QueueFilter = 'all' | 'attention' | 'ok' | 'paused'

/** The filter of each look. A queue without health has no look: it only counts in "all". */
const filterOf: Record<QueueHealthStatus, QueueFilter> = {
  late: 'attention',
  failing: 'attention',
  ok: 'ok',
  paused: 'paused'
}

/** "4s ago" / "in 12s" — second granularity: crons may run every 5s. */
function relative(
  t: ReturnType<typeof useTelamonjsT>,
  ts: number | null | undefined,
  now: number
): string {
  if (!ts) return '—'
  const diff = Math.round((now - ts) / 1000)
  const abs = Math.abs(diff)
  const value =
    abs < 60
      ? `${abs}s`
      : abs < 3600
        ? `${Math.floor(abs / 60)}min`
        : abs < 86400
          ? `${Math.floor(abs / 3600)}h`
          : `${Math.floor(abs / 86400)}d`
  return diff >= 0 ? t('queue.queuesTable.ago', { value }) : t('queue.queuesTable.in', { value })
}

/** Title, description and confirm label of each bulk action. */
function confirmTexts(
  t: ReturnType<typeof useTelamonjsT>,
  jobLabel: (name: string) => string,
  { action, count }: PendingAction
) {
  const values = { name: jobLabel(action.queueName), count, limit: ACTION_LIMIT }
  switch (action.type) {
    case 'retry-all':
      return {
        title: t('queue.queuesTable.retryAllTitle'),
        description: t('queue.queuesTable.retryAllDescription', values),
        confirm: t('queue.queuesTable.retryAll')
      }
    case 'clean':
      return action.status === 'failed'
        ? {
            title: t('queue.queuesTable.cleanFailedTitle'),
            description: t('queue.queuesTable.cleanFailedDescription', values),
            confirm: t('queue.queuesTable.clean')
          }
        : {
            title: t('queue.queuesTable.cleanTitle'),
            description: t('queue.queuesTable.cleanDescription', values),
            confirm: t('queue.queuesTable.clean')
          }
    default:
      return {
        title: t('queue.queuesTable.drainTitle'),
        description: t('queue.queuesTable.drainDescription', values),
        confirm: t('queue.queuesTable.drain')
      }
  }
}

const defaultModuleIcons: Record<string, QueueModuleIcon> = {
  gateway: '🔌',
  imports: '📥',
  roteamento: '🗺️',
  operacoes: '⚙️',
  sync: '🔄',
  sms: '💬',
  webhooks: '🔗',
  core: '🏠'
}

export default React.memo(function QueuesTable({
  queues,
  health,
  onAction,
  onRefresh,
  className,
  moduleIcons: moduleIconsProp,
  rowAction
}: QueuesTableProps) {
  const t = useTelamonjsT()
  const readOnly = useQueueReadOnly()
  const format = useFormat()
  const now = useTickingNow(5_000).getTime()
  // Grouped failures need the optional adapter method; older adapters keep the plain failed list.
  const api = useQueueApi()
  const hasFailureGroups = 'getFailureGroups' in api
  const icons = moduleIconsProp ?? defaultModuleIcons
  const { jobLabel, moduleLabel, orderModules } = useQueueLabels()
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set())
  const [loadingAction, setLoadingAction] = useState<{
    queue: string
    action: string
  } | null>(null)
  const [selectedQueue, setSelectedQueue] = useState<QueueStats | null>(null)
  const [jobsFilter, setJobsFilter] = useState<QueueJobsFilter | null>(null)
  const [confirmAction, setConfirmAction] = useState<PendingAction | null>(null)
  const [failuresQueue, setFailuresQueue] = useState<string | null>(null)
  const [chosenFilter, setChosenFilter] = useState<QueueFilter>('all')
  // The groups closed under a filter; `expandedModules` waits, untouched, for "all"
  const [closedModules, setClosedModules] = useState<Set<string>>(new Set())
  const [openQueues, setOpenQueues] = useState<Set<string>>(new Set())
  const [viewedRun, setViewedRun] = useState<JobInfo | null>(null)
  const closeRun = () => setViewedRun(null)
  const baseId = useId()

  const groupedQueues = useMemo(() => {
    const grouped = (queues || []).reduce(
      (acc, queue) => {
        const queueModule = queue.module || 'other'
        if (!acc[queueModule]) acc[queueModule] = []
        acc[queueModule].push(queue)
        return acc
      },
      {} as Record<string, QueueStats[]>
    )
    // Same group order as the Configuration tab
    return orderModules(Object.keys(grouped)).map(m => [m, grouped[m]] as const)
  }, [queues, orderModules])

  const lookOf = (queue: QueueStats) => healthLook(queue, health?.get(queue.name))
  const matches = (queue: QueueStats, filter: QueueFilter) => {
    const look = lookOf(queue)
    return filter === 'all' || (!!look && filterOf[look] === filter)
  }
  // The buttons leave with the health, and so does what they filter
  const filter = health ? chosenFilter : 'all'
  const shownGroups = groupedQueues
    .map(([module, moduleQueues]) => [module, moduleQueues.filter(q => matches(q, filter))] as const)
    .filter(([, moduleQueues]) => moduleQueues.length > 0)
  const countOf = (value: QueueFilter) => (queues || []).filter(q => matches(q, value)).length
  const attention = countOf('attention')

  const chooseFilter = (value: string) => {
    setChosenFilter(value as QueueFilter)
    setClosedModules(new Set())
  }

  const toggled = (set: Set<string>, value: string) => {
    const next = new Set(set)
    if (!next.delete(value)) next.add(value)
    return next
  }
  const toggleQueue = (name: string) => setOpenQueues(toggled(openQueues, name))

  const toggleModule = (module: string) => {
    if (filter === 'all') setExpandedModules(toggled(expandedModules, module))
    else setClosedModules(toggled(closedModules, module))
  }

  const handleAction = async (action: QueueAction, count = 0) => {
    if (!onAction) return

    // Bulk actions (everything but pause/resume) go through the confirm dialog
    if (action.type !== 'pause' && action.type !== 'resume') {
      setConfirmAction({ action, count })
      return
    }

    await executeAction(action)
  }

  const executeAction = async (action: QueueAction) => {
    if (!onAction) return

    setLoadingAction({ queue: action.queueName, action: action.type })
    try {
      await onAction(action)
    } finally {
      setLoadingAction(null)
    }
  }

  const handleConfirm = async () => {
    if (!confirmAction) return
    const { action } = confirmAction
    setConfirmAction(null)
    await executeAction(action)
  }

  const getModuleStats = (moduleQueues: QueueStats[]) => {
    return {
      active: moduleQueues.reduce((sum, q) => sum + q.active, 0),
      waiting: moduleQueues.reduce((sum, q) => sum + q.waiting, 0),
      failed: moduleQueues.reduce((sum, q) => sum + q.failed, 0),
      dispatchable: moduleQueues.filter((q) => q.dispatchable).length,
      // Worst status of the module — visible with the accordion closed
      worst: moduleQueues
        .map((q) => lookOf(q) ?? 'ok')
        .reduce<QueueHealthStatus>(
          (w, st) => (statusMeta[st].rank > statusMeta[w].rank ? st : w),
          'ok'
        )
    }
  }

  return (
    <>
      <div className={cn('divide-y', className)}>
        {health && (
          <TabToolbar collapse="auto">
            {/* eslint-disable-next-line telamonjs-accessibility/button-accessibility -- FilterButtons renders its own per-option data-testid */}
            <TabToolbar.FilterButtons
              options={[
                { value: 'all', label: t('queue.queuesTable.filter.all'), count: countOf('all') },
                { value: 'attention', label: t('queue.queuesTable.filter.attention'), count: attention, dot: 'bg-orange-500' },
                { value: 'ok', label: t('queue.queuesTable.filter.ok'), count: countOf('ok'), dot: 'bg-green-500' },
                { value: 'paused', label: t('queue.queuesTable.filter.paused'), count: countOf('paused'), dot: 'bg-yellow-500' }
              ]}
              value={filter}
              onChange={chooseFilter}
              allValue="all"
              showAll
              label={t('dashboard.statusLabel')}
              collapsedNote={attention > 0 ? t('queue.queuesTable.filter.attentionCount', { count: attention }) : undefined}
              // tight: the panel is ~410px wide on a 1280px screen with the sidebar open
              className="col-span-2 justify-self-start [&>button]:px-2"
            />
          </TabToolbar>
        )}
        {filter !== 'all' && shownGroups.length === 0 && (
          <p role="status" className="px-3 py-6 text-center text-sm text-muted-foreground">
            {t('queue.queuesTable.filter.none')}
          </p>
        )}
        {shownGroups.map(([module, moduleQueues]) => {
          const isExpanded = filter === 'all' ? expandedModules.has(module) : !closedModules.has(module)
          const stats = getModuleStats(moduleQueues)
          const moduleIcon = icons[module] || '📦'
          const label = moduleLabel(module)

          return (
            <div key={module}>
              {/* Module Header */}
              <button
                onClick={() => toggleModule(module)}
                aria-expanded={isExpanded}
                data-testid={`queue-module-toggle-${module}`}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                  {health && (
                    <span
                      data-testid={`queue-module-status-${module}`}
                      className={cn('h-2 w-2 rounded-full shrink-0', statusMeta[stats.worst].dot)}
                      title={t(`queue.queuesTable.${statusMeta[stats.worst].labelKey}`)}
                    />
                  )}
                  <span className="text-sm">
                    <ModuleIcon icon={moduleIcon} className="h-3.5 w-3.5" />
                  </span>
                  <span className={cn('font-medium text-sm', !label && 'capitalize')}>
                    {label ?? module}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    · {moduleQueues.length}
                  </span>
                  {stats.dispatchable > 0 && (
                    <span className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 ml-1">
                      <Zap className="h-3 w-3" />
                      {format.number(stats.dispatchable)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs">
                  {stats.active > 0 && (
                    <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                      {format.number(stats.active)}
                    </span>
                  )}
                  {stats.waiting > 0 && (
                    <span className="text-yellow-600 dark:text-yellow-400">
                      {format.number(stats.waiting)} {t('queue.queuesTable.columnWaiting').toLowerCase()}
                    </span>
                  )}
                  {stats.failed > 0 && (
                    <span className="flex items-center gap-1 text-red-600 dark:text-red-400">
                      <AlertCircle className="h-3 w-3" />
                      {format.number(stats.failed)}
                    </span>
                  )}
                </div>
              </button>

              {/* Queue Items */}
              {isExpanded && (
                // inline-size container: an open row is as wide as this box (100cqw), not as the table.
                // y hidden: the touch area of the last arrow is taller than its row
                <div className="border-t bg-muted/10 overflow-x-auto overflow-y-hidden [container-type:inline-size]">
                  {/* Fixed layout + fixed column widths: every group's columns line up.
                      The Queue column takes the rest of the panel (~160px in the 665px
                      Real-time panel at 1920px); the min-width keeps 8rem for it,
                      plus what the arrow takes, and only scrolls in panels narrower than that. */}
                  <table
                    data-testid={`queue-table-${module}`}
                    className={cn(
                      'w-full table-fixed text-sm',
                      // 0.875rem of it is the arrow; below md, with its touch area, 2.25rem
                      health ? 'min-w-[40.375rem] max-md:min-w-[41.75rem]' : 'min-w-[30.875rem] max-md:min-w-[32.25rem]'
                    )}
                  >
                    <thead>
                      <tr className="border-b text-muted-foreground text-xs">
                        <th className="text-left px-3 py-1.5 font-medium">
                          {t('queue.queuesTable.columnQueue')}
                        </th>
                        {health && (
                          <>
                            <th
                              className="text-left px-2 py-1.5 font-medium truncate w-28"
                              title={t('queue.queuesTable.columnLastSuccess')}
                            >
                              {t('queue.queuesTable.columnLastSuccess')}
                            </th>
                            <th className="text-center px-1 py-1.5 font-medium w-10">
                              {t('queue.queuesTable.columnLastHour')}
                            </th>
                          </>
                        )}
                        <th
                          className="text-center px-0 py-1.5 font-medium truncate w-12"
                          title={t('queue.queuesTable.columnWaiting')}
                        >
                          {t('queue.queuesTable.columnWaiting')}
                        </th>
                        <th
                          className="text-center px-0 py-1.5 font-medium truncate w-12"
                          title={t('queue.queuesTable.columnActive')}
                        >
                          {t('queue.queuesTable.columnActive')}
                        </th>
                        <th
                          className="text-center px-0 py-1.5 font-medium truncate w-12"
                          title={t('queue.queuesTable.columnCompleted')}
                        >
                          {t('queue.queuesTable.columnCompleted')}
                        </th>
                        <th
                          className="text-center px-0 py-1.5 font-medium truncate w-12"
                          title={t('queue.queuesTable.columnFailed')}
                        >
                          {t('queue.queuesTable.columnFailed')}
                        </th>
                        <th
                          className="text-center px-0 py-1.5 font-medium truncate w-12"
                          title={t('queue.queuesTable.columnDelayed')}
                        >
                          {t('queue.queuesTable.columnDelayed')}
                        </th>
                        <th className="text-right px-2 py-1.5 font-medium w-28">
                          {t('queue.queuesTable.columnActions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {moduleQueues.map((queue) => {
                        const h = health?.get(queue.name)
                        const look = lookOf(queue)
                        const meta = statusMeta[look ?? 'ok']
                        // Nothing to show for a queue that never ran
                        const canOpen = Boolean(
                          queue.completed || queue.failed || h?.lastCompletedAt || h?.lastFailedAt
                        )
                        const isOpen = canOpen && openQueues.has(queue.name)
                        const detailsLabel = t('list.rowDetailsOf', { label: jobLabel(queue.name, queue.displayName) })
                        const detailsId = `${baseId}${encodeURIComponent(queue.name)}`
                        return (
                        <React.Fragment key={queue.name}>
                        <tr
                          className={cn(
                            'transition-colors',
                            isOpen ? OPEN_ROW_CLASS : 'hover:bg-muted/30',
                            queue.paused && 'opacity-50'
                          )}
                        >
                          <td className="py-1.5 pl-1.5 pr-3 max-md:pl-0">
                            <div className="flex items-center gap-1">
                            {/* Kept without the arrow too, so the names line up */}
                            <span className="flex w-4 shrink-0 justify-center max-md:w-11">
                              {canOpen && (
                                <button
                                  type="button"
                                  aria-expanded={isOpen}
                                  aria-controls={isOpen ? detailsId : undefined}
                                  aria-label={detailsLabel}
                                  onClick={() => toggleQueue(queue.name)}
                                  data-testid={`queue-open-${queue.name}`}
                                  // The look of the arrow of the lists (RowExpandArrow); 44x44 to the touch below md
                                  className="relative -m-1 block rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-expanded:text-primary max-md:after:absolute max-md:after:left-1/2 max-md:after:top-1/2 max-md:after:h-11 max-md:after:w-11 max-md:after:-translate-x-1/2 max-md:after:-translate-y-1/2 max-md:after:content-['']"
                                >
                                  <ChevronDown
                                    aria-hidden="true"
                                    className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', !isOpen && '-rotate-90')}
                                  />
                                </button>
                              )}
                            </span>
                            <button
                              onClick={() => setSelectedQueue(queue)}
                              data-testid={`queue-detail-${queue.name}`}
                              className="block min-w-0 text-left group max-w-full"
                            >
                              {/* Wraps: badges drop below the name instead of squeezing it to nothing */}
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                                <span className="flex items-center gap-1.5 min-w-0 max-w-full">
                                  {h && (
                                    <span
                                      data-testid={`queue-status-${queue.name}`}
                                      className={cn('h-1.5 w-1.5 rounded-full shrink-0', meta.dot)}
                                    />
                                  )}
                                  <span
                                    data-testid={`queue-name-${queue.name}`}
                                    title={jobLabel(queue.name, queue.displayName)}
                                    className="font-medium text-xs truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"
                                  >
                                    {jobLabel(queue.name, queue.displayName)}
                                  </span>
                                </span>
                                {queue.dispatchable && (
                                  <span className="shrink-0" title={t('queue.queuesTable.executableManually')}>
                                    <Zap className="h-3 w-3 text-blue-500" />
                                  </span>
                                )}
                                {queue.paused && (
                                  <span className="shrink-0 whitespace-nowrap px-1 py-0.5 rounded text-[10px] bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300">
                                    {t('queue.queuesTable.paused')}
                                  </span>
                                )}
                                {(look === 'late' || look === 'failing') && (
                                  <span
                                    data-testid={`queue-health-badge-${queue.name}`}
                                    className={cn('shrink-0 whitespace-nowrap px-1 py-0.5 rounded text-[10px]', meta.badge)}
                                  >
                                    {t(`queue.queuesTable.${meta.labelKey}`)}
                                  </span>
                                )}
                              </div>
                            </button>
                            </div>
                          </td>
                          {health && (
                            <>
                              <td
                                className={cn(
                                  'px-2 py-1.5 text-xs truncate',
                                  look === 'late'
                                    ? 'text-red-600 dark:text-red-400 font-medium'
                                    : 'text-muted-foreground'
                                )}
                                title={
                                  h?.nextRunAt
                                    ? h.schedule
                                      ? t('queue.queuesTable.nextRunSchedule', {
                                          date: format.dateTime(h.nextRunAt),
                                          schedule: h.schedule
                                        })
                                      : t('queue.queuesTable.nextRun', { date: format.dateTime(h.nextRunAt) })
                                    : t('queue.queuesTable.noSchedule')
                                }
                              >
                                {relative(t, h?.lastCompletedAt, now)}
                              </td>
                              <td
                                className="text-center px-1 py-1.5 text-xs text-green-700 dark:text-green-400"
                                title={t('queue.queuesTable.completedLastHour')}
                              >
                                {h ? format.number(h.completedLastHour) : '—'}
                              </td>
                            </>
                          )}
                          <td className="text-center px-0.5 py-1.5">
                            <button
                              onClick={() =>
                                queue.waiting > 0 &&
                                setJobsFilter({
                                  status: 'waiting',
                                  queueName: queue.name,
                                  displayName: jobLabel(queue.name, queue.displayName)
                                })
                              }
                              disabled={queue.waiting === 0}
                              aria-label={t('queue.queuesTable.viewWaiting', { name: queue.name })}
                              className={cn(
                                'px-1.5 py-0.5 rounded text-xs transition-colors',
                                queue.waiting > 0 &&
                                  'text-yellow-600 dark:text-yellow-400 font-medium hover:bg-yellow-100 dark:hover:bg-yellow-900/30 cursor-pointer',
                                queue.waiting === 0 && 'cursor-default'
                              )}
                            >
                              {format.number(queue.waiting)}
                            </button>
                          </td>
                          <td className="text-center px-0.5 py-1.5">
                            <button
                              onClick={() =>
                                queue.active > 0 &&
                                setJobsFilter({
                                  status: 'active',
                                  queueName: queue.name,
                                  displayName: jobLabel(queue.name, queue.displayName)
                                })
                              }
                              disabled={queue.active === 0}
                              aria-label={t('queue.queuesTable.viewActive', { name: queue.name })}
                              className={cn(
                                'px-1.5 py-0.5 rounded text-xs transition-colors',
                                queue.active > 0 &&
                                  'text-blue-600 dark:text-blue-400 font-medium hover:bg-blue-100 dark:hover:bg-blue-900/30 cursor-pointer',
                                queue.active === 0 && 'cursor-default'
                              )}
                            >
                              {format.number(queue.active)}
                            </button>
                          </td>
                          <td className="text-center px-0.5 py-1.5">
                            <button
                              onClick={() =>
                                queue.completed > 0 &&
                                setJobsFilter({
                                  status: 'completed',
                                  queueName: queue.name,
                                  displayName: jobLabel(queue.name, queue.displayName)
                                })
                              }
                              disabled={queue.completed === 0}
                              aria-label={t('queue.queuesTable.viewCompleted', { name: queue.name })}
                              className={cn(
                                'px-1.5 py-0.5 rounded text-xs transition-colors',
                                queue.completed > 0 &&
                                  'text-green-700 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/30 cursor-pointer',
                                queue.completed === 0 && 'cursor-default'
                              )}
                            >
                              {format.number(queue.completed)}
                            </button>
                          </td>
                          <td className="text-center px-0.5 py-1.5">
                            <button
                              onClick={() => {
                                if (queue.failed === 0) return
                                if (hasFailureGroups) {
                                  setFailuresQueue(queue.name)
                                  return
                                }
                                setJobsFilter({
                                  status: 'failed',
                                  queueName: queue.name,
                                  displayName: jobLabel(queue.name, queue.displayName)
                                })
                              }}
                              disabled={queue.failed === 0}
                              aria-label={
                                hasFailureGroups
                                  ? t('queue.queuesTable.viewFailureGroups', { name: queue.name })
                                  : t('queue.queuesTable.viewFailed', { name: queue.name })
                              }
                              title={
                                h
                                  ? h.failedLastHour
                                    ? t('queue.queuesTable.failedLastHour', { count: h.failedLastHour })
                                    : t('queue.queuesTable.failedRetained')
                                  : undefined
                              }
                              className={cn(
                                'px-1.5 py-0.5 rounded text-xs transition-colors',
                                queue.failed > 0 &&
                                  'text-red-600 dark:text-red-400 font-medium hover:bg-red-100 dark:hover:bg-red-900/30 cursor-pointer',
                                queue.failed === 0 && 'cursor-default'
                              )}
                            >
                              {format.number(queue.failed)}
                              {!!h?.failedLastHour && (
                                <sup className="ml-0.5 text-[9px]">+{format.number(h.failedLastHour)}</sup>
                              )}
                            </button>
                          </td>
                          <td className="text-center px-0.5 py-1.5">
                            <button
                              onClick={() =>
                                queue.delayed > 0 &&
                                setJobsFilter({
                                  status: 'delayed',
                                  queueName: queue.name,
                                  displayName: jobLabel(queue.name, queue.displayName)
                                })
                              }
                              disabled={queue.delayed === 0}
                              aria-label={t('queue.queuesTable.viewDelayed', { name: queue.name })}
                              className={cn(
                                'px-1.5 py-0.5 rounded text-xs transition-colors',
                                queue.delayed > 0 &&
                                  'text-purple-600 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-900/30 cursor-pointer',
                                queue.delayed === 0 &&
                                  'text-muted-foreground cursor-default'
                              )}
                            >
                              {format.number(queue.delayed)}
                            </button>
                          </td>
                          <td className="text-right px-2 py-1.5">
                            {!readOnly && (
                            // Up to 6 buttons: wrap to a second line rather than overflow the column
                            <div data-testid={`queue-actions-${queue.name}`} className="flex flex-wrap items-center justify-end gap-0.5">
                              {queue.dispatchable && (
                                <button
                                  onClick={() => setSelectedQueue(queue)}
                                  className="p-1 rounded-md hover:bg-muted transition-colors"
                                  title={t('queue.queuesTable.dispatchManually')}
                                  aria-label={t('queue.queuesTable.dispatchManuallyIn', { name: queue.name })}
                                >
                                  <Play className="h-3.5 w-3.5 text-blue-600" />
                                </button>
                              )}

                              <button
                                onClick={() =>
                                  handleAction({
                                    type: queue.paused ? 'resume' : 'pause',
                                    queueName: queue.name
                                  })
                                }
                                disabled={loadingAction?.queue === queue.name}
                                className={cn(
                                  'p-1 rounded-md hover:bg-muted transition-colors',
                                  loadingAction?.queue === queue.name &&
                                    loadingAction.action ===
                                      (queue.paused ? 'resume' : 'pause') &&
                                    'opacity-50'
                                )}
                                title={
                                  queue.paused ? t('queue.queuesTable.resumeQueue') : t('queue.queuesTable.pauseQueue')
                                }
                                aria-label={
                                  queue.paused
                                    ? t('queue.queuesTable.resumeQueueName', { name: queue.name })
                                    : t('queue.queuesTable.pauseQueueName', { name: queue.name })
                                }
                              >
                                {queue.paused ? (
                                  <Play className="h-3.5 w-3.5 text-green-700" />
                                ) : (
                                  <Pause className="h-3.5 w-3.5 text-yellow-600" />
                                )}
                              </button>

                              {queue.failed > 0 && h?.manualRetry !== false && (
                                <button
                                  onClick={() =>
                                    handleAction(
                                      { type: 'retry-all', queueName: queue.name },
                                      queue.failed
                                    )
                                  }
                                  disabled={loadingAction?.queue === queue.name}
                                  className="p-1 rounded-md hover:bg-muted transition-colors"
                                  title={t('queue.queuesTable.retryFailed')}
                                  aria-label={t('queue.queuesTable.retryFailedName', { name: queue.name })}
                                >
                                  <RefreshCw
                                    className={cn(
                                      'h-3.5 w-3.5 text-orange-600',
                                      loadingAction?.queue === queue.name &&
                                        loadingAction.action === 'retry-all' &&
                                        'animate-spin'
                                    )}
                                  />
                                </button>
                              )}

                              {queue.completed > 100 && (
                                <button
                                  onClick={() =>
                                    handleAction(
                                      {
                                        type: 'clean',
                                        queueName: queue.name,
                                        status: 'completed'
                                      },
                                      queue.completed
                                    )
                                  }
                                  disabled={loadingAction?.queue === queue.name}
                                  className="p-1 rounded-md hover:bg-muted transition-colors"
                                  title={t('queue.queuesTable.cleanCompleted')}
                                  aria-label={t('queue.queuesTable.cleanCompletedName', { name: queue.name })}
                                >
                                  <Trash2
                                    className={cn(
                                      'h-3.5 w-3.5 text-muted-foreground',
                                      loadingAction?.queue === queue.name &&
                                        loadingAction.action === 'clean' &&
                                        'opacity-50'
                                    )}
                                  />
                                </button>
                              )}

                              {queue.failed > 0 && (
                                <button
                                  onClick={() =>
                                    handleAction(
                                      {
                                        type: 'clean',
                                        queueName: queue.name,
                                        status: 'failed'
                                      },
                                      queue.failed
                                    )
                                  }
                                  disabled={loadingAction?.queue === queue.name}
                                  className="p-1 rounded-md hover:bg-muted transition-colors"
                                  title={t('queue.queuesTable.cleanFailed')}
                                  aria-label={t('queue.queuesTable.cleanFailedName', { name: queue.name })}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                </button>
                              )}

                              {queue.waiting > 0 && (
                                <button
                                  onClick={() =>
                                    handleAction(
                                      { type: 'drain', queueName: queue.name },
                                      queue.waiting
                                    )
                                  }
                                  disabled={loadingAction?.queue === queue.name}
                                  className="p-1 rounded-md hover:bg-muted transition-colors"
                                  title={t('queue.queuesTable.drainQueue')}
                                  aria-label={t('queue.queuesTable.drainQueueName', { name: queue.name })}
                                >
                                  <Droplets
                                    className={cn(
                                      'h-3.5 w-3.5 text-red-500',
                                      loadingAction?.queue === queue.name &&
                                        loadingAction.action === 'drain' &&
                                        'opacity-50'
                                    )}
                                  />
                                </button>
                              )}
                            </div>
                            )}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr id={detailsId}>
                            <td colSpan={health ? 9 : 7} className="p-0">
                              {/* sticky: a wide table scrolls behind it, as in the lists (OpenRow) */}
                              <div
                                role="group"
                                aria-label={detailsLabel}
                                className="sticky left-0 z-0 w-[100cqw] border-l-[3px] border-primary bg-muted/30 py-3 pl-6 pr-3 max-md:pl-3"
                              >
                                <QueueRunDetails
                                  queue={queue}
                                  streak={h?.failureStreak}
                                  onRunNow={() => setSelectedQueue(queue)}
                                  onViewRun={setViewedRun}
                                  rowAction={rowAction}
                                />
                              </div>
                            </td>
                          </tr>
                        )}
                        </React.Fragment>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Dispatch Modal */}
      <DispatchJobModal
        job={selectedQueue}
        onClose={() => setSelectedQueue(null)}
        onSuccess={onRefresh}
      />

      {/* Jobs List Modal */}
      <JobsListModal
        status={jobsFilter?.status ?? null}
        queueName={jobsFilter?.queueName}
        queueDisplayName={jobsFilter?.displayName}
        manualRetry={jobsFilter ? health?.get(jobsFilter.queueName)?.manualRetry : undefined}
        onClose={() => setJobsFilter(null)}
      />

      {/* Failures grouped by cause (adapter with getFailureGroups) */}
      <FailureGroupsModal
        queueName={failuresQueue}
        onClose={() => setFailuresQueue(null)}
      />

      {/* One run of an open row */}
      <JobDetailModal job={viewedRun} onClose={closeRun} />

      {/* Confirm Dialog for destructive actions */}
      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(open: boolean) => !open && setConfirmAction(null)}
      >
        <AlertDialogContent>
          {confirmAction && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{confirmTexts(t, jobLabel, confirmAction).title}</AlertDialogTitle>
                <AlertDialogDescription>
                  {confirmTexts(t, jobLabel, confirmAction).description}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleConfirm}
                  className={
                    confirmAction.action.type === 'retry-all'
                      ? undefined
                      : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                  }
                >
                  {confirmTexts(t, jobLabel, confirmAction).confirm}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
})
