'use client'

/* eslint-disable react-refresh/only-export-components -- compound component: Object.assign(Root, { ...parts }) is the public shape */
import * as React from 'react'
import {
  Search,
  RefreshCw,
  Calendar,
  Maximize2,
  Minimize2,
  Plus,
  Filter,
} from 'lucide-react'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../ui/select'
import { Skeleton } from '../../ui/skeleton'
import { cn } from '../../utils'
import { observeFit } from '../../utils/observe-fit'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import type { I18nText } from '../../i18n/msg'
import { useFormat } from '../../i18n/use-format'
import type {
  DateRange,
  DateRangeLabels,
} from '../pickers/DateRangePickerDialog'
import { Popover, PopoverTrigger, PopoverContent } from '../../ui/popover'
import { useUrlSync } from '../../hooks/useUrlSync'
import { useDebounce } from '../../hooks/use-debounce'
import { PAGE_CHROME } from '../../layouts/shell/page-chrome'
import { TabToolbarFilterSelect } from './FilterSelect'

export type { FilterSelectOption } from './FilterSelect'

// ============================================================================
// TYPES
// ============================================================================

export interface SelectOption {
  value: string
  label: string
}

export interface PeriodOption {
  value: string
  label: string
}

export interface StatPill {
  key: string
  label: string
  /** A number is formatted for the locale; a text (`'2 h 08 min'`) is shown as is. Empty or null: the pill is skipped. */
  value: number | string
  /** Tooltip of the pill, e.g. what the value means or since when. */
  title?: string
  icon: React.ComponentType<{ className?: string }>
  color: string
}

// ============================================================================
// ROOT
// ============================================================================

/**
 * What `collapse='auto'` does, in order, while the row still does not fit:
 * `'filters'` moves `TabToolbar.Secondary` into a "Filters (n)" popover,
 * `'actions'` is the page's turn (a `ListPage` moves its counter, Export and
 * Refresh into a "⋯" menu), `'status'` turns `TabToolbar.FilterButtons` into a
 * dropdown, and `'wrap'` lets the row break onto a second line.
 */
const COLLAPSE_STAGES = ['filters', 'actions', 'status', 'wrap'] as const
/** `actionsFirst` */
const ACTIONS_FIRST = ['actions', 'filters', 'status', 'wrap'] as const satisfies readonly TabToolbarCollapseStage[]
export type TabToolbarCollapseStage = (typeof COLLAPSE_STAGES)[number]

/** How far the row collapsed: 0 none, else 1 + the index in its stages (`status` has the same one in both orders) */
const CollapseLevel = React.createContext(0)
const STATUS_LEVEL = COLLAPSE_STAGES.indexOf('status') + 1

function TabToolbarRoot({
  children,
  className,
  collapse,
  actionsFirst = false,
  onCollapsedChange,
}: {
  children: React.ReactNode
  className?: string
  /**
   * `'auto'`: when the row does not fit (at any width, measured), it collapses
   * in stages until it does: `Secondary` children into one "Filters (n)"
   * popover, then the status `FilterButtons` into a dropdown, then the row
   * wraps. Children never shrink below their content. Without it the row scrolls.
   */
  collapse?: 'auto'
  /**
   * `'actions'` before `'filters'`: the page's own actions leave the row before the
   * `Secondary` controls do. Default: `false`.
   */
  actionsFirst?: boolean
  /**
   * Told when `collapse='auto'` changes stage (to move controls of your own):
   * `stage` is the deepest one applied, `null` when the row is whole again.
   */
  onCollapsedChange?: (collapsed: boolean, stage: TabToolbarCollapseStage | null) => void
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const stages: readonly TabToolbarCollapseStage[] = actionsFirst ? ACTIONS_FIRST : COLLAPSE_STAGES
  // Told in the same layout pass as the level change, so a parent that moves its
  // own controls at a stage (ListPage's actions) re-renders before the next measure
  const level = useCollapse(ref, collapse === 'auto', next =>
    onCollapsedChange?.(next > 0, next > 0 ? stages[next - 1] : null)
  )
  const stage = level > 0 ? stages[level - 1] : null
  const collapsed = level > stages.indexOf('filters')
  const items = collapsed ? flattenFragments(children) : []
  const secondary = items.filter(isSecondary)
  const content =
    collapsed && secondary.length > 0 ? (
      <>
        {items.map(child =>
          child === secondary[0] ? (
            <SecondaryPopover key='telamonjs-secondary' items={secondary} />
          ) : isSecondary(child) ? null : (
            child
          )
        )}
      </>
    ) : (
      children
    )
  return (
    <CollapseLevel.Provider value={level}>
      <div
        ref={ref}
        data-slot='page-toolbar'
        data-collapsed={stage ?? undefined}
        className={cn(
          'grid grid-cols-2 gap-2 px-4 py-2 border-b bg-background',
          PAGE_CHROME,
          'lg:flex lg:items-center lg:flex-nowrap lg:overflow-x-auto',
          '[&>*]:min-w-0',
          // measured: a child keeps its content width, the stages make room
          collapse === 'auto' && 'lg:[&>*]:shrink-0',
          stage === 'wrap' && 'lg:flex-wrap lg:overflow-x-visible',
          className
        )}
      >
        {content}
      </div>
    </CollapseLevel.Provider>
  )
}

/**
 * How far the row is collapsed (0: whole). It goes one stage further while its
 * content is wider than the box, and one back once the box is as wide as the
 * content was at that stage. Measured after every render and whenever the
 * content changes, so what comes later (counts that load, a header action
 * portaled into the row) collapses it too.
 */
function useCollapse(
  ref: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
  onChange: (level: number) => void
): number {
  const [level, setLevel] = React.useState(0)
  const current = React.useRef(0)
  // needed[l]: the width the row took at level l, when it stopped fitting
  const needed = React.useRef<number[]>([])
  const measure = React.useRef(() => {})
  React.useLayoutEffect(() => {
    measure.current = () => {
      const el = ref.current
      if (!enabled || !el) return
      const at = current.current
      let next = at
      if (at < COLLAPSE_STAGES.length && el.scrollWidth > el.clientWidth + 1) {
        needed.current[at] = el.scrollWidth
        next = at + 1
      } else if (at > 0 && el.clientWidth >= (needed.current[at - 1] ?? Infinity)) {
        next = at - 1
      }
      if (next === at) return
      current.current = next
      setLevel(next)
      onChange(next)
    }
    measure.current()
  })
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!enabled || !el) return
    return observeFit(el, () => measure.current())
  }, [ref, enabled])
  return enabled ? level : 0
}

/**
 * Controls that may leave the row: with `<TabToolbar collapse='auto'>`, when
 * the row does not fit they move into a "Filters (n)" popover. `active` counts
 * the ones in use (a select off its default), shown as the button's `n`.
 */
function TabToolbarSecondary({ children }: { children: React.ReactNode; active?: number }) {
  return <>{children}</>
}

/** Children with fragments opened, so a `Secondary` inside `<>…</>` is found */
function flattenFragments(children: React.ReactNode): React.ReactNode[] {
  return React.Children.toArray(children).flatMap(child =>
    React.isValidElement<{ children?: React.ReactNode }>(child) && child.type === React.Fragment
      ? flattenFragments(child.props.children)
      : [child]
  )
}

const isSecondary = (child: unknown): child is React.ReactElement<{ children: React.ReactNode; active?: number }> =>
  React.isValidElement(child) && child.type === TabToolbarSecondary

function SecondaryPopover({
  items,
}: {
  items: React.ReactElement<{ children: React.ReactNode; active?: number }>[]
}) {
  const t = useTelamonjsT()
  const count = items.reduce((sum, item) => sum + (item.props.active ?? 0), 0)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant='outline' size='sm' className='h-10 md:h-8 gap-1.5' data-testid='toolbar-more-filters'>
          <Filter className='h-3.5 w-3.5' />
          {t('list.moreFilters', { count })}
        </Button>
      </PopoverTrigger>
      <PopoverContent align='start' className='flex w-auto max-w-[90vw] flex-col items-stretch gap-2'>
        {items.map((item, i) => (
          <React.Fragment key={i}>{item.props.children}</React.Fragment>
        ))}
      </PopoverContent>
    </Popover>
  )
}

// ============================================================================
// SELECT (generic dropdown filter)
// ============================================================================

function TabToolbarSelect({
  options,
  value,
  onChange,
  className,
  'aria-label': ariaLabel,
  helpTarget,
}: {
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  className?: string
  /** Accessible name of the combobox: what it filters (the trigger only shows the value) */
  'aria-label'?: string
  /** Renders `data-help-target`: a help step's "Show on screen" can point here. */
  helpTarget?: string
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={ariaLabel}
        data-help-target={helpTarget}
        className={cn('w-32 h-10 md:h-8 text-xs', className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(opt => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// ============================================================================
// PERIOD SELECTOR
// ============================================================================

function TabToolbarPeriodSelector({
  options,
  value,
  onChange,
  loading = false,
  icon: Icon = Calendar,
  className,
  helpTarget,
  'aria-label': ariaLabel,
}: {
  options: PeriodOption[]
  value: string
  onChange: (value: string) => void
  loading?: boolean
  /** Before the buttons (default: a calendar); `null` shows none */
  icon?: React.ComponentType<{ className?: string }> | null
  className?: string
  /** Renders `data-help-target` on the group: a help step's "Show on screen" can point here. */
  helpTarget?: string
  /** Accessible name of the group of period buttons */
  'aria-label'?: string
}) {
  return (
    <div
      role='group'
      aria-label={ariaLabel}
      data-help-target={helpTarget}
      className={cn('flex items-center gap-1 ml-auto', className)}
    >
      {Icon && <Icon className='h-4 w-4 text-muted-foreground mr-1' />}
      {loading ? (
        <>
          {options.map(opt => (
            <Skeleton
              key={opt.value}
              className='h-10 md:h-8'
              style={{
                width: `${Math.max(opt.label.length * 8 + 16, 40)}px`,
              }}
            />
          ))}
        </>
      ) : (
        <>
          {options.map(opt => (
            <Button
              key={opt.value}
              variant={value === opt.value ? 'default' : 'outline'}
              size='sm'
              aria-pressed={value === opt.value}
              onClick={() => onChange(opt.value)}
              className='h-10 md:h-8'
              data-testid={`period-option-${opt.value}`}
            >
              {opt.label}
            </Button>
          ))}
        </>
      )}
    </div>
  )
}

// ============================================================================
// STATS PILLS (inline stat badges)
// ============================================================================

function TabToolbarStatsPills({
  items,
  helpTarget,
}: {
  items: StatPill[]
  /** Renders `data-help-target` around all the pills: a help step's "Show on screen" can point here. */
  helpTarget?: string
}) {
  const format = useFormat()
  const validItems = items.filter(item => item.value != null && item.value !== '')

  if (validItems.length === 0) return null

  const pills = (
    <>
      <div className='w-px h-5 bg-border' />
      {validItems.map(item => {
        const Icon = item.icon
        return (
          <div
            key={item.key}
            title={item.title}
            className='flex h-10 md:h-8 items-center gap-1.5 px-2 text-xs'
          >
            <Icon className={cn('h-3.5 w-3.5', item.color)} />
            <span className='text-muted-foreground'>{item.label}</span>
            <span className={cn('font-bold tabular-nums', item.color)}>
              {typeof item.value === 'number' ? format.number(item.value) : item.value}
            </span>
          </div>
        )
      })}
    </>
  )
  if (!helpTarget) return pills
  // one box to point at, laid out like the row: its own line on phones, never squeezed from lg
  return (
    <div
      data-help-target={helpTarget}
      className='col-span-2 flex flex-wrap items-center gap-2 lg:max-w-full lg:shrink-0'
    >
      {pills}
    </div>
  )
}

// ============================================================================
// SEARCH
// ============================================================================

type TabToolbarSearchProps = {
  placeholder: string
  className?: string
  /** Renders `data-help-target` on the field: a help step's "Show on screen" can point here. */
  helpTarget?: string
} & (
  | { value: string; onChange: (value: string) => void; urlParam?: never; debounceMs?: never }
  | {
      /**
       * Keeps the search in this URL query param instead of `value`/`onChange`: typed
       * text writes it (with `replace`, no history entry) after `debounceMs`, and the
       * field follows the URL on Back/Forward. Read it with `useUrlState`/`useUrlSync`.
       */
      urlParam: string
      /** Delay before the URL follows the typing. Default 300 ms. */
      debounceMs?: number
      value?: never
      onChange?: never
    }
)

function SearchInput({
  placeholder,
  value,
  onChange,
  className,
  helpTarget,
}: {
  placeholder: string
  value: string
  onChange: (value: string) => void
  className?: string
  helpTarget?: string
}) {
  return (
    <div data-help-target={helpTarget} className={cn('relative min-w-32 w-64 shrink', className)}>
      <Search className='absolute left-2.5 top-3 md:top-2 h-3.5 w-3.5 text-muted-foreground' />
      <Input
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        className='pl-8 h-10 text-base md:h-8 md:text-xs'
      />
    </div>
  )
}

function UrlSearch({
  urlParam,
  debounceMs = 300,
  ...rest
}: { urlParam: string; debounceMs?: number; placeholder: string; className?: string; helpTarget?: string }) {
  const { getParam, setParam } = useUrlSync()
  const inUrl = getParam(urlParam) ?? ''
  const [typed, setTyped] = React.useState(inUrl)
  const debounced = useDebounce(typed, debounceMs)
  // the URL changed from outside (Back, a link): the field follows
  const lastUrl = React.useRef(inUrl)
  React.useEffect(() => {
    if (inUrl === lastUrl.current) return
    lastUrl.current = inUrl
    setTyped(inUrl)
  }, [inUrl])
  React.useEffect(() => {
    if (debounced === lastUrl.current) return
    lastUrl.current = debounced
    setParam(urlParam, debounced.trim() ? debounced : null, { replace: true })
  }, [debounced, urlParam, setParam])
  return <SearchInput {...rest} value={typed} onChange={setTyped} />
}

function TabToolbarSearch(props: TabToolbarSearchProps) {
  if (props.urlParam !== undefined) return <UrlSearch {...props} />
  return <SearchInput {...props} />
}

// ============================================================================
// REFRESH
// ============================================================================

function TabToolbarRefresh({
  onClick,
  loading,
  helpTarget,
}: {
  onClick: () => void
  loading?: boolean
  /** Renders `data-help-target`: a help step's "Show on screen" can point here. */
  helpTarget?: string
}) {
  const t = useTelamonjsT()
  return (
    <Button
      variant='outline'
      size='sm'
      onClick={onClick}
      disabled={loading}
      className='h-10 md:h-8'
      aria-label={t('list.refresh')}
      data-help-target={helpTarget}
    >
      <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
    </Button>
  )
}

// ============================================================================
// COUNTER
// ============================================================================

function TabToolbarCounter({
  count,
  label,
  loading = false,
  className,
  /** When true, `label` already embeds the formatted count (e.g. via ICU `#`) — skip the automatic `{count} ` prefix. */
  countIncluded = false,
}: {
  count: number
  label: string | ((count: number) => string)
  loading?: boolean
  className?: string
  countIncluded?: boolean
}) {
  const format = useFormat()
  if (loading) {
    return <Skeleton className='h-10 md:h-8 w-20 ml-auto' />
  }

  const labelText = typeof label === 'function' ? label(count) : label
  const formattedCount = format.number(count)

  return (
    <span
      className={cn(
        'text-xs text-muted-foreground tabular-nums shrink-0 ml-auto',
        className
      )}
    >
      {countIncluded ? labelText : `${formattedCount} ${labelText}`}
    </span>
  )
}

// ============================================================================
// AUTO REFRESH TOGGLE
// ============================================================================

function TabToolbarAutoRefresh({
  enabled,
  onToggle,
  updatedAt,
  loading = false,
  className,
}: {
  enabled: boolean
  onToggle: () => void
  /** Last successful fetch — shown as "· 15:21" next to the status */
  updatedAt?: number | Date
  /** Initial load: the dot pulses gray */
  loading?: boolean
  className?: string
}) {
  const t = useTelamonjsT()
  const format = useFormat()
  const hasTime = updatedAt !== undefined && Number(updatedAt) > 0
  // Status pill, not a spinner: spinning is reserved for TabToolbar.Refresh
  // while a fetch is in flight.
  return (
    <Button
      variant='ghost'
      size='sm'
      onClick={onToggle}
      aria-pressed={enabled}
      title={enabled ? t('list.autoRefreshPause') : t('list.autoRefreshResume')}
      className={cn(
        'h-10 md:h-8 ml-auto gap-1.5 px-2 text-xs font-medium tabular-nums whitespace-nowrap',
        enabled
          ? 'text-green-700 dark:text-green-400'
          : 'text-muted-foreground',
        className
      )}
      data-testid='toolbar-auto-refresh-toggle'
    >
      <span
        className={cn(
          'h-2 w-2 rounded-full shrink-0',
          loading
            ? 'bg-muted-foreground animate-pulse'
            : enabled
              ? 'bg-green-500 animate-pulse'
              : 'border border-muted-foreground'
        )}
      />
      {enabled ? t('list.autoRefreshLive') : t('list.autoRefreshPaused')}
      {hasTime && (
        <span className='font-normal text-muted-foreground'>
          · {format.time(updatedAt)}
        </span>
      )}
    </Button>
  )
}

// ============================================================================
// FULLSCREEN TOGGLE
// ============================================================================

function TabToolbarFullscreen({
  isFullscreen,
  onToggle,
  className,
}: {
  isFullscreen: boolean
  onToggle: () => void
  className?: string
}) {
  const t = useTelamonjsT()
  return (
    <Button
      variant='outline'
      size='sm'
      onClick={onToggle}
      className={cn('h-10 md:h-8', className)}
      aria-label={
        isFullscreen ? t('list.exitFullscreen') : t('list.enterFullscreenLong')
      }
    >
      {isFullscreen ? (
        <Minimize2 className='h-3.5 w-3.5' />
      ) : (
        <Maximize2 className='h-3.5 w-3.5' />
      )}
    </Button>
  )
}

// ============================================================================
// SPACER (pushes subsequent items to the right)
// ============================================================================

function TabToolbarSpacer() {
  return <div className='flex-1' />
}

// ============================================================================
// LIVE INDICATOR (SSE / WebSocket connection status pill)
// ============================================================================

function TabToolbarLiveIndicator({
  connected,
  onlineLabel = 'Ao vivo',
  offlineLabel = 'Offline',
  className,
}: {
  connected: boolean
  onlineLabel?: string
  offlineLabel?: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'inline-flex h-10 md:h-8 shrink-0 items-center gap-1.5 px-2.5 rounded-full text-xs font-medium whitespace-nowrap',
        connected
          ? 'bg-green-500/10 text-green-600 dark:text-green-400'
          : 'bg-red-500/10 text-red-500 dark:text-red-400',
        className
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          connected ? 'bg-green-500 animate-pulse' : 'bg-red-500'
        )}
      />
      {connected ? onlineLabel : offlineLabel}
    </div>
  )
}

// ============================================================================
// FILTER BUTTONS (button group filter, like StatusFilter)
// ============================================================================

export interface FilterButtonOption {
  value: string
  label: string
  /** Dot color class (e.g. 'bg-green-500') */
  dot?: string
  /** CSS class applied when active */
  activeClass?: string
  /** Row count, shown after the label */
  count?: number
  /** Renders `data-help-target` on this button: a help step's "Show on screen" can point at it. */
  helpTarget?: string
}

function TabToolbarFilterButtons({
  options,
  value,
  onChange,
  className,
  allValue,
  showAll = false,
  label,
  helpTarget,
  filterKey,
  filterIcon,
  collapsedNote,
}: {
  options: FilterButtonOption[]
  value: string
  onChange: (value: string) => void
  className?: string
  /**
   * What the buttons filter: names the group and prefixes the dropdown they
   * become when a `collapse='auto'` row still does not fit (`'status'` stage).
   */
  label?: I18nText
  /** Renders `data-help-target` on the group (each option can have its own). */
  helpTarget?: string
  /** Which filter it is, for the test id of the dropdown it becomes (`filter-select-trigger-<key>`) */
  filterKey?: string
  /** `false`: no funnel on the dropdown the buttons become (`TabToolbar.FilterSelect`) */
  filterIcon?: boolean
  /** A short text that stays on the dropdown the buttons become (its counts are inside the menu): "3 need attention" */
  collapsedNote?: I18nText
  /**
   * Value meaning "no filter": its option is not rendered and an active button
   * toggles back to it. Default: the first option's value.
   */
  allValue?: string
  /**
   * Render the "all" option as the last button (its label and count), or as the
   * first with `'start'`, instead of hiding it. Clicking it selects it; the other buttons still toggle back to it.
   */
  showAll?: boolean | 'start'
}) {
  // The "all" reset value (the first option unless `allValue`) is not a toggle button
  const resetValue = allValue ?? options[0]?.value ?? ''
  const resetOption = options.find(o => o.value === resetValue)
  const rest =
    allValue === undefined
      ? options.slice(1)
      : options.filter(o => o.value !== allValue)
  const all = showAll && resetOption ? [resetOption] : []
  const toggleOptions = showAll === 'start' ? [...all, ...rest] : [...rest, ...all]
  const t = useTelamonjsT()
  const text = useText()
  const compact = React.useContext(CollapseLevel) >= STATUS_LEVEL
  if (toggleOptions.length === 0) return null

  // Row still too narrow: one dropdown, the "all" choice first, dots and counts kept
  if (compact)
    return (
      <TabToolbarFilterSelect
        options={[resetOption ?? { value: resetValue, label: t('list.all') }, ...rest]}
        value={value}
        onChange={onChange}
        label={label}
        className={className}
        helpTarget={helpTarget}
        filterKey={filterKey}
        filterIcon={filterIcon}
        note={collapsedNote}
      />
    )

  return (
    <div
      data-help-target={helpTarget}
      className={cn('inline-flex rounded-md shadow-sm h-10 md:h-8 shrink-0', className)}
      role='group'
      aria-label={text(label)}
    >
      {toggleOptions.map((opt, idx) => {
        const isActive = value === opt.value
        const isFirst = idx === 0
        const isLast = idx === toggleOptions.length - 1

        return (
          <Button
            key={opt.value}
            variant='outline'
            size='sm'
            aria-pressed={isActive}
            onClick={() => onChange(isActive ? resetValue : opt.value)}
            className={cn(
              'h-10 md:h-8 rounded-none gap-1.5',
              isFirst && 'rounded-l-md',
              isLast && 'rounded-r-md',
              !isFirst && '-ml-px',
              isActive &&
                (opt.activeClass || 'text-foreground bg-muted/50 font-semibold')
            )}
            data-testid={`filter-button-${opt.value}`}
            data-help-target={opt.helpTarget}
          >
            {opt.dot && (
              <span className={cn('h-2 w-2 rounded-full shrink-0', opt.dot)} />
            )}
            {opt.label}
            {opt.count !== undefined && (
              <span
                className='tabular-nums text-muted-foreground'
                data-testid={`filter-count-${opt.value}`}
              >
                {opt.count}
              </span>
            )}
          </Button>
        )
      })}
    </div>
  )
}

// ============================================================================
// ADD BUTTON
// ============================================================================

function TabToolbarAddButton({
  onClick,
  label: labelProp,
  className,
  onPrefetch,
  helpTarget,
}: {
  onClick: () => void
  label?: string
  className?: string
  /** Renders `data-help-target`: a help step's "Show on screen" can point here. */
  helpTarget?: string
  /** Called on hover/focus, to warm lazy chunks the click will need. */
  onPrefetch?: () => void
}) {
  const t = useTelamonjsT()
  const label = labelProp ?? t('common.create')
  return (
    <Button
      size='sm'
      onClick={onClick}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
      className={cn('h-10 md:h-8', className)}
      data-testid='toolbar-add-button'
      data-help-target={helpTarget}
    >
      <Plus className='h-3.5 w-3.5 mr-1' />
      {label}
    </Button>
  )
}

// ============================================================================
// DATE RANGE (wraps DateRangePickerDialog)
// ============================================================================

// react-day-picker only loads when a toolbar actually renders a DateRange
const DateRangePickerDialog = React.lazy(() =>
  import('../pickers/DateRangePickerDialog').then(m => ({
    default: m.DateRangePickerDialog,
  }))
)

function TabToolbarDateRange({
  value,
  onChange,
  maxDays = 7,
  labels,
  className,
}: {
  value: DateRange
  onChange: (range: DateRange) => void
  maxDays?: number
  labels?: Partial<DateRangeLabels>
  className?: string
}) {
  return (
    <div className={cn('shrink-0', className)}>
      <React.Suspense fallback={<Skeleton className='h-10 md:h-8 w-40' />}>
        <DateRangePickerDialog
          value={value}
          onChange={onChange}
          maxDays={maxDays}
          labels={labels}
        />
      </React.Suspense>
    </div>
  )
}

// ============================================================================
// COMPOUND EXPORT
// ============================================================================

export const TabToolbar = Object.assign(TabToolbarRoot, {
  Secondary: TabToolbarSecondary,
  Select: TabToolbarSelect,
  PeriodSelector: TabToolbarPeriodSelector,
  StatsPills: TabToolbarStatsPills,
  Search: TabToolbarSearch,
  Refresh: TabToolbarRefresh,
  Counter: TabToolbarCounter,
  AutoRefresh: TabToolbarAutoRefresh,
  Fullscreen: TabToolbarFullscreen,
  Spacer: TabToolbarSpacer,
  LiveIndicator: TabToolbarLiveIndicator,
  FilterButtons: TabToolbarFilterButtons,
  FilterSelect: TabToolbarFilterSelect,
  AddButton: TabToolbarAddButton,
  DateRange: TabToolbarDateRange,
})
