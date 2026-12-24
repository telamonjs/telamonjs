import type { QueueHealth, QueueHealthStatus, QueueStats } from '../types'

/**
 * How the queues table draws a queue: the server's `status`, plus "failing" when the latest
 * outcome is a failure however old (`status` only looks at the last hour) and "paused" as the
 * stats say, which change first. `undefined` without a health entry.
 */
export function healthLook(
  queue: Pick<QueueStats, 'paused'>,
  health: QueueHealth | undefined
): QueueHealthStatus | undefined {
  if (!health) return undefined
  if (queue.paused) return 'paused'
  if (health.status === 'late') return 'late'
  const { lastFailedAt, lastCompletedAt } = health
  const endedInFailure = !!lastFailedAt && !!lastCompletedAt && lastFailedAt > lastCompletedAt
  return health.status === 'failing' || endedInFailure || health.failureStreak ? 'failing' : 'ok'
}
