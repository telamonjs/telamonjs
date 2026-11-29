import { describe, it, expect, vi } from 'vitest'
import { handleDispatch } from './dispatch.js'
import { handlePerformAction } from './actions.js'
import { handleGetHistoryAll } from './history.js'
import { handleGetJobs } from './jobs.js'
import { handleUpdateJobConfig } from './config.js'
import { makeContracts, makeDeps, makeQueue, makeQueueSource } from './test-support.js'
import type { JobDefinition } from '../contracts/types.js'
import type { QueueHttpMessages } from './types.js'

const job = (overrides: Partial<JobDefinition> = {}): JobDefinition =>
  ({ name: 'q1', module: 'm', description: 'd', dispatchable: true, ...overrides }) as JobDefinition

describe('QueueHttpDeps.messages', () => {
  describe('defaults (no messages)', () => {
    it('keep the English texts', async () => {
      const deps = makeDeps({ queues: makeQueueSource({ q1: makeQueue() }) })
      await expect(handleGetJobs(deps, { queueName: 'q1', limit: 0 })).rejects.toThrow(
        'Invalid limit: must be an integer between 1 and 500'
      )
      await expect(handleGetHistoryAll(deps, { offset: -1 })).rejects.toThrow(
        'Invalid offset: must be an integer >= 0'
      )
      await expect(
        handleGetJobs(deps, { queueName: 'q1', state: 'nope' as never })
      ).rejects.toThrow('Invalid state: nope (expected waiting, active, delayed, completed, failed)')
      await expect(handleGetHistoryAll(deps, { startDate: 'x' })).rejects.toThrow(
        'Invalid startDate: use ISO 8601'
      )
      await expect(handleGetJobs(deps, { queueName: 'ghost' })).rejects.toThrow(
        'Unknown queue: ghost'
      )
    })
  })

  describe('overrides', () => {
    const messages: QueueHttpMessages = {
      invalidLimit: ({ max }) => `limit 1..${max}`,
      invalidOffset: 'bad offset',
      invalidState: ({ value, allowed }) => `${value} not in ${allowed.join('|')}`,
      invalidDate: ({ param }) => `bad ${param}`,
      invalidJobConfig: ({ detail }) => `config: ${detail}`,
      invalidJobData: ({ queueName }) => `bad data for ${queueName}`,
      unknownQueue: ({ queueName }) => `no ${queueName}`,
      notDispatchable: 'manual runs are off',
      cleaned: ({ removed, queues, failed }) => `${removed}/${queues}/${failed}`,
    }

    it('replace the paging, state and date messages', async () => {
      const deps = makeDeps({ queues: makeQueueSource({ q1: makeQueue() }), messages })
      await expect(handleGetJobs(deps, { queueName: 'q1', limit: 0 })).rejects.toThrow(
        'limit 1..500'
      )
      await expect(handleGetHistoryAll(deps, { offset: -1 })).rejects.toThrow('bad offset')
      await expect(
        handleGetHistoryAll(deps, { statuses: 'waiting' })
      ).rejects.toThrow('waiting not in completed|failed')
      await expect(handleGetHistoryAll(deps, { endDate: 'x' })).rejects.toThrow('bad endDate')
      await expect(handleGetJobs(deps, { queueName: 'ghost' })).rejects.toMatchObject({
        message: 'no ghost',
        status: 404,
      })
    })

    it('replace the job config validation message', async () => {
      const deps = makeDeps({ messages })
      await expect(
        handleUpdateJobConfig(deps, 'q1', { priority: 99 }, 'actor')
      ).rejects.toMatchObject({ status: 400, message: expect.stringMatching(/^config: priority: /) })
    })

    it('replace the dispatch messages', async () => {
      const schema = { safeParse: () => ({ success: false, error: { flatten: () => ({}) } }) }
      const deps = makeDeps({
        messages,
        contracts: makeContracts([job({ name: 'off', dispatchable: false }), job({ schema } as never)]),
      })
      await expect(handleDispatch(deps, { queueName: 'ghost' }, 'a')).rejects.toThrow('no ghost')
      await expect(handleDispatch(deps, { queueName: 'off' }, 'a')).rejects.toThrow(
        'manual runs are off'
      )
      await expect(handleDispatch(deps, { queueName: 'q1' }, 'a')).rejects.toMatchObject({
        status: 422,
        message: 'bad data for q1',
      })
    })

    it('replace the clean-all result message', async () => {
      const q1 = makeQueue({ clean: vi.fn().mockResolvedValue(['a']) })
      const deps = makeDeps({ queues: makeQueueSource({ q1 }), messages })
      const result = await handlePerformAction(deps, { queueName: '*', action: 'clean' })
      expect(result.message).toBe('2/1/0')
    })
  })
})
