import { afterAll, beforeAll, beforeEach, describe, it, expect, vi } from 'vitest'
import { Queue as BullQueue, Worker as BullWorker } from 'bullmq'
import {
  deriveHealthStatus,
  handleGetFailureGroups,
  handleGetHealth,
  normalizeFailureReason,
  renderHealthMetrics,
} from './health.js'
import { handleRetryJob, handleBulkOperation } from './jobs.js'
import { handlePerformAction } from './actions.js'
import { makeBullJob, makeContracts, makeDeps, makeQueue, makeQueueSource } from './test-support.js'
import { isRedisAvailable, TEST_REDIS } from '../test/redis-availability.js'

const NOW = 1_800_000_000_000
const base = { paused: false, nextRunAt: null, lastCompletedAt: null, lastFailedAt: null, failedLastHour: 0 }

describe('deriveHealthStatus', () => {
  it('ok by default', () => {
    expect(deriveHealthStatus(base, NOW)).toBe('ok')
  })

  it('late when the next scheduled iteration is overdue beyond the grace', () => {
    expect(deriveHealthStatus({ ...base, nextRunAt: NOW - 61_000 }, NOW)).toBe('late')
    expect(deriveHealthStatus({ ...base, nextRunAt: NOW - 30_000 }, NOW)).toBe('ok')
  })

  it('failing only when the latest outcome is a failure', () => {
    expect(
      deriveHealthStatus({ ...base, failedLastHour: 3, lastFailedAt: NOW - 1000, lastCompletedAt: NOW - 5000 }, NOW)
    ).toBe('failing')
    expect(
      deriveHealthStatus({ ...base, failedLastHour: 3, lastFailedAt: NOW - 5000, lastCompletedAt: NOW - 1000 }, NOW)
    ).toBe('ok')
  })

  it('paused wins over everything', () => {
    expect(deriveHealthStatus({ ...base, paused: true, nextRunAt: NOW - 999_999 }, NOW)).toBe('paused')
  })
})

describe('normalizeFailureReason', () => {
  it('groups by first non-empty line with ids/numbers/quoted values collapsed', () => {
    const a = normalizeFailureReason('\nInvalid `prisma.$queryRaw()` invocation:\n\nServer has closed the connection.')
    const b = normalizeFailureReason('Invalid `prisma.$queryRaw()` invocation:\nTimed out')
    expect(a).toBe(b)
    expect(normalizeFailureReason('Produto 123 not found')).toBe(normalizeFailureReason('Produto 98765 not found'))
    expect(normalizeFailureReason(undefined)).toBe('(sem mensagem)')
  })

  it('keeps backticked code so different calls stay in different groups', () => {
    const raw = normalizeFailureReason('Invalid `prisma.$queryRaw()` invocation:')
    expect(raw).toBe('Invalid `prisma.$queryRaw()` invocation:')
    expect(normalizeFailureReason('Invalid `prisma.posicao.create()` invocation:')).not.toBe(raw)
    expect(normalizeFailureReason('Produto "ABC1234" not found')).toBe('Produto "…" not found')
  })
})

describe('handleGetFailureGroups', () => {
  it('groups failed jobs by reason, newest group first, with job ids for bulk actions', async () => {
    const jobs = [
      makeBullJob({ id: 'a', failedReason: 'timeout after 60000ms', finishedOn: 100 }),
      makeBullJob({ id: 'b', failedReason: 'timeout after 61000ms', finishedOn: 300 }),
      makeBullJob({ id: 'c', failedReason: 'connection closed', finishedOn: 200 }),
    ]
    const queue = makeQueue({
      getJobs: vi.fn().mockResolvedValue(jobs),
      getFailedCount: vi.fn().mockResolvedValue(3),
    })
    const deps = makeDeps({ queues: makeQueueSource({ q1: queue }) })

    const result = await handleGetFailureGroups(deps, { queueName: 'q1' })

    expect(result).toMatchObject({ total: 3, scanned: 3, manualRetry: true })
    expect(result.groups.map(g => [g.reason, g.count, g.jobIds])).toEqual([
      ['timeout after #ms', 2, ['a', 'b']],
      ['connection closed', 1, ['c']],
    ])
    expect(result.groups[0]).toMatchObject({ firstAt: 100, lastAt: 300, sample: 'timeout after 61000ms' })
  })
})

describe('handleGetHealth', () => {
  it('combines schedulers, finish stats and contract metadata per queue', async () => {
    const client = {
      defineCommand: vi.fn(),
      runCommand: vi.fn().mockResolvedValue([String(NOW - 5000), 120, '0', 0]),
    }
    const queue = makeQueue({
      getJobSchedulers: vi.fn().mockResolvedValue([{ key: 'k', name: 'q1', pattern: '*/5 * * * * *', next: NOW + 5000 }]),
      client: Promise.resolve(client),
      toKey: (t: string) => `bull:q1:${t}`,
    })
    const deps = makeDeps({
      queues: makeQueueSource({ q1: queue }),
      contracts: makeContracts([
        { name: 'q1', module: 'gateway', label: 'Select', description: 'Selects the next batch', dispatchable: true, manualRetry: false },
      ]),
    })

    const { queues } = await handleGetHealth(deps)

    expect(queues).toEqual([
      expect.objectContaining({
        name: 'q1',
        displayName: 'Select',
        module: 'gateway',
        manualRetry: false,
        schedule: '*/5 * * * * *',
        nextRunAt: NOW + 5000,
        lastCompletedAt: NOW - 5000,
        completedLastHour: 120,
        lastFailedAt: null,
        failedLastHour: 0,
        status: 'ok',
      }),
    ])
    expect(client.runCommand).toHaveBeenCalledWith('telamonjsFinishStats', [
      'bull:q1:completed',
      'bull:q1:failed',
      expect.any(Number),
      'bull:q1:',
    ])
  })
})

// The streak is computed inside Redis, so it is tested there. Scores are BullMQ's `finishedOn`.
describe.skipIf(!(await isRedisAvailable()))('failureStreak (real Redis)', () => {
  const connection = { ...TEST_REDIS, maxRetriesPerRequest: null }
  let queue: BullQueue

  beforeAll(async () => {
    queue = new BullQueue(`health-streak-${process.pid}-${Date.now()}`, { connection })
    await queue.waitUntilReady()
  })
  beforeEach(() => queue.obliterate({ force: true }))
  afterAll(async () => {
    await queue.obliterate({ force: true })
    await queue.close()
  })

  const health = async () => {
    const { queues } = await handleGetHealth(makeDeps({ queues: makeQueueSource({ [queue.name]: queue }) }))
    return queues[0]
  }
  /** Marks runs as finished at the given times, with the ids BullMQ would give them. */
  const finish = async (state: 'completed' | 'failed', ...times: number[]) => {
    const client = (await queue.client) as unknown as {
      zadd(key: string, score: number, member: string): Promise<unknown>
    }
    for (const [i, at] of times.entries()) await client.zadd(queue.toKey(state), at, `${state}-${at}-${i}`)
  }

  it('counts the failures after the last success, since the first of them, however old', async () => {
    const day = 24 * 60 * 60 * 1000
    const at = Date.now() - 2 * day
    await finish('failed', at - 5000, at + 1000, at + 2000, at + 3000)
    await finish('completed', at - 9000, at)
    expect(await health()).toMatchObject({
      failureStreak: { count: 3, since: at + 1000, atLeast: false },
      // the last hour alone still decides the status
      status: 'ok',
      failedLastHour: 0,
    })
  })

  it('is "at least" when no retained failure is older than the last success and the retention is unknown', async () => {
    await finish('completed', 1000)
    await finish('failed', 2000, 3000)
    expect((await health()).failureStreak).toEqual({ count: 2, since: 2000, atLeast: true })
  })

  it.each([
    ['a limit not reached', 3, false],
    ['a limit reached', 2, true],
    ['every failure kept', false, false],
    ['a count not reached', { count: 3 }, false],
    ['an age the last success is past', { age: 60 }, true],
    ['no limit on the job', undefined, true],
  ])('with no older failure retained, %s decides "at least"', async (_, removeOnFail, atLeast) => {
    const client = (await queue.client) as unknown as {
      hset(key: string, field: string, value: string): Promise<unknown>
    }
    await finish('completed', 1000)
    await finish('failed', 2000, 3000)
    await client.hset(queue.toKey('failed-3000-1'), 'opts', JSON.stringify({ removeOnFail }))
    expect((await health()).failureStreak).toEqual({ count: 2, since: 2000, atLeast })
  })

  it('is null when the latest outcome is a success', async () => {
    await finish('failed', 1000, 2000)
    await finish('completed', 3000)
    expect((await health()).failureStreak).toBeNull()
  })

  it('is null when no completed job is retained, and on a queue that never ran', async () => {
    expect((await health()).failureStreak).toBeNull()
    await finish('failed', 1000, 2000)
    expect((await health()).failureStreak).toBeNull()
  })

  it('counts two failures of the same millisecond, and does not count one tied with the last success', async () => {
    await finish('completed', 1000)
    await finish('failed', 1000, 2000, 2000)
    expect((await health()).failureStreak).toEqual({ count: 2, since: 2000, atLeast: false })

    await finish('completed', 2000)
    expect((await health()).failureStreak).toBeNull()
  })

  it('counts a job once, not once per attempt', async () => {
    const worker = new BullWorker(
      queue.name,
      async job => {
        if (job.name === 'bad') throw new Error('boom')
      },
      { connection }
    )
    const ended = (n: number) =>
      new Promise<void>(resolve => {
        let left = n
        const done = () => {
          if (--left === 0) resolve()
        }
        worker.on('completed', done)
        worker.on('failed', done)
      })
    try {
      const good = ended(1)
      await queue.add('good', {})
      await good
      await new Promise(r => setTimeout(r, 5))
      const attempts = ended(3)
      await queue.add('bad', {}, { attempts: 3, removeOnFail: 5 })
      await attempts
      const { failureStreak, lastFailedAt } = await health()
      expect(failureStreak).toEqual({ count: 1, since: lastFailedAt, atLeast: false })
    } finally {
      await worker.close()
    }
  })
})

describe('renderHealthMetrics', () => {
  it('renders prometheus gauges per queue, skipping null values', () => {
    const text = renderHealthMetrics({
      generatedAt: NOW,
      queues: [
        {
          name: 'q1', displayName: 'Q1', module: 'm', dispatchable: false, manualRetry: true, paused: false,
          schedule: null, nextRunAt: null, lastCompletedAt: null, lastFailedAt: null,
          completedLastHour: 7, failedLastHour: 0, failureStreak: null, waiting: 0, active: 1, status: 'late',
        },
      ],
    })
    expect(text).toContain('queue_health_late{queue="q1",module="m"} 1')
    expect(text).toContain('queue_completed_last_hour{queue="q1",module="m"} 7')
    expect(text).not.toContain('queue_last_completed_timestamp_seconds{')
  })
})

describe('manualRetry: false', () => {
  const deps = () =>
    makeDeps({
      queues: makeQueueSource({ q1: makeQueue() }),
      contracts: makeContracts([{ name: 'q1', module: 'm', description: '', dispatchable: false, manualRetry: false }]),
    })

  it('refuses single, bulk and retry-all with 409; remove still works', async () => {
    await expect(handleRetryJob(deps(), { queueName: 'q1', jobId: 'j' })).rejects.toMatchObject({ status: 409 })
    await expect(
      handleBulkOperation(deps(), { queueName: 'q1', jobIds: ['j'], operation: 'retry' })
    ).rejects.toMatchObject({ status: 409 })
    await expect(handlePerformAction(deps(), { queueName: 'q1', action: 'retry-all' })).rejects.toMatchObject({
      status: 409,
    })
    await expect(
      handleBulkOperation(deps(), { queueName: 'q1', jobIds: ['j'], operation: 'remove' })
    ).resolves.toBeDefined()
  })
})
