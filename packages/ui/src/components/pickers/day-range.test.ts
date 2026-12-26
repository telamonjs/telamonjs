import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  disabledDays,
  firstMonth,
  pickDay,
  rangeProblem,
  resolvePreset,
  toDate,
  toDays,
  toWall,
} from './day-range'

describe('pickDay', () => {
  it.each([
    ['in order', '2026-03-05', '2026-03-09', '2026-03-05', '2026-03-09'],
    ['backwards', '2026-03-09', '2026-03-05', '2026-03-05', '2026-03-09'],
    ['across months', '2026-04-02', '2026-03-30', '2026-03-30', '2026-04-02'],
    ['the same day twice', '2026-03-05', '2026-03-05', '2026-03-05', '2026-03-05'],
  ])('%s', (_, first, second, from, to) => {
    const half = pickDay({ from: '2026-01-01', to: '2026-01-31' }, first)
    expect(half).toEqual({ from: first, to: undefined, picking: true })
    expect(pickDay(half, second)).toEqual({ from, to, picking: false })
  })

  it('a period with one open end starts over', () => {
    expect(pickDay({ from: '2026-01-01' }, '2026-03-05').picking).toBe(true)
  })

  it('keeps the hours, or takes the whole day when they leave nothing between them', () => {
    const value = { from: '2026-03-01T10:00', to: '2026-03-02T09:00' }
    const half = pickDay(value, '2026-03-05', true)
    expect(pickDay(half, '2026-03-04', true)).toMatchObject({ from: '2026-03-04T10:00', to: '2026-03-05T09:00' })
    expect(pickDay(half, '2026-03-05', true)).toMatchObject({ from: '2026-03-05T00:00', to: '2026-03-05T23:59' })
  })
})

describe('limits', () => {
  it('after the first click, only days within maxDays of it (both ends count)', () => {
    const half = { from: '2026-03-10', picking: true }
    expect(disabledDays(half, { maxDays: 7 })).toEqual([
      { before: new Date(2026, 2, 4) },
      { after: new Date(2026, 2, 16) },
    ])
    expect(disabledDays(half, { maxDays: 7, min: '2026-03-08', max: '2026-03-12' })).toEqual([
      { before: new Date(2026, 2, 8) },
      { after: new Date(2026, 2, 12) },
    ])
    expect(disabledDays({}, { maxDays: 7 })).toEqual([])
  })

  it('says what is wrong instead of cutting', () => {
    const week = { from: '2026-03-01', to: '2026-03-07' }
    expect(rangeProblem(week, { maxDays: 7 })).toBeUndefined()
    expect(rangeProblem(week, { maxDays: 6 })).toBe('tooLong')
    expect(rangeProblem(week, { min: '2026-03-02' })).toBe('outside')
    expect(rangeProblem(week, { max: '2026-03-06' })).toBe('outside')
    expect(rangeProblem({}, {})).toBeUndefined()
    expect(rangeProblem({}, { maxDays: 7 })).toBe('outside')
    expect(rangeProblem({ from: '2026-03-01T10:00', to: '2026-03-08T10:00' }, { maxDays: 7, withTime: true })).toBeUndefined()
    expect(rangeProblem({ from: '2026-03-01T10:00', to: '2026-03-08T10:30' }, { maxDays: 7, withTime: true })).toBe('tooLong')
    expect(rangeProblem({ from: '2026-03-01T10:00', to: '2026-03-01T09:00' }, { withTime: true })).toBe('order')
  })
})

describe('values', () => {
  it('drops a malformed or impossible day', () => {
    for (const bad of ['2026-02-30', '2026-13-01', 'yesterday', '', null, new Date(NaN)])
      expect(toWall(bad)).toBeUndefined()
  })

  it('a day string and its Date are the same day in any browser', () => {
    expect(toDays({ from: '2026-03-01', to: new Date(2026, 2, 5, 23, 59) as never })).toEqual({ from: '2026-03-01', to: '2026-03-05' })
    expect(toDate('2026-03-01')).toEqual(new Date(2026, 2, 1))
    expect(toDate('2026-03-01T10:30')).toEqual(new Date(2026, 2, 1, 10, 30))
    expect(toDays({ from: '2026-03-01', to: '2026-03-02' }, true)).toEqual({ from: '2026-03-01T00:00', to: '2026-03-02T23:59' })
  })

  it('opens on the month of the value, its end on the right', () => {
    expect(firstMonth({ from: '2026-01-10', to: '2026-03-31' }, '2026-07-01', 1)).toEqual(new Date(2026, 2, 1))
    expect(firstMonth({ from: '2026-01-10', to: '2026-03-31' }, '2026-07-01', 2)).toEqual(new Date(2026, 1, 1))
    expect(firstMonth({}, '2026-07-31', 2)).toEqual(new Date(2026, 5, 1))
    expect(firstMonth({}, '2026-07-31', 2, '2026-07-01')).toEqual(new Date(2026, 6, 1))
  })
})

describe('resolvePreset', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  // Two zones whose days never coincide: whatever the machine's zone is, one of them is not it
  it('uses the day of the given time zone, at the turn of the day too', () => {
    vi.setSystemTime('2026-03-01T10:30:00Z')
    expect(resolvePreset('today', 'Pacific/Kiritimati')).toEqual({ from: '2026-03-02', to: '2026-03-02' })
    expect(resolvePreset('today', 'Pacific/Pago_Pago')).toEqual({ from: '2026-02-28', to: '2026-02-28' })
    vi.setSystemTime('2026-03-01T02:59:59Z')
    expect(resolvePreset('today', 'America/Sao_Paulo').from).toBe('2026-02-28')
    vi.setSystemTime('2026-03-01T03:00:00Z')
    expect(resolvePreset('today', 'America/Sao_Paulo').from).toBe('2026-03-01')
  })

  it('an app preset receives today, or hands its dates back untouched', () => {
    vi.setSystemTime('2026-03-15T12:00:00Z')
    const monthToDate = { label: 'MTD', value: (today: string) => ({ from: `${today.slice(0, 8)}01`, to: today }) }
    expect(resolvePreset(monthToDate, 'UTC')).toEqual({ from: '2026-03-01', to: '2026-03-15' })
    const value = { from: new Date(2026, 0, 1, 8), to: new Date(2026, 0, 2, 9) }
    expect(resolvePreset({ label: 'Fixed', value }, 'UTC').dates).toBe(value)
    expect(resolvePreset('allTime', 'UTC')).toEqual({})
  })
})
