/** Months as `YYYY-MM` strings: no `Date`, no time zone, and they compare as text. Internal. */

/** 1900 to 2099, the years a typed date takes too. */
export const isMonth = (value: unknown): value is string =>
  typeof value === 'string' && /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(value)

export interface MonthLimits {
  min?: string
  max?: string
}

export const FIRST_MONTH = '1900-01'
export const LAST_MONTH = '2099-12'

/** The nearest month that can be chosen */
export const clampMonth = (month: string, { min = FIRST_MONTH, max = LAST_MONTH }: MonthLimits): string =>
  month < min ? min : month > max ? max : month

export const addMonths = (month: string, count: number): string => {
  const [year, number] = month.split('-').map(Number)
  const total = year * 12 + number - 1 + count
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/** `2026-03` as `03/2026`; a text that is not a month stays as it is. */
export const monthText = (value: string): string => (isMonth(value) ? `${value.slice(5)}/${value.slice(0, 4)}` : value)

/** The mask `MM/YYYY`, the same order in every language of the library: `3/2026` and a pasted `2026-03` fit. */
export function maskMonth(typed: string): string {
  if (isMonth(typed.trim())) return monthText(typed.trim())
  const digits = typed.replace(/\D/g, '')
  const padded = (digits[0] > '1' || /^\d\D/.test(typed) ? `0${digits}` : digits).slice(0, 6)
  return padded.length > 2 ? `${padded.slice(0, 2)}/${padded.slice(2)}` : padded
}

/** `03/2026` as `2026-03`; undefined when it is not a month. */
export function parseMonth(text: string): string | undefined {
  const month = `${text.slice(3)}-${text.slice(0, 2)}`
  return isMonth(month) ? month : undefined
}
