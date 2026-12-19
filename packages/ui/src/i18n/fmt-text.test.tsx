import { renderHook } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import { TelamonjsI18nProvider } from './context'
import { fmtText } from './fmt-text'
import type { TelamonjsLocale } from './locales'
import { telamonjsMessages } from './messages'
import { isMessageRef } from './msg'
import { useText } from './use-t'

const text = (locale: TelamonjsLocale = 'pt-BR', currency = 'BRL', timeZone = 'America/Sao_Paulo') =>
  renderHook(() => useText(), {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale={locale} messages={telamonjsMessages[locale]} timeZone={timeZone}>
        <TelamonjsI18nProvider currency={currency}>{children}</TelamonjsI18nProvider>
      </NextIntlClientProvider>
    ),
  }).result.current

describe('fmtText', () => {
  it('returns serializable message refs (usable in config objects)', () => {
    const ref = fmtText.date('2026-03-05T18:07:00Z')
    expect(isMessageRef(ref)).toBe(true)
    expect(isMessageRef(JSON.parse(JSON.stringify({ ...(ref as object), $msg: true })))).toBe(true)
  })

  it('date formats an instant in the provider time zone, per locale and style', () => {
    const v = '2026-03-06T01:30:00Z' // still the 5th in America/Sao_Paulo
    expect(text()(fmtText.date(v))).toBe('05/03/2026')
    expect(text('en')(fmtText.date(new Date(v)))).toBe('03/05/2026')
    expect(text('en')(fmtText.date(v, 'long'))).toBe('March 5, 2026')
    expect(text('pt-BR', 'BRL', 'UTC')(fmtText.date(v))).toBe('06/03/2026')
  })

  it('civilDate never shifts the day with the time zone', () => {
    expect(text()(fmtText.civilDate('2026-03-05'))).toBe('05/03/2026')
    expect(text()(fmtText.civilDate('2026-03-05T00:00:00.000Z'))).toBe('05/03/2026')
    expect(text('en', 'BRL', 'Asia/Tokyo')(fmtText.civilDate('2026-03-05', 'medium'))).toBe('Mar 05, 2026')
  })

  it('civilDate of an empty or invalid value is an empty text', () => {
    expect(fmtText.civilDate(null)).toBe('')
    expect(fmtText.civilDate(undefined)).toBe('')
    expect(fmtText.civilDate('not a date')).toBe('')
  })

  it('currency uses the provider currency unless a code is given', () => {
    const plain = (s: string | undefined) => s?.replace(/\s/g, ' ') // Intl uses a no-break space
    expect(plain(text()(fmtText.currency(1234.5)))).toBe('R$ 1.234,50')
    expect(plain(text()(fmtText.currency(1234.5, 'USD')))).toBe('US$ 1.234,50')
    expect(text('en', 'USD')(fmtText.currency(1234.5))).toBe('$1,234.50')
  })

  it('dateTime formats an instant with its time in the provider time zone, per style', () => {
    const v = '2026-03-06T01:30:00Z' // 22:30 of the 5th in America/Sao_Paulo
    expect(text()(fmtText.dateTime(v))).toBe('05/03/2026, 22:30')
    expect(text('en', 'BRL', 'UTC')(fmtText.dateTime(v, 'medium'))).toBe('Mar 06, 2026, 01:30 AM')
  })

  it('number formats in the locale, with Intl options', () => {
    expect(text()(fmtText.number(1234.5))).toBe('1.234,5')
    expect(text('en')(fmtText.number(1234.567, { maximumFractionDigits: 1 }))).toBe('1,234.6')
    expect(text()(fmtText.number(80, { style: 'unit', unit: 'kilometer-per-hour' }))).toBe('80 km/h')
    expect(isMessageRef(fmtText.number(1, { minimumFractionDigits: 2 }))).toBe(true)
  })
})
