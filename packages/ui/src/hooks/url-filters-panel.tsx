'use client'

/** Controls of the `useUrlFilters` panel. Internal — not exported from the barrel. */
import { useCallback, useMemo, useState } from 'react'
import { useLocale } from 'next-intl'
import { resolveLabel, useTelamonjsT, useText } from '../i18n/use-t'
import {
  RichSelector,
  type RichSelectorItem,
  type RichSelectorLoadContext,
} from '../components/selectors/RichSelector'
import { DateRangePicker, type DateRangePreset } from '../components/forms/DateRangePicker'
import { Input } from '../ui/input'
import {
  dateFromIso,
  isoFromDate,
  presetRange,
  type UrlFilterDatePreset,
  type UrlFilterOptionsDef,
} from './url-filters'

export function OptionsFilter({
  def,
  label,
  value,
  parent,
  selectedItem,
  openOnHover,
  onChange,
}: {
  def: UrlFilterOptionsDef
  openOnHover: boolean
  label: string
  value: string | null
  parent: string | null
  selectedItem?: RichSelectorItem<string>
  onChange: (value: string | null) => void
}) {
  const t = useTelamonjsT()
  const text = useText()
  const locale = useLocale()
  const missingParent = Boolean(def.requireParent && !parent)
  const all = text(def.allLabel) ?? t('list.all')
  const common = {
    icon: def.icon,
    labels: {
      placeholder: missingParent ? (text(def.parentPlaceholder) ?? all) : all,
      none: all,
      clear: all,
      search: text(def.searchPlaceholder) ?? t('list.search'),
      empty: text(def.emptyLabel) ?? t('list.noResults'),
    },
    // With a default and nothing to write instead, clearing would just bring it back
    clearable: !def.defaultValue || def.noDefaultValue !== undefined,
    disabled: missingParent,
    // Default off: inside the Filters popover, hover-open pops a selector up as the cursor crosses it
    openOnHover,
    renderItem: def.renderItem,
    renderValue: valueWithTitle,
    'aria-label': label,
    className: 'h-9 text-sm',
    value,
    onChange: (v: string | null) => onChange(v),
  }
  const { options, load } = def
  const items = useMemo(
    () => options?.map(o => ({ value: o.value, label: text(o.label) ?? '' })),
    [options, text]
  )
  const loadItems = useCallback(
    async (search: string, { selected, signal }: RichSelectorLoadContext<string>) =>
      load ? (await load(search, { parent, selected, signal })).map(i => resolveLabel(text, i)) : [],
    [load, parent, text]
  )
  if (items) return <RichSelector<string> {...common} items={items} />
  return (
    <RichSelector<string>
      {...common}
      load={loadItems}
      queryKey={[...(def.queryKey ?? []), parent, locale]}
      lazy
      selectedItems={selectedItem ? [selectedItem] : undefined}
    />
  )
}

/** The trigger already truncates; `title` gives the full name back on hover. */
function valueWithTitle(items: RichSelectorItem<string>[]) {
  return items.map(i => (
    <span
      key={i.value}
      title={typeof i.description === 'string' ? `${i.label} · ${i.description}` : i.label}
    >
      {i.label}
      {i.description && <span className='ml-2 text-xs text-muted-foreground'>{i.description}</span>}
    </span>
  ))
}

const PRESET_LABEL = {
  today: 'common.today',
  yesterday: 'common.yesterday',
  last7Days: 'pickers.last7Days',
  last30Days: 'pickers.last30Days',
  thisMonth: 'pickers.thisMonth',
  lastMonth: 'pickers.lastMonth',
  last3Months: 'pickers.last3Months',
} as const satisfies Record<UrlFilterDatePreset, string>

export function DateRangeFilter({
  from,
  to,
  presets,
  isDefault,
  timeZone,
  onChange,
}: {
  from: string
  to: string
  /** Shortcuts in the user's time zone; undefined keeps the picker's own list */
  presets?: readonly UrlFilterDatePreset[]
  /** The default period is on: clearing it changes nothing in the URL */
  isDefault: boolean
  timeZone: string
  onChange: (from: string | null, to: string | null) => void
}) {
  const t = useTelamonjsT()
  // Computed on each render (cheap): "today" follows the clock while the page stays open
  const pickerPresets: DateRangePreset[] | undefined = presets?.map(p => {
    const r = presetRange(p, timeZone)
    return { label: t(PRESET_LABEL[p]), value: { from: dateFromIso(r.from), to: dateFromIso(r.to) } }
  })
  const [cleared, setCleared] = useState(0)
  // Same object while the URL does not change: the picker resets its draft on a new `value`.
  // Clearing the default is not a change there, so it asks for the reset itself (`cleared`).
  const range = useMemo(
    () => (from || to ? { from: dateFromIso(from), to: dateFromIso(to) } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    [from, to, cleared]
  )
  return (
    <DateRangePicker
      className='w-full min-w-0'
      placeholder={t('list.filterAnyDate')}
      presets={pickerPresets}
      value={range}
      onChange={r => {
        if (isDefault && !r.from && !r.to) setCleared(n => n + 1)
        onChange(isoFromDate(r.from), isoFromDate(r.to))
      }}
    />
  )
}

/** Commits on Enter or blur: writing the URL on every key would refetch on every key. */
export function TextFilter({
  id,
  placeholder,
  value,
  onCommit,
}: {
  id: string
  placeholder?: string
  value: string
  onCommit: (value: string | null) => void
}) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setDraft(value)
  }
  const commit = () => {
    if (draft.trim() !== value) onCommit(draft)
  }
  return (
    <Input
      id={id}
      className='h-9 text-sm'
      placeholder={placeholder}
      value={draft}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') commit()
      }}
    />
  )
}
