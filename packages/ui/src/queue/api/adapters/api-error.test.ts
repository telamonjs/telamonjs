import { describe, it, expect, vi, beforeEach } from 'vitest'
import { queueApiError } from './api-error'
import { createNestJSAdapter } from './nestjs-adapter'
import { createNextJSAdapter } from './nextjs-adapter'

const FALLBACK = 'Queue API error: 400 - raw'

describe('queueApiError', () => {
  it('uses the message of a superjson-wrapped body', () => {
    const body = JSON.stringify({
      json: { statusCode: 400, message: 'Invalid job config: cron is invalid' },
    })
    const err = queueApiError(400, body, FALLBACK)
    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('Invalid job config: cron is invalid')
    expect(err.status).toBe(400)
  })

  it('uses the message of a plain { message } body', () => {
    expect(queueApiError(404, '{"message":"Job not found"}', FALLBACK).message).toBe(
      'Job not found'
    )
  })

  it('joins a class-validator message array', () => {
    const body = JSON.stringify({ message: ['limit must be a number', 'state is invalid'] })
    expect(queueApiError(400, body, FALLBACK).message).toBe(
      'limit must be a number; state is invalid'
    )
  })

  it('falls back when the body is not JSON or has no message', () => {
    expect(queueApiError(500, 'boom', FALLBACK).message).toBe(FALLBACK)
    expect(queueApiError(500, '{"error":"x"}', FALLBACK).message).toBe(FALLBACK)
    expect(queueApiError(500, '{"message":""}', FALLBACK).message).toBe(FALLBACK)
    expect(queueApiError(500, 'null', FALLBACK).message).toBe(FALLBACK)
    expect(queueApiError(500, '{"message":[1,2]}', FALLBACK).message).toBe(FALLBACK)
    expect(queueApiError(500, 'boom', FALLBACK).status).toBe(500)
  })
})

describe('adapters surface the API message', () => {
  beforeEach(() => vi.restoreAllMocks())

  const failing = (status: number, body: string) =>
    vi.fn().mockResolvedValue({
      ok: false,
      status,
      statusText: 'Bad Request',
      text: () => Promise.resolve(body),
    })

  it('NestJS adapter throws the API message with its status', async () => {
    vi.stubGlobal(
      'fetch',
      failing(400, '{"json":{"message":"Invalid job config: bad cron"}}')
    )
    const adapter = createNestJSAdapter({ baseUrl: 'https://api.test' })

    const err = await adapter.updateJobConfig('job', {}).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toBe('Invalid job config: bad cron')
    expect((err as { status?: number }).status).toBe(400)
  })

  it('Next.js adapter throws the API message with its status', async () => {
    vi.stubGlobal('fetch', failing(400, '{"message":"Invalid state"}'))
    const adapter = createNextJSAdapter()

    const err = await adapter.getStats().catch((e: unknown) => e)
    expect((err as Error).message).toBe('Invalid state')
    expect((err as { status?: number }).status).toBe(400)
  })
})
