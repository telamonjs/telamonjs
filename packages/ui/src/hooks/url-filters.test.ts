import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  chipText,
  dateFromIso,
  dependentsOf,
  filterApiKey,
  filterParams,
  isDefaultValue,
  isoFromDate,
  paramsOnArrival,
  paramsOnChange,
  paramsOnClear,
  paramsOnRemove,
  parentValue,
  presetRange,
  readUrlFilters,
  todayIn,
  zonedDayEnd,
  zonedDayStart,
  type ActiveUrlFilter,
  type ChipTextDeps,
  type UrlFilterDef,
} from './url-filters'
import { msg } from '../i18n/msg'

const load = async () => []
const STATUS: UrlFilterDef = {
  kind: 'options',
  param: 'status',
  label: 'Status',
  options: [
    { value: 'OPEN', label: 'Open' },
    { value: 'CLOSED', label: 'Closed' },
  ],
}
const VIEW: UrlFilterDef = {
  kind: 'options',
  param: 'vis',
  apiKey: 'view',
  label: 'View',
  defaultValue: 'open',
  noDefaultValue: 'all',
  options: [
    { value: 'open', label: 'Open ones' },
    { value: 'all', label: 'All' },
  ],
}
const STATE: UrlFilterDef = { kind: 'options', param: 'state', label: 'State', load, queryKey: ['states'] }
const CITY: UrlFilterDef = {
  kind: 'options',
  param: 'city',
  apiKey: 'cityId',
  label: 'City',
  load,
  queryKey: ['cities'],
  dependsOn: 'state',
}
const PERIOD: UrlFilterDef = { kind: 'dateRange', param: 'period', label: 'Period' }
const DUE: UrlFilterDef = {
  kind: 'dateRange',
  param: 'due',
  label: 'Due',
  fromParam: 'dueDe',
  toParam: 'dueAte',
  apiFrom: 'dueFrom',
  apiTo: 'dueTo',
}
const NUMBER: UrlFilterDef = { kind: 'text', param: 'num', apiKey: 'number', label: 'Number' }
const DEFS = [STATUS, VIEW, STATE, CITY, PERIOD, DUE, NUMBER]

const PROJECT: UrlFilterDef = { kind: 'options', param: 'projectId', label: 'Project', load, queryKey: ['p'] }
const GOAL: UrlFilterDef = { kind: 'options', param: 'goal', label: 'Goal', load, queryKey: ['g'], dependsOn: 'projectId' }
const PLAN: UrlFilterDef[] = [
  PROJECT,
  GOAL,
  { kind: 'options', param: 'step', label: 'Step', load, queryKey: ['s'], dependsOn: 'goal' },
  { kind: 'options', param: 'indicator', label: 'Indicator', load, queryKey: ['i'], dependsOn: 'step' },
  { kind: 'options', param: 'family', label: 'Family', load, queryKey: ['f'], dependsOn: 'projectId' },
]

const read = (q: Record<string, string>) => readUrlFilters(DEFS, p => q[p] ?? null)

describe('readUrlFilters', () => {
  it('with an empty URL only the default applies (and is active, so it shows as a chip)', () => {
    const { values, active } = read({})
    expect(values).toEqual({ view: 'open' })
    expect(active.map(a => a.def.param)).toEqual(['vis'])
  })

  it('a range with only the end goes to the `To` API key', () => {
    expect(read({ periodTo: '2026-03-01' }).values).toEqual({ view: 'open', periodTo: '2026-03-01' })
  })

  it('a local option outside the list and a malformed date are ignored', () => {
    expect(read({ status: 'HACK', periodFrom: '01/02/2026' }).values).toEqual({ view: 'open' })
  })

  it('a remote value is kept as is (its label is resolved later)', () => {
    expect(read({ state: 'anything' }).values).toEqual({ view: 'open', state: 'anything' })
  })

  it('reads every kind and sends it under its apiKey', () => {
    const { values, active } = read({
      status: 'OPEN',
      vis: 'all',
      state: 'RN',
      city: 'c1',
      periodFrom: '2026-02-01',
      dueAte: '2026-03-10',
      num: ' 12 ',
    })
    expect(values).toEqual({
      status: 'OPEN',
      view: 'all',
      state: 'RN',
      cityId: 'c1',
      periodFrom: '2026-02-01',
      dueTo: '2026-03-10',
      number: '12',
    })
    expect(active).toHaveLength(7)
    expect(active.find(a => a.def === PERIOD)).toEqual({ def: PERIOD, value: '2026-02-01', to: '' })
  })

  it('the default value in the URL counts as the default', () => {
    expect(read({ vis: 'open' }).values).toEqual({ view: 'open' })
  })

  it('unique params: a list does not see the param of another list', () => {
    expect(readUrlFilters([STATUS], p => ({ otherStatus: 'OPEN' })[p] ?? null).values).toEqual({})
  })
})

describe('dateRange with a default period', () => {
  const PERIOD: UrlFilterDef = { kind: 'dateRange', param: 'due', label: 'Due', defaultValue: 'last7Days' }
  const read = (params: Record<string, string>) => readUrlFilters([PERIOD], p => params[p] ?? null, 'America/Sao_Paulo')
  beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-03-10T01:00:00Z') })) // still the 9th there
  afterEach(() => void vi.useRealTimers())

  it('applies with nothing in the URL, computed when it is read, and shows as the default', () => {
    const { values, active } = read({})
    expect(values).toEqual({ dueFrom: '2026-03-03', dueTo: '2026-03-09' })
    expect(isDefaultValue(active[0], 'America/Sao_Paulo')).toBe(true)
    vi.setSystemTime(new Date('2026-03-11T12:00:00Z'))
    expect(read({}).values).toEqual({ dueFrom: '2026-03-05', dueTo: '2026-03-11' })
  })

  it('gives way to what the URL has, one end included, but not to a malformed date', () => {
    expect(read({ dueFrom: '2026-01-01' }).values).toEqual({ dueFrom: '2026-01-01' })
    expect(isDefaultValue(read({ dueFrom: '2026-01-01' }).active[0], 'America/Sao_Paulo')).toBe(false)
    expect(read({ dueFrom: 'soon' }).values).toEqual({ dueFrom: '2026-03-03', dueTo: '2026-03-09' })
  })

  it('choosing it, removing it and clearing leave the URL without the params', () => {
    const none = { dueFrom: null, dueTo: null }
    expect(paramsOnChange([PERIOD], PERIOD, '2026-03-03', '2026-03-09', 'America/Sao_Paulo')).toEqual(none)
    expect(paramsOnRemove([PERIOD], read({}).active[0])).toEqual(none)
    expect(paramsOnClear([PERIOD])).toEqual(none)
    expect(paramsOnChange([PERIOD], PERIOD, '2026-03-01', '2026-03-09', 'America/Sao_Paulo')).toEqual({
      dueFrom: '2026-03-01',
      dueTo: '2026-03-09',
    })
  })
})

describe('dateRange: all time over a default, and a default only for who arrives unfiltered', () => {
  const base: UrlFilterDef = { kind: 'dateRange', param: 'when', label: 'When', defaultValue: 'today' }
  const withAll: UrlFilterDef = { ...base, presets: ['today', 'allTime'] }
  const arriving: UrlFilterDef = { ...withAll, defaultOnlyUnfiltered: ['help'] }
  const read = (def: UrlFilterDef, query: Record<string, string>) =>
    readUrlFilters([def], p => query[p] ?? null, 'UTC', Object.keys(query))
  const arrival = (query: Record<string, string>) =>
    paramsOnArrival([arriving], p => query[p] ?? null, Object.keys(query))
  const today = todayIn('UTC')
  const TODAY = { whenFrom: today, whenTo: today }

  it('a plain default ignores `param`, and nothing of it is written or cleared', () => {
    expect(read(base, { when: 'allTime', view: '1' }).values).toEqual(TODAY)
    expect(paramsOnClear([base])).toEqual({ whenFrom: null, whenTo: null })
    expect(paramsOnArrival([base, withAll], () => null, [])).toBeNull()
  })

  it('all time chosen on purpose is in the URL; clearing goes back to the default', () => {
    expect(paramsOnChange([withAll], withAll, null, null)).toEqual({ whenFrom: null, whenTo: null, when: 'allTime' })
    const { values, active } = read(withAll, { when: 'allTime' })
    expect(values).toEqual({})
    expect(active).toEqual([{ def: withAll, value: '', to: '', allTime: true }])
    expect(paramsOnRemove([withAll], active[0])).toEqual({ whenFrom: null, whenTo: null, when: null })
    expect(paramsOnChange([withAll], withAll, '2026-01-01', '2026-01-02')).toEqual({
      when: null, whenFrom: '2026-01-01', whenTo: '2026-01-02',
    })
  })

  it.each([
    ['nothing', {}, TODAY, { when: 'today' }],
    ['the tab, the sort, the page', { tab: 'a', sortBy: 'x', sortOrder: 'asc', page: '2' }, TODAY, { when: 'today' }],
    ['a neutral param of the app', { help: 'x' }, TODAY, { when: 'today' }],
    ['a record', { view: '1' }, {}, { when: 'allTime' }],
    ['a search', { search: 'ana' }, {}, { when: 'allTime' }],
    ['a decided period and another filter', { when: 'today', status: 'X' }, TODAY, null],
    ['dates and another filter', { whenFrom: '2026-01-01', status: 'X' }, { whenFrom: '2026-01-01' }, null],
    ['a name that is not one', { when: 'xx' }, TODAY, { when: 'today' }],
  ])('arriving with %s', (_, query, values, written) => {
    expect(read(arriving, query as Record<string, string>).values).toEqual(values)
    expect(arrival(query as Record<string, string>)).toEqual(written)
  })

  it('clearing asks for the default by name, so a search still there does not turn it off', () => {
    expect(paramsOnClear([arriving])).toEqual({ whenFrom: null, whenTo: null, when: 'today' })
  })

  it('a period over maxDays in the URL is ignored, not cut', () => {
    const week: UrlFilterDef = { kind: 'dateRange', param: 'when', label: 'When', maxDays: 7 }
    expect(read(week, { whenFrom: '2026-01-01', whenTo: '2026-01-07' }).values).toEqual({ whenFrom: '2026-01-01', whenTo: '2026-01-07' })
    expect(read(week, { whenFrom: '2026-01-01', whenTo: '2026-01-08' }).values).toEqual({})
    expect(read(week, { whenFrom: '2026-01-01' }).values).toEqual({})
  })
})

describe('chipText', () => {
  const deps = (over: Partial<ChipTextDeps> = {}): ChipTextDeps => ({
    label: 'L',
    text: v => (typeof v === 'string' ? v : `t:${v.key}`),
    formatDate: iso => iso.split('-').reverse().join('/'),
    since: d => `since ${d}`,
    until: d => `until ${d}`,
    allTime: 'all time',
    ...over,
  })
  const chip = (a: ActiveUrlFilter, over?: Partial<ChipTextDeps>) => chipText(a, deps(over))

  it('builds the text of each kind', () => {
    expect(chip({ def: STATUS, value: 'OPEN' }, { label: 'Status' })).toBe('Status: Open')
    expect(chip({ def: STATUS, value: 'OTHER' }, { label: 'Status' })).toBe('Status: OTHER')
    expect(chip({ def: STATE, value: 'RN' }, { label: 'State', remoteLabel: 'Rio Grande do Norte' })).toBe(
      'State: Rio Grande do Norte'
    )
    expect(chip({ def: STATE, value: 'RN' }, { label: 'State' })).toBe('State: …')
    expect(chip({ def: PERIOD, value: '2026-02-01', to: '2026-02-10' }, { label: 'Period' })).toBe(
      'Period: 01/02/2026 – 10/02/2026'
    )
    expect(chip({ def: PERIOD, value: '2026-02-01', to: '' }, { label: 'Period' })).toBe('Period: since 01/02/2026')
    expect(chip({ def: PERIOD, value: '', to: '2026-02-10' }, { label: 'Period' })).toBe('Period: until 10/02/2026')
    expect(chip({ def: NUMBER, value: '12' }, { label: 'Number' })).toBe('Number: 12')
  })

  it('resolves an I18nText option label', () => {
    const def: UrlFilterDef = { ...STATUS, options: [{ value: 'OPEN', label: msg('app.open') }] }
    expect(chip({ def, value: 'OPEN' })).toBe('L: t:app.open')
  })
})

describe('what to write', () => {
  it('empty and the default itself remove the param', () => {
    expect(paramsOnChange(DEFS, STATUS, 'CLOSED')).toEqual({ status: 'CLOSED' })
    expect(paramsOnChange(DEFS, STATUS, '')).toEqual({ status: null })
    expect(paramsOnChange(DEFS, VIEW, 'open')).toEqual({ vis: null })
    expect(paramsOnChange(DEFS, NUMBER, '  ')).toEqual({ num: null })
  })

  it('changing the state clears the city', () => {
    expect(paramsOnChange(DEFS, STATE, 'PB')).toEqual({ city: null, state: 'PB' })
  })

  it('cascade: changing or removing the project clears goal, step and indicator; the goal clears only those below', () => {
    expect(paramsOnChange(PLAN, PROJECT, 'p2')).toEqual({
      goal: null,
      step: null,
      indicator: null,
      family: null,
      projectId: 'p2',
    })
    expect(paramsOnRemove(PLAN, { def: PROJECT, value: 'p1' })).toEqual({
      goal: null,
      step: null,
      indicator: null,
      family: null,
      projectId: null,
    })
    expect(paramsOnChange(PLAN, GOAL, 'm2')).toEqual({ step: null, indicator: null, goal: 'm2' })
    expect(dependentsOf(PLAN, 'indicator')).toEqual([])
  })

  it('parent value: the panel one, else the one the scope fixes; no parent is null', () => {
    const active = [{ def: PROJECT, value: 'p1' }]
    expect(parentValue(GOAL, active)).toBe('p1')
    expect(parentValue(GOAL, [], { projectId: 'p9' })).toBe('p9')
    expect(parentValue(GOAL, active, { projectId: 'p9' })).toBe('p1')
    expect(parentValue(GOAL, [], { projectId: '' })).toBeNull()
    expect(parentValue(GOAL, [], { projectId: 7 })).toBeNull()
    expect(parentValue(GOAL, [])).toBeNull()
    expect(parentValue(PROJECT, active)).toBeNull()
    expect(parentValue(PERIOD, active)).toBeNull()
  })

  it('a date range writes both params, under custom URL keys too', () => {
    expect(paramsOnChange(DEFS, PERIOD, '2026-01-01', null)).toEqual({ periodFrom: '2026-01-01', periodTo: null })
    expect(paramsOnChange(DEFS, PERIOD, null)).toEqual({ periodFrom: null, periodTo: null })
    expect(paramsOnChange(DEFS, DUE, null, '2026-01-02')).toEqual({ dueDe: null, dueAte: '2026-01-02' })
  })

  it('removing the default chip writes noDefaultValue; anything else leaves', () => {
    expect(paramsOnRemove(DEFS, { def: VIEW, value: 'open' })).toEqual({ vis: 'all' })
    expect(paramsOnRemove(DEFS, { def: VIEW, value: 'all' })).toEqual({ vis: null })
    const noAlternative: UrlFilterDef = { ...VIEW, noDefaultValue: undefined }
    expect(paramsOnRemove(DEFS, { def: noAlternative, value: 'open' })).toEqual({ vis: null })
    expect(paramsOnRemove(DEFS, { def: PERIOD, value: '2026-01-01' })).toEqual({ periodFrom: null, periodTo: null })
  })

  it('clear resets every param at once', () => {
    expect(paramsOnClear([STATUS, PERIOD, DUE])).toEqual({
      status: null,
      periodFrom: null,
      periodTo: null,
      dueDe: null,
      dueAte: null,
    })
    expect(filterParams(NUMBER)).toEqual(['num'])
    expect(filterApiKey(STATE)).toBe('state')
    expect(filterApiKey(CITY)).toBe('cityId')
  })
})

describe('dates', () => {
  it('round-trips between a local Date and YYYY-MM-DD', () => {
    expect(isoFromDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
    expect(isoFromDate(undefined)).toBeNull()
    expect(dateFromIso('2026-01-05')?.getDate()).toBe(5)
    expect(dateFromIso(undefined)).toBeUndefined()
  })
})

describe('dateRange in the user time zone', () => {
  const PERIOD: UrlFilterDef = { kind: 'dateRange', param: 'due', label: 'Due', apiValue: 'instant' }
  const url = (q: Record<string, string>) => (k: string) => q[k] ?? null

  it("apiValue 'instant' sends the start and the end of the days in the time zone", () => {
    const { values } = readUrlFilters([PERIOD], url({ dueFrom: '2026-03-01', dueTo: '2026-03-31' }), 'America/Sao_Paulo')
    expect(values).toEqual({ dueFrom: '2026-03-01T03:00:00.000Z', dueTo: '2026-04-01T02:59:59.999Z' })
    expect(readUrlFilters([PERIOD], url({ dueFrom: '2026-07-01' }), 'Europe/Berlin').values).toEqual({
      dueFrom: '2026-06-30T22:00:00.000Z',
    })
  })

  it("apiValue 'utcDay' sends the whole UTC days, whatever the time zone", () => {
    const def: UrlFilterDef = { ...PERIOD, apiValue: 'utcDay' }
    for (const tz of ['America/Sao_Paulo', 'Asia/Tokyo'])
      expect(readUrlFilters([def], url({ dueFrom: '2026-03-01', dueTo: '2026-03-31' }), tz).values).toEqual({
        dueFrom: '2026-03-01T00:00:00.000Z',
        dueTo: '2026-03-31T23:59:59.999Z',
      })
  })

  it('handles a day with a DST change', () => {
    // New York springs forward on 2026-03-08: the day has 23 hours
    expect(zonedDayStart('2026-03-08', 'America/New_York')).toBe('2026-03-08T05:00:00.000Z')
    expect(zonedDayEnd('2026-03-08', 'America/New_York')).toBe('2026-03-09T03:59:59.999Z')
  })

  it("the default stays the URL's YYYY-MM-DD", () => {
    const def: UrlFilterDef = { ...PERIOD, apiValue: undefined }
    expect(readUrlFilters([def], url({ dueFrom: '2026-03-01' }), 'Asia/Tokyo').values).toEqual({ dueFrom: '2026-03-01' })
  })

  it("presets are computed from the time zone's today", () => {
    const now = new Date('2026-03-01T02:00:00Z') // still Feb 28 in Sao Paulo
    const tz = 'America/Sao_Paulo'
    expect(todayIn(tz, now)).toBe('2026-02-28')
    expect(todayIn('UTC', now)).toBe('2026-03-01')
    expect(presetRange('today', tz, now)).toEqual({ from: '2026-02-28', to: '2026-02-28' })
    expect(presetRange('yesterday', tz, now)).toEqual({ from: '2026-02-27', to: '2026-02-27' })
    expect(presetRange('last7Days', tz, now)).toEqual({ from: '2026-02-22', to: '2026-02-28' })
    expect(presetRange('last30Days', tz, now)).toEqual({ from: '2026-01-30', to: '2026-02-28' })
    expect(presetRange('thisMonth', tz, now)).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(presetRange('lastMonth', tz, now)).toEqual({ from: '2026-01-01', to: '2026-01-31' })
    expect(presetRange('last3Months', tz, now)).toEqual({ from: '2025-11-28', to: '2026-02-28' })
    expect(presetRange('last3Months', 'UTC', new Date('2026-05-31T12:00:00Z'))).toEqual({ from: '2026-02-28', to: '2026-05-31' })
    expect(presetRange('lastMonth', 'UTC', new Date('2026-01-15T12:00:00Z'))).toEqual({ from: '2025-12-01', to: '2025-12-31' })
  })
})
