import type { Formats } from 'next-intl'
import { msg, type I18nText, type MessageRef } from './msg'

type DateInput = Date | string | number
/** Same styles as `useFormat().date` / `.civilDate`. */
export type FmtTextDateStyle = 'short' | 'medium' | 'long'

const DATE_STYLES = {
  short: { day: '2-digit', month: '2-digit', year: 'numeric' },
  medium: { day: '2-digit', month: 'short', year: 'numeric' },
  long: { day: 'numeric', month: 'long', year: 'numeric' },
} as const satisfies Record<FmtTextDateStyle, Intl.DateTimeFormatOptions>

const TIME = { hour: '2-digit', minute: '2-digit' } as const

const toDate = (v: DateInput) => (v instanceof Date ? v : new Date(v))

/**
 * Hook-free formatters for `I18nText` slots (a `StatItem.value`, a column header, a
 * description built in a config): each returns a message ref that `useText()` resolves
 * with the provider's locale, time zone and currency, like `useFormat()` would.
 *
 * ```ts
 * stats: [{ label: msg('orders.due'), value: fmtText.civilDate(order.dueDate) }]
 * ```
 */
export const fmtText = {
  /** An instant (`Date`, ISO string, epoch ms), shown in the provider's time zone. */
  date: (v: DateInput, style: FmtTextDateStyle = 'short'): I18nText =>
    msg('telamonjs.common.formatDate', { v: toDate(v), style }),
  /**
   * A date-only value (a civil day: `YYYY-MM-DD`, or midnight UTC as Prisma `@db.Date` returns)
   * with no time zone shift. `''` for null/undefined/invalid, like `useFormat().civilDate`.
   */
  civilDate: (v: DateInput | null | undefined, style: FmtTextDateStyle = 'short'): I18nText => {
    if (v == null) return ''
    const d = toDate(v)
    return Number.isNaN(d.getTime()) ? '' : msg('telamonjs.common.formatCivilDate', { v: d, style })
  },
  /** An instant with its time (`05/03/2026, 15:07`), in the provider's time zone. */
  dateTime: (v: DateInput, style: FmtTextDateStyle = 'short'): I18nText =>
    msg('telamonjs.common.formatDateTime', { v: toDate(v), style }),
  /**
   * A number in the provider's locale, like `useFormat().number`; `opts` are
   * `Intl.NumberFormatOptions` (`{ maximumFractionDigits: 1 }`, `{ style: 'unit', unit: 'kilometer' }`).
   */
  number: (v: number, opts?: Intl.NumberFormatOptions): I18nText =>
    msg('telamonjs.common.formatNumber', opts ? { v, o: JSON.stringify(opts) } : { v }),
  /** Money in the provider's currency (`TelamonjsI18nProvider currency`), or in `code`. */
  currency: (v: number, code?: string): I18nText =>
    msg('telamonjs.common.formatCurrency', code ? { v, code } : { v }),
}

/** Named formats the `common.format*` messages use; `useText()` passes them on every call. */
export function fmtTextFormats(ref: MessageRef, currency: string): Partial<Formats> {
  const code = ref.values?.code
  const numberOptions = ref.values?.o
  return {
    dateTime: {
      tjDateShort: DATE_STYLES.short,
      tjDateMedium: DATE_STYLES.medium,
      tjDateLong: DATE_STYLES.long,
      tjDateTimeShort: { ...DATE_STYLES.short, ...TIME },
      tjDateTimeMedium: { ...DATE_STYLES.medium, ...TIME },
      tjDateTimeLong: { ...DATE_STYLES.long, ...TIME },
      // a format's own timeZone wins over the global one (use-intl merges `{ timeZone, ...format }`)
      tjCivilShort: { ...DATE_STYLES.short, timeZone: 'UTC' },
      tjCivilMedium: { ...DATE_STYLES.medium, timeZone: 'UTC' },
      tjCivilLong: { ...DATE_STYLES.long, timeZone: 'UTC' },
    },
    number: {
      tjCurrency: { style: 'currency', currency: typeof code === 'string' ? code : currency },
      // `fmtText.number` options travel as JSON: a ref's values are strings, numbers and dates only
      tjNumber: typeof numberOptions === 'string' ? (JSON.parse(numberOptions) as Intl.NumberFormatOptions) : {},
    },
  }
}
