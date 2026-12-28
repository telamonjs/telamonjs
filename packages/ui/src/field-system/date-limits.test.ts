import { describe, it, expect } from 'vitest'
import { civilDefaults, dateLimitViolations, resolveDateLimit, toCivilDay } from './date-limits'

const now = new Date(2026, 9, 22, 15, 0, 0)

describe('date limits (7.14)', () => {
  it("'today' and static limits resolve to local days", () => {
    expect(resolveDateLimit('today', {}, now)).toEqual(new Date(2026, 9, 22))
    expect(resolveDateLimit('2026-10-05T12:00:00.000Z', {}, now)).toEqual(
      new Date(2026, 9, 5)
    )
    expect(resolveDateLimit(undefined, {}, now)).toBeUndefined()
  })

  it('maxDate today: the day itself passes, tomorrow breaks', () => {
    const f = [{ name: 'pago', maxDate: 'today' as const }]
    expect(dateLimitViolations(f, { pago: new Date(2026, 9, 22, 12).toISOString() }, now)).toEqual({})
    expect(
      dateLimitViolations(f, { pago: new Date(2026, 9, 23, 12).toISOString() }, now)
    ).toEqual({ pago: { kind: 'max', limit: new Date(2026, 9, 22) } })
  })

  it('minDate from another field (vencimento ≥ emissão); empty values pass', () => {
    const f = [{ name: 'vencimento', minDate: (v: Record<string, unknown>) => v.emissao as string }]
    const emissao = new Date(2026, 9, 10, 12).toISOString()
    expect(
      dateLimitViolations(f, { emissao, vencimento: new Date(2026, 9, 9, 12).toISOString() }, now)
    ).toEqual({ vencimento: { kind: 'min', limit: new Date(2026, 9, 10) } })
    expect(dateLimitViolations(f, { emissao, vencimento: '' }, now)).toEqual({})
    expect(dateLimitViolations(f, { vencimento: new Date(2020, 0, 1).toISOString() }, now)).toEqual({})
  })
})

describe('date limits from another field ({ field, offsetDays })', () => {
  const start = new Date(2026, 9, 10, 12).toISOString()

  it("resolves to that field's day, shifted by offsetDays (negative too)", () => {
    expect(resolveDateLimit({ field: 'start' }, { start }, now)).toEqual(new Date(2026, 9, 10))
    expect(resolveDateLimit({ field: 'start', offsetDays: 1 }, { start }, now)).toEqual(new Date(2026, 9, 11))
    expect(resolveDateLimit({ field: 'start', offsetDays: -2 }, { start }, now)).toEqual(new Date(2026, 9, 8))
  })

  it('no limit while the other field is empty or invalid', () => {
    expect(resolveDateLimit({ field: 'start', offsetDays: 1 }, {}, now)).toBeUndefined()
    expect(resolveDateLimit({ field: 'start' }, { start: 'nope' }, now)).toBeUndefined()
  })

  it('a date-only instant (00:00Z) keeps its calendar day before the offset', () => {
    expect(
      resolveDateLimit({ field: 'start', offsetDays: 1 }, { start: '2026-10-10T00:00:00.000Z' }, now)
    ).toEqual(new Date(2026, 9, 11))
  })

  it('the form rejects a day before the other field + offset (strict end > start)', () => {
    const f = [{ name: 'end', minDate: { field: 'start', offsetDays: 1 } }]
    expect(dateLimitViolations(f, { start, end: start }, now)).toEqual({
      end: { kind: 'min', limit: new Date(2026, 9, 11) },
    })
    expect(dateLimitViolations(f, { start, end: new Date(2026, 9, 11, 12).toISOString() }, now)).toEqual({})
  })
})

describe('civil days', () => {
  it('toCivilDay keeps the calendar day of YYYY-MM-DD, midnight UTC and Date values', () => {
    expect(toCivilDay('2026-03-05')).toBe('2026-03-05')
    expect(toCivilDay('2026-03-05T00:00:00.000Z')).toBe('2026-03-05')
    expect(toCivilDay(new Date('2026-03-05T00:00:00.000Z'))).toBe('2026-03-05')
    expect(toCivilDay(new Date(2026, 2, 5, 12))).toBe('2026-03-05')
    expect(toCivilDay('')).toBeUndefined()
    expect(toCivilDay('nope')).toBeUndefined()
  })

  it('civilDefaults converts only civil fields, following dotted names, without mutating', () => {
    const values = { due: new Date('2026-03-05T00:00:00.000Z'), other: '2026-03-05T00:00:00.000Z', person: { born: '1990-01-02T00:00:00.000Z', name: 'A' } }
    const out = civilDefaults(
      [{ name: 'due', civil: true }, { name: 'other' }, { name: 'person.born', civil: true }, { name: 'missing', civil: true }],
      values
    )
    expect(out).toEqual({ due: '2026-03-05', other: '2026-03-05T00:00:00.000Z', person: { born: '1990-01-02', name: 'A' } })
    expect(values.due).toBeInstanceOf(Date)
    expect(civilDefaults([{ name: 'due', civil: true }], { due: '2026-03-05' })).toEqual({ due: '2026-03-05' })
  })
})

describe('dotted names', () => {
  const day = (n: number) => new Date(2026, 9, n, 12).toISOString()
  const fields = [
    { name: 'period.end', minDate: { field: 'period.start' }, maxDate: '2026-10-20T12:00:00.000Z' },
    { name: 'period.until', type: 'month', minDate: { field: 'period.month' } },
  ]

  it('a nested value is checked, against a nested field too', () => {
    const period = { start: day(10), end: day(9), month: '2026-10', until: '2026-09' }
    expect(dateLimitViolations(fields, { period }, now)).toEqual({
      'period.end': { kind: 'min', limit: new Date(2026, 9, 10) },
      'period.until': { kind: 'min', limit: '10/2026' },
    })
    expect(dateLimitViolations(fields, { period: { ...period, end: day(21), until: '' } }, now)).toEqual({
      'period.end': { kind: 'max', limit: new Date(2026, 9, 20) },
    })
    expect(dateLimitViolations(fields, { period: { end: day(9) } }, now)).toEqual({})
  })

  it('a flat key that contains the dot still counts', () => {
    expect(dateLimitViolations(fields, { 'period.start': day(10), 'period.end': day(9) }, now)).toEqual({
      'period.end': { kind: 'min', limit: new Date(2026, 9, 10) },
    })
  })
})
