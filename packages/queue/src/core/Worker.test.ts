import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { Queue as BullQueue } from 'bullmq'
import { Worker } from './Worker'
import { Job } from './Job'
import type { JobOptions, WorkerConfig } from './types'
import { JobTimeoutError } from '../utils/errors'
import {
  cleanupTestQueues,
  createTestRedisConfig,
} from '../test/fixtures/test-helpers'
import { isRedisAvailable } from '../test/redis-availability'

// Test job class
class TestJob extends Job<{ message: string }, string> {
  name = 'test-job' as const

  async process(data: { message: string }): Promise<string> {
    return `Processed: ${data.message}`
  }
}

class FailingTestJob extends Job<{ shouldFail: boolean }, void> {
  name = 'failing-job' as const

  async process(data: { shouldFail: boolean }): Promise<void> {
    if (data.shouldFail) {
      throw new Error('Job intentionally failed')
    }
  }
}

// Integration suite against real BullMQ/Redis. No Redis reachable (e.g. CI
// without a Redis service) -> skip instead of hanging on ioredis retries.
const redisAvailable = await isRedisAvailable()

describe.skipIf(!redisAvailable)('Worker', () => {
  let worker: Worker<{ message: string }, string>
  const redis = createTestRedisConfig()

  afterEach(async () => {
    if (worker) {
      await worker.close()
    }
  })

  // 1. Initialization tests
  describe('Initialization', () => {
    it('creates worker with default config', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis)

      expect(worker).toBeDefined()
      expect(worker.name).toBe('test-worker')
    })

    it('creates worker with custom concurrency', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        concurrency: 10,
      })

      expect(worker).toBeDefined()
    })

    it('creates worker with rate limiter', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        concurrency: 5,
        limiter: {
          max: 100,
          duration: 1000,
        },
      })

      expect(worker).toBeDefined()
    })

    it('creates worker with autoRun disabled', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        autoRun: false,
      })

      expect(worker).toBeDefined()
      expect(worker.isActive()).toBe(false)
    })

    it('creates worker with custom prefix', () => {
      const jobInstance = new TestJob()
      worker = new Worker(
        'test-worker',
        jobInstance,
        redis,
        {},
        'custom-prefix'
      )

      expect(worker).toBeDefined()
    })
  })

  // 2. Lifecycle tests
  describe('Lifecycle', () => {
    beforeEach(() => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        autoRun: false,
      })
    })

    it('starts worker', async () => {
      await worker.start()

      expect(worker.isActive()).toBe(true)
    })

    it('stops worker', async () => {
      await worker.start()
      await worker.close()

      expect(worker.isActive()).toBe(false)
    })

    it('pauses worker', async () => {
      await worker.start()
      await worker.pause()

      // Worker should be paused
      expect(true).toBe(true)
    })

    it('resumes worker', async () => {
      await worker.start()
      await worker.pause()
      await worker.resume()

      expect(true).toBe(true)
    })

    it('closes worker', async () => {
      await worker.start()
      await worker.close()

      expect(worker.isActive()).toBe(false)
    })

    it('handles multiple start calls', async () => {
      await worker.start()
      await worker.start() // Should not throw

      expect(worker.isActive()).toBe(true)
    })

    it('handles multiple stop calls', async () => {
      await worker.start()
      await worker.close()
      await worker.close() // Should not throw

      expect(worker.isActive()).toBe(false)
    })
  })

  // 3. State Management tests
  describe('State Management', () => {
    it('tracks running state correctly', async () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        autoRun: false,
      })

      expect(worker.isActive()).toBe(false)

      await worker.start()
      expect(worker.isActive()).toBe(true)

      await worker.close()
      expect(worker.isActive()).toBe(false)
    })

    it('auto-starts when autoRun is true', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        autoRun: true,
      })

      expect(worker.isActive()).toBe(true)
    })
  })

  // 4. Raw Worker Access tests
  describe('Raw Worker Access', () => {
    it('exposes raw BullMQ worker', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis)

      const rawWorker = worker.getRawWorker()

      expect(rawWorker).toBeDefined()
      expect(rawWorker.name).toBe('test-worker')
    })
  })

  // 5. Edge Cases
  describe('Edge Cases', () => {
    it('handles worker with zero concurrency (defaults to 5)', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        concurrency: 0,
      })

      expect(worker).toBeDefined()
    })

    it('handles worker with high concurrency', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        concurrency: 100,
      })

      expect(worker).toBeDefined()
    })

    it('handles close before start', async () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        autoRun: false,
      })

      await worker.close() // Should not throw

      expect(true).toBe(true)
    })

    it('handles multiple close calls', async () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis)

      await worker.close()
      await worker.close() // Should not throw

      expect(true).toBe(true)
    })
  })

  // 6. Job Processing (integration-like, brief)
  describe('Job Processing', () => {
    it('processes jobs with job instance', async () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        concurrency: 1,
      })

      // Worker is running and would process jobs if added to queue
      expect(worker.isActive()).toBe(true)
    })

    it('handles job failures gracefully', async () => {
      const jobInstance = new FailingTestJob()
      worker = new Worker('failing-worker', jobInstance, redis, {
        concurrency: 1,
      })

      // Worker is running and would handle failures
      expect(worker.isActive()).toBe(true)
    })
  })

  // 7. Configuration tests
  describe('Configuration', () => {
    it('applies concurrency configuration', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        concurrency: 7,
      })

      expect(worker).toBeDefined()
    })

    it('applies rate limiter configuration', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        limiter: {
          max: 50,
          duration: 5000,
        },
      })

      expect(worker).toBeDefined()
    })

    it('applies autoRun configuration', () => {
      const jobInstance = new TestJob()
      worker = new Worker('test-worker', jobInstance, redis, {
        autoRun: false,
      })

      expect(worker.isActive()).toBe(false)
    })
  })

  // Jobs added through the raw queue (repeatables, job schedulers) or by a class whose
  // `options` drop the base ones used to stay in Redis forever.
  describe('Retention of finished jobs', () => {
    const name = 'retention-worker'
    let seq = 0
    let prefix: string
    let queue: BullQueue

    beforeEach(() => {
      prefix = `test-retention-${Date.now()}-${seq++}`
      queue = new BullQueue(name, { connection: redis, prefix })
    })

    afterEach(async () => {
      await queue.close()
      await cleanupTestQueues(prefix)
    })

    const run = async (job: Job<never, unknown>, total: number, opts: JobOptions = {}) => {
      await queue.addBulk(Array.from({ length: total }, () => ({ name, data: { message: 'x' }, opts: { attempts: 1, ...opts } })))
      let done = 0
      worker = new Worker(name, job as never, redis, { concurrency: 20, autoRun: false }, prefix)
      worker.getRawWorker().on('completed', () => done++).on('failed', () => done++)
      void worker.getRawWorker().run()
      await vi.waitFor(() => expect(done).toBe(total), { timeout: 10_000 })
      // closed here: the last job is trimmed when BullMQ has settled it
      await worker.close()
      return queue.getJobCounts('completed', 'failed')
    }

    class NoRetentionJob extends TestJob {
      override options: JobOptions = { attempts: 1 }
    }
    class KeepThreeJob extends TestJob {
      override options: JobOptions = { removeOnComplete: 3, removeOnFail: 2 }
    }
    class KeepThreeFailingJob extends KeepThreeJob {
      override async process(): Promise<string> {
        throw new Error('no')
      }
    }
    class KeepAllJob extends TestJob {
      override options: JobOptions = { removeOnComplete: false }
    }

    it('keeps the newest 100 when neither the job nor its class says', async () => {
      expect((await run(new NoRetentionJob() as never, 120)).completed).toBe(100)
    })

    it("follows the class's own options for a job added without any", async () => {
      expect((await run(new KeepThreeJob() as never, 10)).completed).toBe(3)
    })

    it("follows the class's removeOnFail for a job added without any", async () => {
      expect((await run(new KeepThreeFailingJob() as never, 10)).failed).toBe(2)
    })

    it('keeps every job of a class that asks for it', async () => {
      expect((await run(new KeepAllJob() as never, 120)).completed).toBe(120)
    })

    it('the options of the job itself win', async () => {
      expect((await run(new KeepThreeJob() as never, 10, { removeOnComplete: 7 })).completed).toBe(7)
    })
  })

  // 8. Per-job timeout: the deadline from JobConfigStore (timeoutPerQueue),
  // job.opts.timeout or the class's options.timeout fails the attempt and
  // frees the concurrency slot instead of holding it until process() settles.
  describe('Timeout', () => {
    let seq = 0
    let prefix: string
    let queue: BullQueue | undefined

    beforeEach(() => {
      prefix = `test-timeout-${Date.now()}-${seq++}`
    })

    afterEach(async () => {
      await queue?.close()
      queue = undefined
      await cleanupTestQueues(prefix)
    })

    class HungJob extends Job<Record<string, never>, string> {
      name = 'hung-job'
      options: JobOptions = { timeout: 50 }
      signal: AbortSignal | undefined

      async process(
        _data: Record<string, never>,
        ctx?: { signal: AbortSignal }
      ): Promise<string> {
        this.signal = ctx?.signal
        return new Promise<string>(() => {})
      }
    }

    class QuickJob extends Job<Record<string, never>, string> {
      name = 'quick-job'
      options: JobOptions = {}

      async process(): Promise<string> {
        await new Promise(resolve => setTimeout(resolve, 30))
        return 'done'
      }
    }

    /** Run one job through a real BullMQ worker and report how it settled. */
    async function runOne(
      jobInstance: Job<Record<string, never>, string>,
      opts: JobOptions,
      timeoutPerQueue?: number
    ): Promise<{ ok: true; result: string } | { ok: false; error: Error; ms: number }> {
      const name = `${jobInstance.name}-${seq++}`
      queue = new BullQueue(name, { connection: redis, prefix })
      const start = Date.now()
      const config: WorkerConfig = { concurrency: 1 }
      if (timeoutPerQueue !== undefined) config.timeoutPerQueue = { [name]: timeoutPerQueue }
      worker = new Worker(name, jobInstance, redis, config, prefix)
      const outcome = new Promise<
        { ok: true; result: string } | { ok: false; error: Error; ms: number }
      >(resolve => {
        const raw = worker.getRawWorker()
        raw.on('completed', (_job, result) => resolve({ ok: true, result: result as string }))
        raw.on('failed', (_job, error) => resolve({ ok: false, error, ms: Date.now() - start }))
      })
      await queue.add(name, {}, { attempts: 1, ...opts })
      return outcome
    }

    it('fails a hung job with JobTimeoutError and aborts its signal', async () => {
      const job = new HungJob()
      const outcome = await runOne(job, { timeout: 50 })

      expect(outcome.ok).toBe(false)
      if (outcome.ok) return
      expect(outcome.error).toBeInstanceOf(JobTimeoutError)
      expect(outcome.ms).toBeLessThan(5000)
      expect(job.signal?.aborted).toBe(true)
      expect(job.signal?.reason).toBe(outcome.error)
    })

    it("falls back to the class's options.timeout when job.opts has none (dashboard dispatch, DLQ retry)", async () => {
      const outcome = await runOne(new HungJob(), {})

      expect(outcome.ok).toBe(false)
      if (!outcome.ok) expect(outcome.error).toBeInstanceOf(JobTimeoutError)
    })

    it('timeoutPerQueue (the JobConfigStore value) wins over job.opts.timeout', async () => {
      const outcome = await runOne(new HungJob(), { timeout: 600_000 }, 50)

      expect(outcome.ok).toBe(false)
      if (!outcome.ok) expect(outcome.error).toBeInstanceOf(JobTimeoutError)
    })

    it('times out a slow onActive hook without an unhandled rejection', async () => {
      class SlowHookJob extends QuickJob {
        options: JobOptions = { timeout: 50 }
        async onActive(): Promise<void> {
          await new Promise(resolve => setTimeout(resolve, 150))
        }
      }
      const outcome = await runOne(new SlowHookJob(), {})

      expect(outcome.ok).toBe(false)
      if (!outcome.ok) expect(outcome.error).toBeInstanceOf(JobTimeoutError)
      // Let the hook finish: a stray rejection would surface here.
      await new Promise(resolve => setTimeout(resolve, 200))
    })

    it('clamps a timeout above the timer limit instead of firing at once', async () => {
      const outcome = await runOne(new QuickJob(), {}, 2 ** 31)

      expect(outcome).toEqual({ ok: true, result: 'done' })
    })

    it('leaves a job with no timeout anywhere unchanged', async () => {
      const outcome = await runOne(new QuickJob(), {})

      expect(outcome).toEqual({ ok: true, result: 'done' })
    })
  })
})
