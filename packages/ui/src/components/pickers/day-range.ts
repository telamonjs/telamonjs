/**
 * Pure half of the period pickers. A range is a pair of wall-clock strings, `YYYY-MM-DD` or, with
 * time, `YYYY-MM-DDTHH:mm`: no time zone can move the day. `Date`s only exist at the edges
 * (the calendar and the `value`/`onChange` of the pickers) and are read with the local getters.
 */
import { dateFromIso, isoFromDate, presetRange, todayIn, type UrlFilterDatePreset } from '../../hooks/url-filters'
import type { I18nText } from '../../i18n/msg'

/** A period as days: `YYYY-MM-DD` (`YYYY-MM-DDTHH:mm` in a picker with `withTime`). No ends = all time. */
export interface DayRange {
  from?: string
  to?: string
}

/** A period as `Date`s: the wall clock of the browser (local midnight without time). */
export interface DateRange {
  from: Date | undefined
  to?: Date | undefined
}

/** A shortcut the library names and computes. `allTime` is no dates at all. */
export type DateRangePresetId = UrlFilterDatePreset | 'allTime'

/** A shortcut of the app. A function receives today (`YYYY-MM-DD`, provider's time zone) at each use. */
export interface DateRangePreset {
  label: I18nText
  value: DateRange | DayRange | ((today: string) => DayRange)
}

/** What the user has chosen so far. `picking`: the first day is chosen, the last one is missing. */
export interface RangeDraft extends DayRange {
  picking?: boolean
  /** The `Date`s of an app preset, handed back untouched */
  dates?: DateRange
}

export interface RangeLimits {
  /** `YYYY-MM-DD` */
  min?: string
  /** `YYYY-MM-DD` */
  max?: string
  maxDays?: number
  withTime?: boolean
}

const DAY_MS = 86_400_000
const DAY_START = '00:00'
export const DAY_END = '23:59'

export const dayOf = (wall: string): string => wall.slice(0, 10)
export const timeOf = (wall: string): string => wall.slice(11)
export const dayToDate = (day: string): Date => dateFromIso(dayOf(day)) as Date
const utc = (wall: string) => Date.parse(`${dayOf(wall)}T${timeOf(wall) || DAY_START}Z`)

export const addDays = (day: string, n: number): string =>
  new Date(utc(dayOf(day)) + n * DAY_MS).toISOString().slice(0, 10)

/** `Date` or string → wall-clock string; anything malformed (or a day that does not exist) → `undefined`. */
export function toWall(value: Date | string | null | undefined, time?: 'start' | 'end'): string | undefined {
  if (!value) return undefined
  if (typeof value !== 'string') {
    if (Number.isNaN(value.getTime())) return undefined
    const clock = `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`
    return `${isoFromDate(value)}${time ? `T${clock}` : ''}`
  }
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/.exec(value)
  if (!match) return undefined
  const [, day, clock = time === 'end' ? DAY_END : DAY_START] = match
  const ms = Date.parse(`${day}T${clock}Z`)
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== day) return undefined
  return time ? `${day}T${clock}` : day
}

export const toDays = (range: DateRange | DayRange | null | undefined, withTime?: boolean): DayRange => ({
  from: toWall(range?.from, withTime ? 'start' : undefined),
  to: toWall(range?.to, withTime ? 'end' : undefined),
})

export function toDate(wall: string | undefined): Date | undefined {
  if (!wall) return undefined
  const date = dayToDate(wall)
  if (timeOf(wall)) {
    const [h, m] = timeOf(wall).split(':').map(Number)
    date.setHours(h, m)
  }
  return date
}

export const sameRange = (a: DayRange, b: DayRange): boolean => a.from === b.from && a.to === b.to

/**
 * A click on a day. The first starts a period, the second closes it, whichever comes first in the
 * calendar; the same day twice is one day. The hours already chosen stay, unless they would leave
 * nothing between them: then it is the whole day.
 */
export function pickDay(draft: RangeDraft, day: string, withTime?: boolean): RangeDraft {
  const [first, last] = !draft.picking || !draft.from ? [day, day] : [dayOf(draft.from), day].sort()
  const picking = !draft.picking
  if (!withTime) return { from: first, to: picking ? undefined : last, picking }
  const range = {
    from: `${first}T${(draft.from && timeOf(draft.from)) || DAY_START}`,
    to: `${last}T${(draft.to && timeOf(draft.to)) || DAY_END}`,
  }
  if (!picking && range.from >= range.to)
    return { from: `${first}T${DAY_START}`, to: `${last}T${DAY_END}`, picking }
  return { ...range, picking }
}

/** How far the last day may be from the first: with time, 7 days run from Monday 10:00 to the next Monday 10:00. */
const reach = ({ maxDays, withTime }: RangeLimits) =>
  maxDays === undefined ? undefined : withTime ? maxDays : maxDays - 1

/** Days that cannot be clicked now. */
export function disabledDays(draft: RangeDraft, limits: RangeLimits): Array<{ before: Date } | { after: Date }> {
  const far = reach(limits)
  const pivot = draft.picking && far !== undefined && draft.from ? dayOf(draft.from) : undefined
  const before = [limits.min, pivot && addDays(pivot, -(far ?? 0))].filter(d => d !== undefined).sort().pop()
  const after = [limits.max, pivot && addDays(pivot, far ?? 0)].filter(d => d !== undefined).sort()[0]
  return [...(before ? [{ before: dayToDate(before) }] : []), ...(after ? [{ after: dayToDate(after) }] : [])]
}

/** Why a period cannot be applied. */
export function rangeProblem({ from, to }: DayRange, limits: RangeLimits): 'order' | 'tooLong' | 'outside' | undefined {
  if ((from && limits.min && dayOf(from) < limits.min) || (to && limits.max && dayOf(to) > limits.max))
    return 'outside'
  if (!from || !to) {
    // an open end reaches past any limit
    if (limits.maxDays !== undefined || (!from && limits.min) || (!to && limits.max)) return 'outside'
    return undefined
  }
  if (from > to || (limits.withTime && from === to)) return 'order'
  const far = reach(limits)
  return far !== undefined && utc(to) - utc(from) > far * DAY_MS ? 'tooLong' : undefined
}

/** The period of a preset, now. */
export function resolvePreset(
  preset: DateRangePresetId | DateRangePreset,
  timeZone: string,
  withTime?: boolean
): RangeDraft {
  if (preset === 'allTime') return {}
  if (typeof preset === 'string') return toDays(presetRange(preset, timeZone), withTime)
  const { value } = preset
  if (typeof value === 'function') return toDays(value(todayIn(timeZone)), withTime)
  const days = toDays(value, withTime)
  const isDates = value.from instanceof Date || value.to instanceof Date
  return isDates ? { ...days, dates: value as DateRange } : days
}

const monthStart = (day: string, n = 0) => {
  const d = dayToDate(day)
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}

/** First month on screen: the period's end sits in the last one, so what came before it shows too. */
export function firstMonth(range: DayRange, today: string, months: number, min?: string): Date {
  const month = monthStart(range.to ?? range.from ?? today, 1 - months)
  if (!min || range.to || range.from) return month
  const earliest = monthStart(min)
  return month < earliest ? earliest : month
}
