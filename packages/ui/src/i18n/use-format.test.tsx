import { renderHook } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import { TelamonjsI18nProvider } from './context'
import type { TelamonjsLocale } from './locales'
import { telamonjsMessages } from './messages'
import { useFormat } from './use-format'

const d = new Date('2026-03-05T18:07:00Z') // 15:07 in America/Sao_Paulo
const wrapper =
  (locale: TelamonjsLocale, currency = 'BRL', timeZone = 'America/Sao_Paulo') =>
  ({ children }: { children: React.ReactNode }) => (
    <NextIntlClientProvider locale={locale} messages={telamonjsMessages[locale]} timeZone={timeZone}>
      <TelamonjsI18nProvider currency={currency}>{children}</TelamonjsI18nProvider>
    </NextIntlClientProvider>
  )
const hook = (locale: TelamonjsLocale, currency?: string, timeZone?: string) =>
  renderHook(() => useFormat(), { wrapper: wrapper(locale, currency, timeZone) }).result.current

describe('useFormat', () => {
  it('formats dates/times per locale and provider time zone', () => {
    const pt = hook('pt-BR')
    expect(pt.date(d)).toBe('05/03/2026')
    expect(pt.time(d)).toBe('15:07')
    expect(pt.dateTime('2026-03-05T18:07:00Z')).toBe('05/03/2026, 15:07')
    expect(hook('en').date(d)).toBe('03/05/2026')
  })

  it('dateTime/time include seconds on request', () => {
    const pt = hook('pt-BR')
    const s = new Date('2026-03-05T18:07:09Z')
    expect(pt.dateTime(s, { seconds: true })).toBe('05/03/2026, 15:07:09')
    expect(pt.time(s, { seconds: true })).toBe('15:07:09')
    expect(pt.dateTime(s)).toBe('05/03/2026, 15:07')
  })

  it('formats currency with the provider currency unless overridden', () => {
    const pt = hook('pt-BR')
    expect(pt.currency(1234.5)).toBe('R$ 1.234,50')
    expect(pt.currency(1234.5, 'USD')).toBe('US$ 1.234,50')
    expect(hook('en', 'USD').currency(1234.5)).toBe('$1,234.50')
  })

  it('formats numbers and percents', () => {
    const pt = hook('pt-BR')
    expect(pt.number(1234567.891)).toBe('1.234.567,891')
    expect(pt.percent(0.1234)).toBe('12,3%')
  })

  describe('civilDate', () => {
    const zones = ['America/Fortaleza', 'Pacific/Auckland', 'Asia/Kolkata']
    it.each(zones)('keeps the stored calendar day in %s', (tz) => {
      const fmt = hook('pt-BR', undefined, tz)
      expect(fmt.civilDate(new Date('2026-12-01T00:00:00.000Z'))).toBe('01/12/2026')
      expect(fmt.civilDate('2026-12-01')).toBe('01/12/2026')
      expect(fmt.civilDate('2026-12-01T00:00:00.000Z')).toBe('01/12/2026')
    })

    it('contrasts with date(), which shifts the day in a negative offset', () => {
      const fmt = hook('pt-BR', undefined, 'America/Fortaleza')
      expect(fmt.date('2026-12-01T00:00:00.000Z')).toBe('30/11/2026')
    })

    it('supports styles and locales; DST dates are untouched', () => {
      expect(hook('pt-BR').civilDate('2026-11-01', 'long')).toBe('1 de novembro de 2026')
      expect(hook('en').civilDate('2026-03-08')).toBe('03/08/2026')
    })

    it('returns an empty string for null, undefined and invalid input', () => {
      const fmt = hook('pt-BR')
      expect(fmt.civilDate(null)).toBe('')
      expect(fmt.civilDate(undefined)).toBe('')
      expect(fmt.civilDate('nope')).toBe('')
      expect(fmt.civilDate(new Date(NaN))).toBe('')
    })
  })

  it('month: YYYY-MM, or the month of a day, in no time zone', () => {
    const pt = hook('pt-BR')
    expect(pt.month('2026-03')).toBe('03/2026')
    expect(pt.month('2026-03', 'long')).toBe('março de 2026')
    expect(pt.month(new Date('2026-03-01T00:00:00Z'))).toBe('03/2026')
    expect(hook('en').month('2026-03', 'medium')).toBe('Mar 2026')
    expect([pt.month(null), pt.month(''), pt.month('13/2026')]).toEqual(['', '', ''])
  })
})
