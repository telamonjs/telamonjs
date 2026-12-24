'use client'

/**
 * QueueRunDetails - what a row of `QueuesTable` shows when it opens in place:
 * the failure streak, the last error, the last runs and the actions.
 */

import { useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle, FileText, Play, RefreshCw, XCircle } from 'lucide-react'
import { cn } from '../../utils/cn'
import { Button } from '../../ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../ui/tooltip'
import { useTelamonjsT } from '../../i18n/use-t'
import { useFormat, useTickingNow } from '../../i18n/use-format'
import { useQueueHistory } from '../hooks'
import type { JobInfo, QueueHealth, QueueStats } from '../types'
import { renderValue } from './job-shared'
import { useQueueReadOnly } from './read-only-context'

const RUNS = 12
/** As often as the health query. */
const POLL_MS = 15_000
const ERROR_LINES = 3
const ERROR_CHARS = 240

const endOf = (job: JobInfo) => job.finishedOn ?? job.timestamp

/** The first lines of a long message; the message itself when it is short. */
function cutError(message: string): string {
  const cut = message.split('\n', ERROR_LINES).join('\n').slice(0, ERROR_CHARS)
  // a cut between the halves of an emoji would leave a broken character
  return cut.length < message.length ? `${cut.replace(/[\uD800-\uDBFF]$/, '').trimEnd()}…` : message
}

/** @internal */
export interface QueueRunDetailsProps {
  queue: QueueStats
  streak: QueueHealth['failureStreak']
  /** Opens the dispatch modal. */
  onRunNow: () => void
  /** Opens the detail modal of a run. */
  onViewRun: (job: JobInfo) => void
  rowAction?: (queueName: string) => ReactNode
}

/** Mounted only while the row is open: the history is not read for a closed one. @internal */
export function QueueRunDetails({ queue, streak, onRunNow, onViewRun, rowAction }: QueueRunDetailsProps) {
  const t = useTelamonjsT()
  const format = useFormat()
  const now = useTickingNow()
  const readOnly = useQueueReadOnly()
  const [showAll, setShowAll] = useState(false)
  const { data, isError, isFetching, refetch } = useQueueHistory(queue.name, RUNS, POLL_MS)

  // Sorted here too: an older server orders them by creation
  const runs = data ? [...data.jobs].sort((a, b) => endOf(b) - endOf(a)).slice(0, RUNS) : []
  const newest = runs.at(0)
  const lastFailed = runs.find(job => job.status === 'failed')
  // `failedReason` holds whatever the job threw: always shown as text
  const error = lastFailed?.failedReason ? renderValue(lastFailed.failedReason) : ''
  const shortError = cutError(error)

  const when = (ts: number) => (format.date(ts) === format.date(now) ? format.time(ts) : format.dateTime(ts))

  return (
    <div className='space-y-3 text-xs'>
      {streak && (
        <p className='flex items-center gap-1.5 font-medium text-red-700 dark:text-red-300'>
          <AlertCircle aria-hidden='true' className='h-3.5 w-3.5 shrink-0' />
          {t(streak.atLeast ? 'queue.queuesTable.openRow.failureStreakAtLeast' : 'queue.queuesTable.openRow.failureStreak', {
            count: streak.count,
            since: when(streak.since),
          })}
        </p>
      )}

      {!data &&
        (isError ? (
          <div role='alert' className='flex flex-wrap items-center gap-2 text-red-700 dark:text-red-300'>
            {t('queue.queuesTable.openRow.loadError')}
            <Button
              variant='outline'
              size='sm'
              className='h-10 text-xs text-foreground md:h-8'
              disabled={isFetching}
              onClick={() => refetch()}
              data-testid={`queue-runs-retry-${queue.name}`}
            >
              {t('common.retry')}
            </Button>
          </div>
        ) : (
          <p role='status' className='flex items-center gap-2 text-muted-foreground'>
            <RefreshCw aria-hidden='true' className='h-3.5 w-3.5 animate-spin motion-reduce:animate-none' />
            {t('queue.queuesTable.openRow.loading')}
          </p>
        ))}

      {data && !newest && <p className='text-muted-foreground'>{t('queue.queuesTable.openRow.noRuns')}</p>}

      {lastFailed && error && (
        <div className='space-y-1'>
          <p className='text-muted-foreground'>
            {t(lastFailed === newest ? 'queue.queuesTable.openRow.lastError' : 'queue.queuesTable.openRow.earlierError', {
              time: when(endOf(lastFailed)),
            })}
          </p>
          <p
            className={cn(
              'whitespace-pre-wrap font-mono [overflow-wrap:anywhere]',
              lastFailed === newest ? 'text-red-700 dark:text-red-300' : 'text-foreground'
            )}
          >
            {showAll ? error : shortError}
          </p>
          {shortError !== error && (
            <button
              type='button'
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}
              data-testid={`queue-error-toggle-${queue.name}`}
              className='rounded font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:py-3'
            >
              {t(showAll ? 'queue.queuesTable.openRow.showLess' : 'queue.queuesTable.openRow.showAll')}
            </button>
          )}
        </div>
      )}

      {newest && (
        <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
          <span className='text-muted-foreground'>{t('queue.queuesTable.openRow.lastRuns')}</span>
          <TooltipProvider>
            <ol aria-label={t('queue.queuesTable.openRow.lastRuns')} className='flex flex-wrap items-center'>
              {[...runs].reverse().map(job => {
                const isFailed = job.status === 'failed'
                const Icon = isFailed ? XCircle : CheckCircle
                const label = t('queue.queuesTable.openRow.run', {
                  status: t(isFailed ? 'queue.status.failed' : 'queue.status.completed'),
                  time: when(endOf(job)),
                })
                return (
                  <li key={job.id} className='flex'>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type='button'
                          aria-label={label}
                          onClick={() => onViewRun(job)}
                          data-testid={`queue-run-${job.id}`}
                          className={cn(
                            'rounded p-1 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:p-2',
                            isFailed ? 'text-red-600 dark:text-red-400' : 'text-green-700 dark:text-green-400'
                          )}
                        >
                          <Icon aria-hidden='true' className='h-4 w-4' />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent className='text-xs'>{label}</TooltipContent>
                    </Tooltip>
                  </li>
                )
              })}
            </ol>
          </TooltipProvider>
        </div>
      )}

      <div className='flex flex-wrap items-center gap-2 empty:hidden'>
        {queue.dispatchable && !readOnly && (
          <Button
            variant='outline'
            size='sm'
            className='h-10 text-xs md:h-8'
            onClick={onRunNow}
            data-testid={`queue-run-now-${queue.name}`}
          >
            <Play aria-hidden='true' />
            {t('queue.actions.executeNow')}
          </Button>
        )}
        {newest && (
          <Button
            variant='outline'
            size='sm'
            className='h-10 text-xs md:h-8'
            onClick={() => onViewRun(newest)}
            data-testid={`queue-view-log-${queue.name}`}
          >
            <FileText aria-hidden='true' />
            {t('queue.queuesTable.openRow.viewLog')}
          </Button>
        )}
        {rowAction?.(queue.name)}
      </div>
    </div>
  )
}
