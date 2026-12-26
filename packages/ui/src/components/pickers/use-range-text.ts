'use client'

/** Texts of a period picker: the period itself and the line that says what to do next. Internal. */
import { useTelamonjsT } from '../../i18n/use-t'
import { useFormat } from '../../i18n/use-format'
import { dayOf, rangeProblem, timeOf, type DayRange, type RangeDraft, type RangeLimits } from './day-range'

/** Period text: "12/01/2026", "12/01/2026 - 12/05/2026", "since 12/01/2026". Empty without dates. */
export function useRangeText(): (range: DayRange) => string {
  const t = useTelamonjsT()
  const { civilDate } = useFormat()
  const point = (wall: string) => `${civilDate(dayOf(wall))} ${timeOf(wall)}`.trim()
  return ({ from, to }) => {
    if (from && to) return from === to ? point(from) : `${point(from)} - ${point(to)}`
    if (from) return t('list.filterSince', { date: point(from) })
    return to ? t('list.filterUntil', { date: point(to) }) : ''
  }
}

/** What to do next, or what is wrong with the period; `undefined` when it is complete. */
export function useRangeHint(): (draft: RangeDraft, limits: RangeLimits) => string | undefined {
  const t = useTelamonjsT()
  return (draft, limits) => {
    const { maxDays } = limits
    if (draft.picking)
      return maxDays === undefined
        ? t('pickers.pickLastDay')
        : t('pickers.pickLastDayMax', { count: maxDays })
    if (!draft.from && !draft.to) return t('pickers.pickFirstDay')
    const problem = rangeProblem(draft, limits)
    if (problem === 'order') return t('pickers.endBeforeStart')
    if (problem === 'tooLong') return t('pickers.maxDays', { count: maxDays ?? 0 })
    if (problem === 'outside') return t('pickers.outsideLimits')
    return undefined
  }
}
