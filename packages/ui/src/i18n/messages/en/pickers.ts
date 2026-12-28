import type { MessagesShape } from '../shape'
import type { pickers as base } from '../pt-BR/pickers'

export const pickers = {
  last7Days: 'Last 7 days',
  last30Days: 'Last 30 days',
  thisMonth: 'This month',
  lastMonth: 'Last month',
  last3Months: 'Last 3 months',
  prevMonth: 'Previous month',
  nextMonth: 'Next month',
  prevYear: 'Previous year',
  nextYear: 'Next year',
  selectTitle: 'Select',
  timeLabel: 'Time',
  start: 'Start',
  end: 'End',
  now: 'Now',
  periods: 'Periods',
  allTime: 'All time',
  pickFirstDay: 'Choose the first day',
  pickLastDay: 'Now choose the last day',
  pickLastDayMax: 'Now choose the last day ({count, plural, one {at most # day} other {at most # days}})',
  maxDays: '{count, plural, one {The period can have at most # day} other {The period can have at most # days}}',
  endBeforeStart: 'The end must be after the start',
  outsideLimits: 'The period has days that cannot be chosen',
  todayDay: 'Today, {day}',
  selectedDay: '{day}, selected',
} satisfies MessagesShape<typeof base>
