/**
 * Date field limits (`minDate`/`maxDate`) — one module for the
 * calendar (disabled days) and the form resolver (typed values), so both read
 * dates and compare days the same way.
 */
import { get } from 'react-hook-form'
import { isMonth, monthText } from '../components/pickers/month'

/** Another field's day, shifted by `offsetDays` (`{ field: 'start', offsetDays: 1 }` = strictly after it). */
export interface DateFieldLimit {
  field: string
  offsetDays?: number
}

/**
 * Static day, `'today'` (the viewer's today), another field's day
 * (`{ field, offsetDays? }`) or a function of the form values.
 */
export type DateLimit =
  | Date
  | string
  | 'today'
  | DateFieldLimit
  | ((values: Record<string, unknown>) => Date | string | null | undefined)

/** The field a `{ field }` limit follows (undefined for any other limit). */
export const dateLimitField = (limit: DateLimit | undefined): string | undefined =>
  typeof limit === 'object' && !(limit instanceof Date) ? limit.field : undefined

/** Converts a field value (Date | ISO string) into a valid Date, or undefined */
export const toValidDate = (value: unknown): Date | undefined => {
  if (!value) return undefined
  try {
    const date = typeof value === 'string' ? new Date(value) : (value as Date)
    return date instanceof Date && !isNaN(date.getTime()) ? date : undefined
  } catch {
    return undefined
  }
}

// An instant at exactly 00:00:00.000Z is a date-only value (e.g. a Prisma
// DateTime for a date-only column): read its calendar day in UTC so it does not
// slip to the previous day in UTC-negative zones. Any other instant is a real
// moment (the calendar/typing path saves local noon) and keeps local getters.
const isDateOnlyInstant = (date: Date): boolean =>
  date.getTime() % 86_400_000 === 0

/** Calendar day (as a local-midnight Date) of a field value; undefined when invalid. */
export const toCalendarDay = (value: unknown): Date | undefined => {
  const date = toValidDate(value)
  if (!date) return undefined
  return isDateOnlyInstant(date)
    ? new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
    : new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

const pad = (n: number) => String(n).padStart(2, '0')

/** `YYYY-MM-DD` of a local-midnight day (as `toCalendarDay` returns). */
export const ymdOf = (day: Date): string =>
  `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`

/**
 * A field value as a civil day `YYYY-MM-DD` (the value of a `civil: true` date
 * field): a `YYYY-MM-DD`, a midnight-UTC instant (Prisma `@db.Date`) or a `Date`
 * keep their calendar day; undefined when empty or invalid.
 */
export const toCivilDay = (value: unknown): string | undefined => {
  const day = toCalendarDay(value)
  return day ? ymdOf(day) : undefined
}

/** The month `YYYY-MM` of a field value, read as `toCivilDay` does; undefined when empty or invalid. */
export const toCivilMonth = (value: unknown): string | undefined => toCivilDay(value)?.slice(0, 7)

/** Field shape `civilDefaults` reads. */
export interface CivilDateField {
  name: string
  type?: string
  civil?: boolean
}

/**
 * Initial form values with every `civil` date field turned into `YYYY-MM-DD`, and
 * every `month` field into `YYYY-MM`, so the schema and an untouched submit see the same string the field emits.
 * Dotted names (`person.birthDate`) are followed; nothing else is copied.
 */
export function civilDefaults<V extends Record<string, unknown>>(
  fields: readonly CivilDateField[],
  values: V
): V {
  let out = values
  for (const f of fields) {
    const isMonthField = f.type === 'month'
    if (!f.civil && !isMonthField) continue
    const path = f.name.split('.')
    let cur: unknown = out
    for (const key of path) cur = (cur as Record<string, unknown> | undefined)?.[key]
    const civil = isMonthField ? toCivilMonth(cur) : toCivilDay(cur)
    if (civil === undefined || civil === cur) continue
    // copy-on-write along the path
    const set = (obj: Record<string, unknown>, i: number): Record<string, unknown> => ({
      ...obj,
      [path[i]]: i === path.length - 1 ? civil : set((obj[path[i]] ?? {}) as Record<string, unknown>, i + 1),
    })
    out = set(out, 0) as V
  }
  return out
}

/** The limit as a local-midnight day (undefined = no limit / not resolvable yet). */
export function resolveDateLimit(
  limit: DateLimit | undefined,
  values: Record<string, unknown>,
  now: Date = new Date()
): Date | undefined {
  if (!limit) return undefined
  if (limit === 'today') return toCalendarDay(now)
  const field = dateLimitField(limit)
  if (field !== undefined) {
    const day = toCalendarDay(get(values, field))
    const offset = (limit as DateFieldLimit).offsetDays ?? 0
    // Local-midnight day + n days: setDate stays on midnight across DST
    if (day) day.setDate(day.getDate() + offset)
    return day
  }
  const raw = typeof limit === 'function' ? limit(values) : (limit as Date | string)
  return raw ? toCalendarDay(raw) : undefined
}

/** `limit`: the day of a `date` field, the month (`MM/YYYY`) of a `month` one */
export type DateLimitViolation = { kind: 'min' | 'max'; limit: Date | string } | { kind: 'month' }

export interface DateLimitField {
  name: string
  type?: string
  minDate?: DateLimit
  maxDate?: DateLimit
}

/**
 * Fields whose value breaks their own limit → `{ name: { kind, limit } }` (empty values pass: `required` is
 * another rule). A `month` field compares months, and its value may not be one: `kind: 'month'`.
 */
export function dateLimitViolations(
  fields: readonly DateLimitField[],
  values: Record<string, unknown>,
  now: Date = new Date()
): Record<string, DateLimitViolation> {
  const out: Record<string, DateLimitViolation> = {}
  for (const f of fields) {
    if (f.type === 'month') {
      const month: unknown = get(values, f.name)
      if (month == null || month === '') continue
      const min = toCivilMonth(resolveDateLimit(f.minDate, values, now))
      const max = toCivilMonth(resolveDateLimit(f.maxDate, values, now))
      if (!isMonth(month)) out[f.name] = { kind: 'month' }
      else if (min && month < min) out[f.name] = { kind: 'min', limit: monthText(min) }
      else if (max && month > max) out[f.name] = { kind: 'max', limit: monthText(max) }
      continue
    }
    if (!f.minDate && !f.maxDate) continue
    const day = toCalendarDay(get(values, f.name))
    if (!day) continue
    const min = resolveDateLimit(f.minDate, values, now)
    const max = resolveDateLimit(f.maxDate, values, now)
    if (min && day < min) out[f.name] = { kind: 'min', limit: min }
    else if (max && day > max) out[f.name] = { kind: 'max', limit: max }
  }
  return out
}
