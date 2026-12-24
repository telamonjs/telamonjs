import { describe, expect, it } from 'vitest'
import { healthLook } from './health-look'
import type { QueueHealth } from '../types'

const entry: QueueHealth = {
  name: 'billing_send-invoices',
  displayName: 'Send invoices',
  module: 'billing',
  dispatchable: false,
  manualRetry: true,
  paused: false,
  schedule: null,
  nextRunAt: null,
  lastCompletedAt: 1000,
  lastFailedAt: null,
  completedLastHour: 0,
  failedLastHour: 0,
  waiting: 0,
  active: 0,
  status: 'ok',
}
const streak = { count: 1, since: 1, atLeast: false }

describe('healthLook', () => {
  it.each<[string, boolean, Partial<QueueHealth>, string]>([
    ['the status of the server', false, { status: 'late' }, 'late'],
    ['failing in the last hour', false, { status: 'failing' }, 'failing'],
    ['an old failure after the last success', false, { lastFailedAt: 2000 }, 'failing'],
    ['a streak alone', false, { failureStreak: streak }, 'failing'],
    ['late over an old failure', false, { status: 'late', lastFailedAt: 2000 }, 'late'],
    ['a failure before the last success', false, { lastFailedAt: 500, failureStreak: null }, 'ok'],
    ['a failure tied with the last success', false, { lastFailedAt: 1000 }, 'ok'],
    ['no known success: no claim from the times', false, { lastCompletedAt: null, lastFailedAt: 2000 }, 'ok'],
    ['paused over a failure', true, { status: 'failing', failureStreak: streak }, 'paused'],
    ['resumed, before the next health answer', false, { status: 'paused' }, 'ok'],
  ])('%s', (_case, paused, health, look) => {
    expect(healthLook({ paused }, { ...entry, ...health })).toBe(look)
  })

  it('is undefined without a health entry, paused or not', () => {
    expect(healthLook({ paused: false }, undefined)).toBeUndefined()
    expect(healthLook({ paused: true }, undefined)).toBeUndefined()
  })
})
