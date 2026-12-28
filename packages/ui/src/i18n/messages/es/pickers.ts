import type { MessagesShape } from '../shape'
import type { pickers as base } from '../pt-BR/pickers'

export const pickers = {
  last7Days: 'Últimos 7 días',
  last30Days: 'Últimos 30 días',
  thisMonth: 'Este mes',
  lastMonth: 'Mes pasado',
  last3Months: 'Últimos 3 meses',
  prevMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  prevYear: 'Año anterior',
  nextYear: 'Año siguiente',
  selectTitle: 'Seleccionar',
  timeLabel: 'Hora',
  start: 'Inicio',
  end: 'Fin',
  now: 'Ahora',
  periods: 'Períodos',
  allTime: 'Todo el período',
  pickFirstDay: 'Elija el primer día',
  pickLastDay: 'Ahora elija el último día',
  pickLastDayMax: 'Ahora elija el último día ({count, plural, one {como máximo # día} other {como máximo # días}})',
  maxDays: '{count, plural, one {El período puede tener como máximo # día} other {El período puede tener como máximo # días}}',
  endBeforeStart: 'El fin debe ser posterior al inicio',
  outsideLimits: 'El período tiene días que no se pueden elegir',
  todayDay: 'Hoy, {day}',
  selectedDay: '{day}, seleccionado',
} satisfies MessagesShape<typeof base>
