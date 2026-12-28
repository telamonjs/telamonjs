'use client'

import { prefetchCreateDialog } from './prefetch-create-dialog'
import { Children, Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import type { QueryKey } from '@tanstack/react-query'
import { TabToolbar, type TabToolbarCollapseStage } from '../../components/toolbar/TabToolbar'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { useFormat } from '../../i18n/use-format'
import { isMessageRef, msg } from '../../i18n/msg'
import { usesCount } from '../../i18n/uses-count'
import type {
  ListConfig,
  ToolbarConfig,
  ToolbarFilterConfig,
} from '../../types/crud'
import { ExportMenu, type ExportMenuProps } from '../../data/ExportMenu'
import type { DataTableExportMenuProps } from '../../data/datatable/types'
import { Button } from '../../ui/button'
import { Badge } from '../../ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { cn } from '../../utils'
import { TOUCH_AREA } from '../../utils/touch-area'
import { useHoverPopover } from '../../hooks/use-hover-popover'
import { useIsMobile } from '../../hooks/use-mobile'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../../ui/sheet'
import {
  Columns3,
  Download,
  MoreHorizontal,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { ColumnChooser } from '../../data/ColumnChooser'
import { getColumnLabel } from '../../data/column-label'
import { columnIdOf } from '../../data/datatable/sort-field'
import { useDataTableActions, useTableColumnVisibility } from '../../stores/datatable-store'
import { resolveColumns } from './resolve-columns'
import { ToolbarFilterSelect } from './ToolbarFilterSelect'
import type { ActiveFilterChip } from './types'
import { ListToolbarSlot } from '../../layouts/shell/ListToolbarSlot'
import { SHEET_CLOSE_TARGET } from '../../components/dialog/mobile-fullscreen'
import { PAGE_CHROME } from '../../layouts/shell/page-chrome'
import { headerIcon } from '../../layouts/shell/header-icon'
import { useInSection } from '../../layouts/shell/SectionContext'
import { useTitleAddon } from '../../providers/AdminHeaderDefaultsProvider'

/**
 * Counter label → `TabToolbar.Counter` props. A MessageRef whose message uses `{count}` (ICU plural)
 * gets `count` injected and renders on its own; anything else keeps the `"{n} label"` prefix.
 */
function useCounterLabel(counterLabel: ToolbarConfig['counterLabel']): {
  label: string | ((count: number) => string)
  countIncluded: boolean
} {
  const t = useTelamonjsT()
  const text = useText()
  const tAll = useTranslations()
  if (!counterLabel)
    return {
      label: n => t('list.resultsCount', { count: n }),
      countIncluded: true,
    }
  if (typeof counterLabel === 'function')
    return { label: counterLabel, countIncluded: false }
  if (
    isMessageRef(counterLabel) &&
    usesCount(
      tAll.has(counterLabel.key as never)
        ? tAll.raw(counterLabel.key as never)
        : null
    )
  ) {
    const { key, values } = counterLabel
    return {
      label: n => text(msg(key, { ...values, count: n })) ?? '',
      countIncluded: true,
    }
  }
  return { label: text(counterLabel) ?? '', countIncluded: false }
}

/** Over the row's own `shrink-0` and `min-w-0`: the search gives its extra width back before the row collapses */
const SEARCH_WIDTH = {
  sm: 'md:flex-none md:shrink-0 md:w-52',
  md: 'md:flex-none md:shrink-0 md:w-64',
  lg: 'md:!shrink md:w-96 md:!min-w-64',
  fill: 'md:grow md:w-64 md:!min-w-64',
}

const EDITABLE = 'input, textarea, select, [contenteditable="true"]'

interface ListPageToolbarProps<TData> {
  list: ListConfig<TData>
  /** `query.queryKey` of the list: the options of a filter with `loadOptions` are cached under it */
  queryKey?: QueryKey
  /** Where the hidden columns are kept (`toolbar.showColumns`) */
  tableId?: string
  /** Custom React content to render BEFORE search (e.g. DateRange picker) */
  toolbarPrepend?: ReactNode
  /** Custom React content to render after filters, before Spacer */
  toolbarContent?: ReactNode
  /** Custom React content to render after every other control */
  toolbarEnd?: ReactNode
  /** Items of the app in the "⋯" menu, after the list's own */
  toolbarMenu?: ReactNode
  /** The list is not the page: `toolbar.title` is an `h2` */
  embedded?: boolean
  /** Debounced local search value */
  localSearch: string
  onSearchChange: (value: string) => void
  /** Active declarative toolbar filters */
  toolbarFilters: Record<string, string>
  onFilterChange: (key: string, value: string) => void
  /** Unified total (works for both paginated and infinite modes) */
  total: number
  /** Unified loading (works for both modes) */
  loading: boolean
  /** Unified isFetching (works for both modes) */
  isFetching: boolean
  /** True when dialogs.create is configured */
  showAddButton: boolean
  onAdd: () => void
  onRefresh: () => Promise<void>
  /** Rows currently loaded (export source when `list.enableExport`). */
  exportData?: TData[]
  /** Base name of the exported file (default: module name). */
  exportFilename?: string
  /** Export menu extras from `useListPageExport` (`loadAll`, `onServerExport`, formats) */
  exportMenu?: DataTableExportMenuProps<TData>
  /** "Filters" popover content (second level) */
  filtersPanel?: ReactNode
  /** Chips of the active `filtersPanel` filters */
  activeFilters?: ActiveFilterChip[]
  onClearFilters?: () => void
  /** Puts these toolbar filters back to their default */
  onResetFilters?: (keys: string[]) => void
}

/** `toolbar.title`: cells of the desktop row, a line of its own on a phone */
function ListTitle({
  title,
  toolbar,
  embedded,
  whole,
}: {
  title: string
  toolbar: ToolbarConfig
  embedded: boolean
  /** Nothing left the row yet: all of the title counts when it measures if it fits */
  whole: boolean
}) {
  const addon = useTitleAddon(toolbar.titleAddon, { title, density: 'compact', nested: embedded })
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <div className='col-span-2 flex min-w-0 items-center gap-2 md:contents'>
      {headerIcon(toolbar.icon, true)}
      <Heading
        title={title}
        className={cn(
          'min-w-0 truncate text-base font-semibold leading-tight',
          // With the counter and the actions in the "⋯" menu the row counts at most 7rem of it (some 12
          // letters); a longer title takes what is left over, before the spacer and a search that fills the row
          'md:max-w-max md:shrink-0 md:grow-[999]',
          !whole && 'md:basis-28',
          // and gives more than that before the row breaks in two
          'md:[[data-collapsed=status]_&]:min-w-16 md:[[data-collapsed=status]_&]:shrink'
        )}
      >
        {title}
      </Heading>
      {addon != null && addon !== false && <div className='flex shrink-0 items-center'>{addon}</div>}
    </div>
  )
}

/**
 * The X of a filter chip on a phone: 44px high and wide, over the end of its own label. The bar gives
 * the lines of chips the same 44px (`CHIPS_ROOM`), so two of them do not overlap.
 */
const CHIP_TOUCH =
  "relative max-md:after:absolute max-md:after:-inset-y-3.5 max-md:after:-left-6 max-md:after:-right-1 max-md:after:content-['']"
const CHIPS_ROOM = 'max-md:gap-y-[22px] max-md:py-[11px]'

/** Closing on Esc or outside takes the field away without a blur, which is when a text filter says its value */
const commitTyping = () => (document.activeElement as HTMLElement | null)?.blur()

/**
 * ListPageToolbar - Embedded TabToolbar for ListPage (internal)
 *
 * Renders search, declarative filters, counter, add and refresh
 * controls when ListPage is in embedded mode.
 *
 * @internal Extracted from ListPage during the god-component decomposition.
 */
export function ListPageToolbar<TData>({
  list,
  queryKey = [],
  tableId = '',
  toolbarPrepend,
  toolbarContent,
  toolbarEnd,
  toolbarMenu,
  embedded = false,
  localSearch,
  onSearchChange,
  toolbarFilters,
  onFilterChange,
  total,
  loading,
  isFetching,
  showAddButton,
  onAdd,
  onRefresh,
  exportData,
  exportFilename,
  exportMenu,
  filtersPanel,
  activeFilters = [],
  onClearFilters,
  onResetFilters,
}: ListPageToolbarProps<TData>) {
  const t = useTelamonjsT()
  const format = useFormat()
  const isMobile = useIsMobile()
  const filtersMenu = list.toolbar?.filtersMenu === true
  // Phone: the status buttons are in the sheet too
  const foldStatus = filtersMenu && isMobile
  const text = useText()
  const title = text(list.toolbar?.title)
  // In a section the tab or rail label already names the list, as in AdminHeader
  const inSection = useInSection()
  const hasTitle = Boolean(title) && !inSection
  // "Filtros" opens on hover like the other toolbar dropdowns. It stays open
  // while the person works in it: typing in a field, or focus in a popup the
  // panel opened (selector list, calendar — portals, outside the panel's DOM).
  const filtersRef = useRef<HTMLDivElement>(null)
  const filtersFocus = useRef<EventTarget | null>(null)
  const filtersTouched = useRef(false)
  const filtersHover: ReturnType<typeof useHoverPopover> = useHoverPopover({
    onOpenChange: open => {
      if (open) return
      filtersTouched.current = false
      filtersFocus.current = null
    },
    keepOpen: () => {
      const el = document.activeElement
      const panel = filtersRef.current
      const working =
        filtersTouched.current &&
        !!el &&
        el === filtersFocus.current &&
        (!panel?.contains(el) || el.matches(EDITABLE))
      const keep = working || Boolean(panel?.matches(':hover'))
      // Check again later: closes once the popup or field lets go and the pointer is away
      if (keep) filtersHover.contentProps.onMouseLeave()
      return keep
    },
  })
  const {
    open: filtersOpen,
    setOpen: setFiltersOpen,
    triggerProps: filtersTriggerProps,
    contentProps: filtersContentProps,
  } = filtersHover
  const counter = useCounterLabel(list.toolbar?.counterLabel)
  // Phone: the filters live in a sheet opened by the Filters icon button
  const [filtersSheetOpen, setFiltersSheetOpen] = useState(false)
  // `onExport` alone shows the menu too (the app exports; no rows needed)
  const exportEnabled = Boolean(list.enableExport || list.onExport)
  const showColumns = list.toolbar?.showColumns === true
  const hidden = useTableColumnVisibility(tableId)
  const { setColumnVisibility } = useDataTableActions(tableId)
  const columns = useMemo(
    () => (exportEnabled || showColumns ? resolveColumns(list.columns, text) : []),
    [exportEnabled, showColumns, list.columns, text]
  )
  const exportColumns = useMemo(
    () => (showColumns ? columns.filter(c => hidden[columnIdOf(c) ?? ''] !== false) : columns),
    [showColumns, columns, hidden]
  )
  const columnChooser = (className: string, withText: boolean) =>
    showColumns && (
      <ColumnChooser
        columns={columns.flatMap(c => {
          const id = columnIdOf(c)
          if (!id || c.enableHiding === false || (c.meta as { exportOnly?: boolean } | undefined)?.exportOnly) return []
          return [{ id, label: getColumnLabel(c) ?? id, visible: hidden[id] !== false }]
        })}
        onToggle={(id, visible) => setColumnVisibility({ ...hidden, [id]: visible })}
        trigger={
          <Button
            variant='outline'
            size='sm'
            className={className}
            aria-label={t('list.columns')}
            title={withText ? undefined : t('list.columns')}
            data-testid='toolbar-columns'
          >
            <Columns3 className='h-4 w-4' />
            {withText && <span className='ml-1.5'>{t('list.columns')}</span>}
          </Button>
        }
      />
    )
  // "No filter" choice: `allValue` when declared, else the first option
  const resetOf = (f: ToolbarFilterConfig) =>
    f.allValue ?? f.options[0]?.value ?? ''
  // Options marked `more` live in the Filters panel; the active one is a chip
  const moreFilters = (list.toolbar?.filters ?? [])
    .map(f => ({
      f,
      more: f.options.filter(
        o => o.more || (foldStatus && f.displayMode !== 'select' && o.value !== resetOf(f))
      ),
    }))
    .filter(x => x.more.length > 0)
  const valueOf = (f: ToolbarFilterConfig) =>
    toolbarFilters[f.key] || f.defaultValue || resetOf(f)
  const moreChips: ActiveFilterChip[] = moreFilters.flatMap(({ f, more }) => {
    const active = more.find(o => o.value === valueOf(f))
    return active
      ? [
          {
            key: f.key,
            label: `${text(f.label)}: ${text(active.label)}`,
            onRemove: () => onFilterChange(f.key, resetOf(f)),
          },
        ]
      : []
  })
  const chips = [...moreChips, ...activeFilters]
  const ignoredLoad = (list.toolbar?.filters ?? [])
    .filter(f => f.loadOptions && f.displayMode !== 'select')
    .map(f => f.key)
    .join(', ')
  useEffect(() => {
    if (!ignoredLoad || process.env.NODE_ENV === 'production') return
    console.warn(
      `[telamonjs] \`loadOptions\` needs \`displayMode: 'select'\`: ignored on the toolbar filter(s) ${ignoredLoad}.`
    )
  }, [ignoredLoad])
  // Desktop row too narrow (`TabToolbar collapse='auto'`), in stages: the select
  // filters move into the Filters panel ('filters'), then the counter, Export and
  // Refresh into the "⋯" menu ('actions'); TabToolbar does the status buttons and the wrap.
  // With a title it is 'actions' first: the counter leaves before the title is cut
  const [stage, setStage] = useState<TabToolbarCollapseStage | null>(null)
  // The phone's layout takes the measured row away: the next one starts whole
  if (isMobile && stage !== null) setStage(null)
  const collapsed = stage !== null && !(hasTitle && stage === 'actions')
  const actionsCollapsed = stage !== null && (hasTitle || stage !== 'filters')
  const collapseOn = list.toolbar?.collapse !== false
  const titleNode = title && hasTitle && list.toolbar && (
    <ListTitle title={title} toolbar={list.toolbar} embedded={embedded} whole={collapseOn && stage === null} />
  )
  const panelSelects = collapsed
    ? (list.toolbar?.filters ?? []).filter(f => f.displayMode === 'select')
    : []
  const panelSelectsActive = panelSelects.filter(f => valueOf(f) !== resetOf(f)).length
  const showFiltersButton =
    Boolean(filtersPanel) || moreFilters.length > 0 || panelSelects.length > 0
  // Items of the app keep the "⋯" there, with the list's own actions inside
  const actionsMenu = Children.toArray(toolbarMenu).length > 0 || (list.toolbar?.actionsMenu && exportEnabled)
  // Desktop "⋯": `actionsMenu`, or a row that still did not fit
  const desktopMenu = actionsMenu || actionsCollapsed
  const showRefresh = list.toolbar?.showRefresh !== false
  const showCounter = list.toolbar?.showCounter !== false
  // The "⋯" button stands for the controls inside it
  const helpTargets = list.toolbar?.helpTargets
  const menuHelpTarget =
    [exportEnabled && helpTargets?.export, showRefresh && helpTargets?.refresh]
      .filter(Boolean)
      .join(' ') || undefined

  const exportMenuProps: ExportMenuProps<TData> | false = exportEnabled && {
    data: exportData ?? [],
    columns: exportColumns,
    currentPageRows: exportData ?? [],
    filename: list.exportFilename || exportFilename,
    formats: list.exportFormats,
    ...exportMenu,
  }
  const refreshItem = showRefresh && (
    <DropdownMenuItem onClick={() => void onRefresh()}>
      <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
      <span className='ml-2'>{t('list.refresh')}</span>
    </DropdownMenuItem>
  )

  // Active filters: what is cutting the list, removable one by one
  const activeChips = chips.length > 0 && (
    <div
      data-slot='page-toolbar'
      className={cn('flex flex-wrap items-center gap-1.5 px-3 py-1.5 border-b bg-background', CHIPS_ROOM, PAGE_CHROME)}
      data-testid='list-active-filters'
    >
      {chips.map(c => (
        <Badge
          key={c.key}
          variant='secondary'
          className='gap-1 pr-1 font-normal'
        >
          {c.label}
          <button
            type='button'
            onClick={c.onRemove}
            aria-label={`${t('list.clearFilters')}: ${c.label}`}
            className={cn('rounded-sm p-0.5 hover:bg-muted-foreground/20', CHIP_TOUCH)}
          >
            <X className='h-3 w-3' />
          </button>
        </Badge>
      ))}
      <Button
        data-testid='list-clear-filters'
        variant='link'
        size='sm'
        className={cn('relative h-6 px-1 text-xs', TOUCH_AREA)}
        onClick={() => {
          moreChips.forEach(c => c.onRemove())
          onClearFilters?.()
        }}
      >
        {t('list.clearFilters')}
      </Button>
    </div>
  )

  const results = typeof counter.label === 'function' ? counter.label(total) : counter.label
  /** Under the filters (`toolbar.filtersMenu`); `keys`: the toolbar filters above it */
  const filtersFooter = (keys: string[], close: () => void) => (
    <div className='flex shrink-0 gap-2 border-t p-3 max-md:px-6 max-md:pb-[calc(env(safe-area-inset-bottom)+0.75rem)] max-md:[&>button]:h-11'>
      <Button
        variant='outline'
        size='sm'
        data-testid='list-filters-clear'
        onClick={() => {
          onResetFilters?.(keys)
          onClearFilters?.()
        }}
      >
        {t('common.clear')}
      </Button>
      <Button size='sm' className='min-w-0 flex-1' data-testid='list-filters-show' onClick={close}>
        <span aria-live='polite' className={cn('truncate tabular-nums', isFetching && 'opacity-60')}>
          {t('list.showResults', {
            results: counter.countIncluded ? results : `${format.number(total)} ${results}`,
          })}
        </span>
      </Button>
    </div>
  )

  // `more` options of the button filters: the Filters panel (popover or sheet)
  const moreFiltersContent = moreFilters.map(({ f, more }) => {
    const current = valueOf(f)
    return (
      <div key={f.key} className='space-y-1.5'>
        <div className='text-xs font-medium text-muted-foreground'>
          {text(f.label)}
        </div>
        <div role='group' aria-label={text(f.label)} className='flex flex-wrap gap-1.5'>
          {more.map(o => (
            <Button
              key={o.value}
              data-testid={`list-filter-option-${f.key}-${o.value}`}
              variant='outline'
              size='sm'
              aria-pressed={current === o.value}
              className={cn(
                foldStatus ? 'h-10 gap-1.5' : 'h-7 gap-1.5',
                current === o.value &&
                  (o.activeClass || 'bg-muted font-semibold')
              )}
              onClick={() =>
                onFilterChange(
                  f.key,
                  current === o.value ? resetOf(f) : o.value
                )
              }
            >
              {o.dot && <span className={cn('h-2 w-2 rounded-full', o.dot)} />}
              {text(o.label)}
              {foldStatus && o.count !== undefined && (
                <span className='tabular-nums text-muted-foreground'>{o.count}</span>
              )}
            </Button>
          ))}
        </div>
      </div>
    )
  })

  if (isMobile) {
    const selectFilters = (list.toolbar?.filters ?? []).filter(
      f => f.displayMode === 'select'
    )
    const statusFilters = (list.toolbar?.filters ?? []).filter(
      f => !foldStatus && f.displayMode !== 'select'
    )
    // The status buttons left their room: the counter takes it instead of a line of its own
    const counterBeside = foldStatus && !toolbarContent
    const mobileCounter = showCounter && !loading && (
      <TabToolbar.Counter
        count={total}
        label={counter.label}
        countIncluded={counter.countIncluded}
        className={cn('ml-0', !counterBeside && '-mt-1 leading-none')}
      />
    )
    const showSheet = (open: boolean) => {
      if (!open) commitTyping()
      setFiltersSheetOpen(open)
    }
    const hasSheet =
      showFiltersButton || Boolean(toolbarPrepend) || selectFilters.length > 0
    const activeCount =
      chips.length + selectFilters.filter(f => valueOf(f) !== resetOf(f)).length
    const iconButton = 'h-10 w-10 shrink-0 p-0'

    return (
      <>
        <div
          data-slot='page-toolbar'
          className={cn('flex flex-col gap-2 border-b bg-background px-3 py-2', PAGE_CHROME)}
        >
          {titleNode}
          {/* Row 1: search + Filters */}
          <div data-slot='list-toolbar-row' className='flex items-center gap-2'>
            {list.toolbar?.showSearch !== false && (
              <TabToolbar.Search
                placeholder={text(list.searchPlaceholder) || t('list.search')}
                value={localSearch}
                onChange={onSearchChange}
                helpTarget={helpTargets?.search}
                // text-base: iOS zooms into a focused field under 16px
                className='w-auto min-w-0 flex-1 [&_input]:h-10 [&_input]:text-base [&_svg]:top-3'
              />
            )}
            {hasSheet && (
              <Sheet open={filtersSheetOpen} onOpenChange={showSheet}>
                <SheetTrigger asChild>
                  <Button
                    variant='outline'
                    size='sm'
                    className={cn(
                      'relative',
                      iconButton,
                      list.toolbar?.showSearch === false && 'ml-auto'
                    )}
                    aria-label={t('list.filters')}
                    data-testid='list-filters-trigger'
                    data-help-target={helpTargets?.filters}
                  >
                    <SlidersHorizontal className='h-4 w-4' />
                    {activeCount > 0 && (
                      <Badge className='absolute -right-1.5 -top-1.5 h-5 min-w-5 justify-center px-1'>
                        {activeCount}
                      </Badge>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side='bottom'
                  className={cn(
                    'max-h-[85dvh]',
                    filtersMenu
                      ? 'flex flex-col gap-0 p-0'
                      : 'overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+1.5rem)]',
                    SHEET_CLOSE_TARGET
                  )}
                  aria-describedby={undefined}
                >
                  <SheetHeader className={cn('pr-8 text-left', filtersMenu && 'px-6 pb-3 pt-6')}>
                    <SheetTitle>{t('list.filters')}</SheetTitle>
                  </SheetHeader>
                  <div
                    className={cn(
                      'flex flex-col items-stretch gap-4',
                      filtersMenu ? 'min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-1' : 'mt-4'
                    )}
                  >
                    {toolbarPrepend}
                    {selectFilters.map(filter => (
                      <ToolbarFilterSelect
                        key={filter.key}
                        filter={filter}
                        queryKey={queryKey}
                        filterIcon={list.toolbar?.filterIcon}
                        value={valueOf(filter)}
                        onChange={value => onFilterChange(filter.key, value)}
                        className={cn(
                          'h-10 w-full justify-start',
                          filter.className
                        )}
                      />
                    ))}
                    {moreFiltersContent}
                    {filtersPanel}
                  </div>
                  {filtersMenu &&
                    filtersFooter(
                      (list.toolbar?.filters ?? []).map(f => f.key),
                      () => showSheet(false)
                    )}
                </SheetContent>
              </Sheet>
            )}
          </div>

          {/* Row 2: status buttons, then the actions */}
          <div data-slot='list-toolbar-row' className='flex items-center gap-2'>
            <div className='flex min-w-0 flex-1 items-center gap-2 overflow-x-auto scrollbar-hide'>
              {statusFilters.map(filter => (
                // eslint-disable-next-line telamonjs-accessibility/button-accessibility -- FilterButtons renders its own per-option data-testid internally (TabToolbar.tsx)
                <TabToolbar.FilterButtons
                  key={filter.key}
                  options={filter.options
                    .filter(o => !o.more)
                    .map(o => ({ ...o, label: text(o.label) ?? '' }))}
                  value={valueOf(filter)}
                  onChange={value => onFilterChange(filter.key, value)}
                  helpTarget={filter.helpTarget}
                  filterKey={filter.key}
                  filterIcon={list.toolbar?.filterIcon}
                  className={cn('h-10 [&>button]:h-10', filter.className)}
                  allValue={filter.allValue}
                  showAll={filter.showAll}
                />
              ))}
              {toolbarContent}
              {counterBeside && mobileCounter}
            </div>

            {columnChooser(iconButton, false)}

            {exportMenuProps && !actionsMenu && (
              <ExportMenu<TData>
                {...exportMenuProps}
                trigger={
                  <Button
                    variant='outline'
                    size='sm'
                    className={iconButton}
                    aria-label={t('data.export')}
                    data-testid='export-menu-trigger'
                    data-help-target={helpTargets?.export}
                  >
                    <Download className='h-4 w-4' />
                  </Button>
                }
              />
            )}

            <ListToolbarSlot />

            {list.toolbar?.showRefresh !== false && !actionsMenu && (
              <Button
                variant='outline'
                size='sm'
                onClick={() => void onRefresh()}
                disabled={isFetching}
                className={iconButton}
                aria-label={t('list.refresh')}
                data-help-target={helpTargets?.refresh}
              >
                <RefreshCw
                  className={cn('h-4 w-4', isFetching && 'animate-spin')}
                />
              </Button>
            )}

            {actionsMenu && (
              <ActionsMenu
                exportMenu={exportMenuProps}
                itemsAfter={toolbarMenu}
                trigger={
                  <Button
                    variant='outline'
                    size='sm'
                    className={iconButton}
                    aria-label={t('list.moreActions')}
                    data-testid='list-actions-menu'
                    data-help-target={menuHelpTarget}
                  >
                    <MoreHorizontal className='h-4 w-4' />
                  </Button>
                }
              >
                {refreshItem}
              </ActionsMenu>
            )}

            {showAddButton && list.toolbar?.showAdd !== false && (
              // eslint-disable-next-line telamonjs-accessibility/button-accessibility -- AddButton hardcodes its own data-testid internally (TabToolbar.tsx)
              <TabToolbar.AddButton
                onClick={onAdd}
                label={text(list.createLabel)}
                onPrefetch={list.onAdd ? undefined : prefetchCreateDialog}
                className='h-10 shrink-0'
                helpTarget={helpTargets?.add}
              />
            )}
            {toolbarEnd}
          </div>

          {!counterBeside && mobileCounter}
        </div>
        {activeChips}
      </>
    )
  }

  const panel = (
    <>
      {panelSelects.map(filter => (
        <div key={filter.key} className='space-y-1.5'>
          <div className='text-xs font-medium text-muted-foreground'>
            {text(filter.label)}
          </div>
          <ToolbarFilterSelect
            filter={filter}
            queryKey={queryKey}
            filterIcon={list.toolbar?.filterIcon}
            value={valueOf(filter)}
            onChange={value => onFilterChange(filter.key, value)}
            className='w-full'
          />
        </div>
      ))}
      {moreFiltersContent}
      {filtersPanel}
    </>
  )
  const showFilters = (open: boolean) => {
    // Closed by Tab or a click on another field, the focus is there already: leave it
    if (!open && document.activeElement === filtersFocus.current) commitTyping()
    setFiltersOpen(open)
  }
  const addAtEnd = list.toolbar?.addPosition === 'end'
  const searchWidth = list.toolbar?.search?.width ?? 'md'
  const showSearch = list.toolbar?.showSearch !== false
  const addButton = showAddButton && list.toolbar?.showAdd !== false && (
    // eslint-disable-next-line telamonjs-accessibility/button-accessibility -- AddButton hardcodes its own data-testid internally (TabToolbar.tsx)
    <TabToolbar.AddButton
      onClick={onAdd}
      label={text(list.createLabel)}
      onPrefetch={list.onAdd ? undefined : prefetchCreateDialog}
      helpTarget={helpTargets?.add}
    />
  )

  return (
    <>
      <TabToolbar
        // One row from `md`, where the phone's layout ends; a TabToolbar alone is a grid up to `lg`
        className={cn(
          'md:flex md:flex-nowrap md:items-center md:overflow-x-auto',
          // Never collapses: a tablet, where it was a grid, has no room to scroll it all sideways
          collapseOn ? 'md:[&>*]:shrink-0' : 'md:max-lg:flex-wrap md:max-lg:overflow-x-visible',
          stage === 'wrap' && 'md:flex-wrap md:overflow-x-visible'
        )}
        collapse={collapseOn ? 'auto' : undefined}
        actionsFirst={hasTitle}
        onCollapsedChange={(_, at) => setStage(at)}
      >
        {titleNode}
        {toolbarPrepend}

        {showSearch && (
          <TabToolbar.Search
            placeholder={text(list.searchPlaceholder) || t('list.search')}
            value={localSearch}
            onChange={onSearchChange}
            helpTarget={helpTargets?.search}
            className={cn('ml-0 col-span-2 md:col-span-1', SEARCH_WIDTH[searchWidth])}
          />
        )}

        {/* Filters row (col-span-2 on mobile grid, transparent on desktop) */}
        {list.toolbar?.filters && list.toolbar.filters.length > 0 && (
          <div className='flex items-center gap-2 col-span-2 md:contents'>
            {list.toolbar.filters.filter(f => !panelSelects.includes(f)).map((filter, index) => {
              return (
                <Fragment key={filter.key}>
                  {index > 0 && list.toolbar?.filterSeparators !== false && (
                    <div className='w-px h-5 bg-border self-center hidden md:block' />
                  )}
                  {filter.displayMode === 'select' ? (
                    <ToolbarFilterSelect
                      filter={filter}
                      queryKey={queryKey}
                      filterIcon={list.toolbar?.filterIcon}
                      value={valueOf(filter)}
                      onChange={value => onFilterChange(filter.key, value)}
                      className={filter.className}
                    />
                  ) : (
                    // eslint-disable-next-line telamonjs-accessibility/button-accessibility -- FilterButtons renders its own per-option data-testid internally (TabToolbar.tsx)
                    <TabToolbar.FilterButtons
                      options={filter.options
                        .filter(o => !o.more)
                        .map(o => ({ ...o, label: text(o.label) ?? '' }))}
                      value={valueOf(filter)}
                      onChange={value => onFilterChange(filter.key, value)}
                      helpTarget={filter.helpTarget}
                      filterKey={filter.key}
                      filterIcon={list.toolbar?.filterIcon}
                      className={filter.className}
                      allValue={filter.allValue}
                      showAll={filter.showAll}
                      label={text(filter.label)}
                    />
                  )}
                </Fragment>
              )
            })}
          </div>
        )}

        {toolbarContent}

        {showFiltersButton && (
          <Popover open={filtersOpen} onOpenChange={showFilters}>
            <PopoverTrigger asChild {...filtersTriggerProps}>
              <Button
                variant='outline'
                size='sm'
                className='h-8 gap-1.5 shrink-0'
                data-testid='list-filters-trigger'
                data-help-target={helpTargets?.filters}
              >
                <SlidersHorizontal className='h-4 w-4' />
                {t('list.filters')}
                {chips.length + panelSelectsActive > 0 && (
                  <Badge className='h-5 min-w-5 px-1.5'>
                    {chips.length + panelSelectsActive}
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              ref={filtersRef}
              align='start'
              className={cn(
                'w-80 max-h-[var(--radix-popover-content-available-height)]',
                filtersMenu ? 'flex flex-col p-0' : 'space-y-4 overflow-y-auto'
              )}
              {...filtersContentProps}
              // React events bubble through portals: these also see the panel's popups
              onFocus={e => {
                const from = filtersFocus.current
                filtersFocus.current = e.target
                // Back from a popup that closed under the pointer (a pick): no
                // mouseleave will come, so arm the close check here.
                if (
                  from instanceof Node &&
                  !filtersRef.current?.contains(from) &&
                  filtersRef.current?.contains(e.target)
                )
                  filtersContentProps.onMouseLeave()
              }}
              onPointerDown={() => {
                filtersTouched.current = true
              }}
              onKeyDown={() => {
                filtersTouched.current = true
              }}
            >
              {filtersMenu ? (
                <>
                  <div className='min-h-0 flex-1 space-y-4 overflow-y-auto p-4'>{panel}</div>
                  {filtersFooter(
                    // only what is in the panel: the status buttons are in the row
                    [...moreChips.map(c => c.key), ...panelSelects.map(f => f.key)],
                    // the press on the button took the focus from the field: its text is applied
                    () => setFiltersOpen(false)
                  )}
                </>
              ) : (
                panel
              )}
            </PopoverContent>
          </Popover>
        )}

        {/* Trailing controls: one flex row spanning the mobile grid, transparent on desktop.
          Without this wrapper Refresh/Add become stretched grid cells while the server's HTML is on a phone. */}
        <div className='flex items-center gap-2 col-span-2 md:contents'>
          {!(showSearch && searchWidth === 'fill') && <TabToolbar.Spacer />}

          {showCounter && !actionsCollapsed && (
            <TabToolbar.Counter
              count={total}
              label={counter.label}
              countIncluded={counter.countIncluded}
              loading={loading}
            />
          )}

          {columnChooser(cn('h-8 shrink-0', desktopMenu && 'w-8 p-0'), !desktopMenu)}

          {/* Export (Excel/CSV/PDF, locale-aware) — the TabToolbar path had none since
            infinite became the default; DataTable's paginated toolbar always had it. */}
          {exportMenuProps && !desktopMenu && (
            <ExportMenu<TData> {...exportMenuProps} className='h-8' helpTarget={helpTargets?.export} />
          )}

          {/* A compact AdminHeader's actions (ListPage inside a section) */}
          <ListToolbarSlot />

          {!addAtEnd && addButton}

          {showRefresh && !desktopMenu && (
            <TabToolbar.Refresh onClick={onRefresh} loading={isFetching} helpTarget={helpTargets?.refresh} />
          )}

          {/* Third level: counter, export and refresh in one "⋯" menu */}
          {desktopMenu && (
            <ActionsMenu
              exportMenu={exportMenuProps}
              itemsAfter={toolbarMenu}
              trigger={
                <Button
                  variant='outline'
                  size='sm'
                  className='h-8 w-8 p-0 shrink-0'
                  aria-label={t('list.moreActions')}
                  title={t('list.moreActions')}
                  data-testid='list-actions-menu'
                  data-help-target={menuHelpTarget}
                >
                  <MoreHorizontal className='h-4 w-4' />
                </Button>
              }
            >
              {showCounter && actionsCollapsed && !loading && (
                <DropdownMenuLabel className='font-normal'>
                  <TabToolbar.Counter
                    count={total}
                    label={counter.label}
                    countIncluded={counter.countIncluded}
                    className='ml-0'
                  />
                </DropdownMenuLabel>
              )}
              {refreshItem}
            </ActionsMenu>
          )}

          {addAtEnd && addButton}
          {toolbarEnd}
        </div>
      </TabToolbar>

      {activeChips}
    </>
  )
}

/**
 * The "⋯" menu: the export menu with `children` on top when the list exports, else a plain menu of
 * `children`; the app's items (`itemsAfter`) last. Nothing when there is none of them.
 */
function ActionsMenu<TData>({
  exportMenu,
  trigger,
  children,
  itemsAfter,
}: {
  exportMenu: false | ExportMenuProps<TData>
  trigger: ReactNode
  children: ReactNode
  itemsAfter: ReactNode
}) {
  if (exportMenu)
    return (
      <ExportMenu<TData> {...exportMenu} trigger={trigger} itemsAfter={itemsAfter}>
        {children}
      </ExportMenu>
    )
  const own = Children.toArray(children).length > 0
  const others = Children.toArray(itemsAfter).length > 0
  if (!own && !others) return null
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-56'>
        {children}
        {own && others && <DropdownMenuSeparator />}
        {itemsAfter}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
