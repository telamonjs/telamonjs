'use client'

import {
  useRef,
  useEffect,
  useMemo,
  useCallback,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import {
  type Column,
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  type Row,
  type RowSelectionState,
  type SortingState,
  type Updater,
} from '@tanstack/react-table'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table'
import type { DataTableActionsConfig } from '../types/actions'
import { mobileDisplay, showsMainAction } from '../components/data/mobile-display'
import { useSpecialColumns } from './datatable/useSpecialColumns'
import { BulkActionsToolbar, type BulkAction } from './BulkActionsToolbar'
import {
  Loader2,
  List,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { Button } from '../ui/button'
import { cn } from '../utils'
import { renderIcon } from '../utils/icon'
import { isOwnRowClick, ROW_FOCUS_CLASS, rowKeyboardProps, rowLinkProps, SELECTED_ROW_CLASS } from './row-click'
import { RowLinkAnchor } from './row-link-anchor'
import {
  expandCellClass,
  OPEN_ROW_CLASS,
  useRowBoxWidth,
  useRowExpand,
  type RowExpandConfig,
} from './row-expand'
import { OpenRow, RowExpandProvider } from './row-expand-parts'
import { useRowGroups, type RowGroupConfig } from './row-group'
import { useRowNavigate } from './use-row-navigate'
import { columnWidth, unsizedColumn } from './column-width'
import { InfiniteListCard } from './InfiniteListCard'
import { useIsMobile } from '../hooks/use-mobile'
import { useActionsDisplay, useListDefaults } from '../providers/ListDefaultsProvider'
import { useTranslations } from 'next-intl'
import { useTelamonjsT, useText } from '../i18n/use-t'
import { isMessageRef, msg } from '../i18n/msg'
import { usesCount } from '../i18n/uses-count'
import type { I18nText } from '../i18n/msg'
import type { HeadingLevel } from '../ui/heading-level'
import { SkeletonTable } from '../components/skeletons/SkeletonTable'
import { useTableSorting, useDataTableActions } from '../stores/datatable-store'
import type { SortField } from '../types/pagination'
import { resolveSortColumnId } from './datatable/sort-field'
import {
  isPinnedActions,
  PINNED_BOX_CLASS,
  PINNED_CELL_CLASS,
  usePinnedActions,
} from './datatable/pinned-actions'

export interface InfiniteListProps<TData> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- public prop; columns mix heterogeneous cell value types per-column (tanstack-table idiom), `unknown` breaks TValue-contravariant assignability for typed ColumnDef<TData, string>[] etc.
  columns: ColumnDef<TData, any>[]
  data: TData[]
  total: number
  isLoading: boolean
  isFetchingNextPage: boolean
  hasNextPage: boolean
  fetchNextPage: () => void
  onRowClick?: (row: TData) => void
  /** Accessible name of a clickable row, e.g. `row => \`Open ${row.code}\``. Default: the row's text. */
  rowLabel?: (row: TData) => string | undefined
  /**
   * The page a row opens, as a link: click or Enter navigates, Ctrl/Cmd/Shift + click,
   * Ctrl/Cmd + Enter or a middle click open a new tab, and screen readers find a real link.
   * A row it answers `undefined` for keeps `onRowClick`. On cards, a tap navigates.
   */
  rowHref?: (row: TData) => string | undefined
  /**
   * The row shown as selected (the open record of a master-detail list): it gets
   * `aria-selected="true"`, `data-state="selected"` and the selected background.
   * Not the checkbox selection (`enableSelection`).
   */
  isRowSelected?: (row: TData) => boolean
  /**
   * Rows that open in place: an arrow column, and what `render` returns under the open
   * row (inside the card, with `mobileCards`). Rows need an `id`. A row scrolled far
   * away unmounts, its content included: keep in React Query what must outlive that.
   */
  expand?: RowExpandConfig<TData>
  /**
   * A heading whenever `key` changes from one row to the next (by week, by client). The rows
   * stay in the order they came: sort them by the same thing on the server.
   */
  groupBy?: RowGroupConfig<TData>
  actionsConfig?: DataTableActionsConfig<TData>
  tableId?: string
  emptyTitle?: string
  emptyDescription?: string
  /** Empty-state icon: a Lucide icon name. Default: a generic list icon. */
  emptyIcon?: string
  /** A button under the empty-state texts (create the first one, clear the search). */
  emptyAction?: ReactNode
  /**
   * Plural of the domain for the footer ("100 of 129 {label}"); same shape as
   * `list.toolbar.counterLabel`. A MessageRef whose message uses `{count}` receives the total and
   * renders on its own. Default: localized "items".
   */
  counterLabel?: I18nText | ((count: number) => string)
  /** Semantic level of the empty/error state title (default 2). Visual size is unchanged. */
  headingLevel?: HeadingLevel
  /**
   * Extra content in the status bar, after the counter (e.g. totals of the filtered list). A
   * function gets the selected rows (`enableSelection`), e.g. for the sum of the selection.
   */
  footerContent?: ReactNode | ((state: { selectedRows: TData[] }) => ReactNode)
  /**
   * Query error. Renders an error state with "Try again" instead of the empty
   * state (a failed request is not an empty list).
   */
  error?: string
  /** Title of the error state. Default: localized "Failed to load data". */
  errorTitle?: string
  /** "Try again" handler for the error state. */
  onRetry?: () => void
  className?: string
  estimatedRowHeight?: number
  /**
   * Renders a checkbox column (same one DataTable uses). The header checkbox
   * selects **all rows already loaded** — the infinite equivalent of "current
   * page"; rows not yet fetched are never selected. Selection is keyed by row
   * `id`: ids that leave the loaded data (refetch/invalidate) drop out of the
   * selection, exactly like DataTable.
   */
  enableSelection?: boolean
  /**
   * Bulk actions shown in the same `BulkActionsToolbar` DataTable uses
   * (`confirmDialog`/`variant` work identically). Requires `enableSelection`.
   * Selection is cleared after a successful action.
   */
  bulkActions?: BulkAction<TData>[]
  /**
   * Below 768px, render each row as a card instead of a table row
   * (`list.mobile: 'cards'` in ListPage). The default card takes its lines
   * from the columns' `meta.mobile`; row actions collapse into the "..."
   * menu; a tap does what a row click does. Desktop unchanged.
   */
  mobileCards?: boolean
  /** Card used instead of the default one when `mobileCards` is on (ListPage `cardComponent`). */
  cardComponent?: ComponentType<{
    data: TData
    onClick?: (data: TData) => void
  }>
}

/** Estimate, until it is measured with the first row of its group */
const GROUP_HEADING_HEIGHT = 32

export function InfiniteList<TData>({
  columns,
  data,
  total,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  fetchNextPage,
  onRowClick,
  rowLabel,
  rowHref,
  isRowSelected,
  expand,
  groupBy,
  actionsConfig,
  tableId,
  emptyTitle: emptyTitleProp,
  emptyDescription: emptyDescriptionProp,
  emptyIcon,
  emptyAction,
  counterLabel,
  headingLevel = 2,
  footerContent,
  error,
  errorTitle,
  onRetry,
  className,
  estimatedRowHeight = 36,
  enableSelection = false,
  bulkActions = [],
  mobileCards = false,
  cardComponent,
}: InfiniteListProps<TData>) {
  const t = useTelamonjsT()
  const { uppercaseHeaders = true } = useListDefaults()
  const navigate = useRowNavigate()
  // Cards have no link semantics: a tap on a row with a page goes there, the others do the row click
  const cardClick = rowHref
    ? (row: TData) => {
        const href = rowHref(row)
        if (href) navigate(href)
        else onRowClick?.(row)
      }
    : onRowClick
  const text = useText()
  const tAll = useTranslations()
  const Heading = `h${headingLevel}` as const
  const emptyTitle = emptyTitleProp ?? t('list.empty')
  const emptyDescription =
    emptyDescriptionProp ?? t('list.emptyDescriptionNewItem')
  // Footer counter: ICU messages only, the domain label is a value, never concatenated
  const footerCounter = (() => {
    const count = data.length
    if (!counterLabel) return t('data.itemsOfTotal', { count, total })
    if (typeof counterLabel === 'function') {
      return t('data.itemsOfTotalLabel', {
        count,
        total,
        label: counterLabel(total),
      })
    }
    if (
      isMessageRef(counterLabel) &&
      usesCount(
        tAll.has(counterLabel.key as never)
          ? tAll.raw(counterLabel.key as never)
          : null
      )
    ) {
      const counted =
        text(msg(counterLabel.key, { ...counterLabel.values, count: total })) ??
        ''
      return t('data.itemsOfTotalCounted', { count, counted })
    }
    return t('data.itemsOfTotalLabel', {
      count,
      total,
      label: text(counterLabel) ?? '',
    })
  })()
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const isMobile = useIsMobile()
  const cardMode = mobileCards && isMobile
  // A card has little room: the row actions go to the "..." menu, but for `maxInlineMobile` of them
  const maxInlineMobile = useActionsDisplay(actionsConfig?.display)?.maxInlineMobile
  const rowActionsConfig = useMemo(
    () =>
      cardMode && actionsConfig
        ? {
            ...actionsConfig,
            display: mobileDisplay({ ...actionsConfig.display, maxInlineMobile }),
          }
        : actionsConfig,
    [cardMode, actionsConfig, maxInlineMobile]
  )

  // Auto-inject selection (first) + actions (last) columns — shared with DataTable
  const finalColumns = useSpecialColumns({
    columns,
    enableRowSelection: enableSelection,
    enableBulkActions: false,
    enableSelection,
    enableExpand: Boolean(expand),
    enableActions: true,
    actionsConfig: rowActionsConfig,
  })

  // ponytail: local state, not the datatable-store — nothing outside reads it
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  // Sorting state from Zustand store (only when tableId is provided)
  const storeSorting = useTableSorting(tableId ?? '')
  const { setSorting: setStoreSorting } = useDataTableActions(tableId ?? '')

  // A stored data path (dotted defaultSortBy, saved view) resolves to its column id
  const sorting: SortingState = useMemo(
    () =>
      storeSorting.map(s => ({
        id: resolveSortColumnId(s.field, columns),
        desc: s.order === 'desc',
      })),
    [storeSorting, columns]
  )

  const handleSortingChange = useCallback(
    (updater: Updater<SortingState>) => {
      if (!tableId) return
      const newSorting =
        typeof updater === 'function' ? updater(sorting) : updater
      const sortFields: SortField[] = newSorting.map(s => ({
        field: s.id,
        order: s.desc ? ('desc' as const) : ('asc' as const),
      }))
      setStoreSorting(sortFields)
    },
    [tableId, sorting, setStoreSorting]
  )

  // eslint-disable-next-line react-hooks/incompatible-library -- useReactTable() returns functions the compiler can't memoize; 'use no memo' above documents the opt-out but this eslint-plugin-react-hooks version still reports the diagnostic regardless (verified empirically), so the disable is the only way to silence it.
  const table = useReactTable({
    data,
    columns: finalColumns,
    defaultColumn: unsizedColumn,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row: TData) =>
      (row as Record<string, unknown>).id?.toString() ?? '',
    state: { sorting, rowSelection },
    manualSorting: true,
    onSortingChange: tableId ? handleSortingChange : undefined,
    enableMultiSort: false,
    enableSortingRemoval: false,
    enableRowSelection: enableSelection,
    onRowSelectionChange: setRowSelection,
  })

  const { rows } = table.getRowModel()
  const rowExpand = useRowExpand(expand, actionsConfig?.rowLabelKey)
  const rowGroups = useRowGroups(groupBy, rows)
  // Only ids present in the loaded data count (stale ids are ignored)
  const selectedRows = table.getSelectedRowModel().rows
  const selectedCount = selectedRows.length
  const clearSelection = useCallback(() => setRowSelection({}), [])

  const itemKey = useCallback((index: number) => rows[index]?.id || index, [rows])
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollContainerRef.current,
    // the heading of a group is measured with its first row
    estimateSize: index =>
      (cardMode ? 112 : estimatedRowHeight) + (rowGroups?.startsAt(index) ? GROUP_HEADING_HEIGHT : 0),
    overscan: 10,
    // Measures the real height of each rendered row (via ref on the <tr>s).
    // Without this, rows taller than the estimate make the browser's scroll
    // anchoring fight the virtualizer → scrollbar oscillating in a loop.
    measureElement: el => el.getBoundingClientRect().height,
    // An open row keeps its height when a refetch moves it to another index
    getItemKey: expand || groupBy ? itemKey : undefined,
  })

  // The content of an open row above the screen can grow (its data arrived) or go away
  // (`mode: 'single'`) at any time: the scroll follows, or the rows on screen would jump.
  // The virtualizer's default does not while scrolling up.
  const unevenRows = Boolean(expand || groupBy)
  useEffect(() => {
    if (!unevenRows) return
    virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item, _delta, instance) => {
      const top = instance.scrollOffset ?? 0
      // the first measure replaces an estimate: a row that starts above the screen counts too
      return instance.itemSizeCache.has(item.key) ? item.end <= top : item.start < top
    }
    return () => {
      virtualizer.shouldAdjustScrollPositionOnItemSizeChange = undefined
    }
  }, [virtualizer, unevenRows])

  const virtualRows = virtualizer.getVirtualItems()
  const totalSize = virtualizer.getTotalSize()

  const showsTable = !cardMode && !isLoading && data.length > 0
  usePinnedActions(scrollContainerRef, showsTable)
  useRowBoxWidth(scrollContainerRef, showsTable && unevenRows)

  // IntersectionObserver for sentinel element. Implicit root (viewport): it is
  // clipped by every scrolling ancestor, the list's own container included, so
  // a bounded list behaves as before. With the container as root, a container
  // without a height limit (it grows with its rows) always "contained" the
  // sentinel, and each observer re-created after a fetch fetched again, down
  // to the last page.
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage()
        }
      },
      // scrollMargin: the 200px head start inside the scroll container too
      // (rootMargin only grows the viewport); ignored where unsupported
      {
        root: null,
        rootMargin: '200px',
        scrollMargin: '200px',
      } as IntersectionObserverInit
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  // Development only: a container as tall as its rows and taller than the
  // screen has no height limit, so the virtualizer renders every row.
  const warnedUnboundedRef = useRef(false)
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || warnedUnboundedRef.current)
      return
    const el = scrollContainerRef.current
    if (
      el &&
      el.clientHeight > window.innerHeight &&
      el.scrollHeight <= el.clientHeight
    ) {
      warnedUnboundedRef.current = true
      console.warn(
        '[telamonjs] InfiniteList: the scroll container has no height limit, so every loaded row is rendered. Give the list a height-bounded parent (a flex column with min-h-0, or mobileFill on AdminPortal/ContentPortal).'
      )
    }
  }, [data.length])

  if (isLoading) {
    return (
      <div className={cn('flex-1 min-h-0 overflow-hidden', className)}>
        <Table>
          <SkeletonTable columns={columns} rows={10} />
        </Table>
      </div>
    )
  }

  if (error && data.length === 0) {
    return (
      <div
        role='alert'
        className={cn(
          'flex-1 min-h-0 flex flex-col items-center justify-center text-center p-8',
          className
        )}
      >
        <AlertCircle className='h-8 w-8 text-destructive/70' />
        <Heading className='mt-2 text-sm font-semibold'>
          {errorTitle ?? t('dialog.loadDataError')}
        </Heading>
        <p className='mt-1 text-sm text-muted-foreground'>{error}</p>
        {onRetry && (
          <Button
            variant='outline'
            size='sm'
            className='mt-4'
            onClick={onRetry}
            data-testid='list-retry'
          >
            <RefreshCw className='mr-2 h-4 w-4' />
            {t('common.retry')}
          </Button>
        )}
      </div>
    )
  }

  if (data.length === 0) {
    return (
      <div
        className={cn(
          'flex-1 min-h-0 flex flex-col items-center justify-center text-center p-8',
          className
        )}
      >
        {emptyIcon ? (
          renderIcon(emptyIcon, 'h-8 w-8 text-muted-foreground/50')
        ) : (
          <List className='h-8 w-8 text-muted-foreground/50' />
        )}
        <Heading className='mt-2 text-sm font-semibold [overflow-wrap:anywhere]'>{emptyTitle}</Heading>
        <p className='mt-1 text-sm text-muted-foreground'>{emptyDescription}</p>
        {emptyAction && <div className='mt-4'>{emptyAction}</div>}
      </div>
    )
  }

  const cellClass = (column: Column<TData, unknown>) =>
    cn(
      'py-1.5 px-3 text-xs whitespace-nowrap tabular-nums',
      isPinnedActions(column) && PINNED_CELL_CLASS,
      expandCellClass(column)
    )

  const paddingTop = virtualRows.length > 0 && virtualRows[0].start > 0 && (
    <tr>
      <td style={{ height: virtualRows[0].start }} />
    </tr>
  )
  const paddingBottom = virtualRows.length > 0 && (
    <tr>
      <td
        style={{
          height: totalSize - virtualRows[virtualRows.length - 1].end,
        }}
      />
    </tr>
  )

  const renderRow = (
    row: Row<TData>,
    rowClass: string | undefined,
    measure?: { ref: (el: Element | null) => void; 'data-index': number }
  ) => {
    const href = rowHref?.(row.original)
    const label = rowLabel?.(row.original)
    const selected = isRowSelected?.(row.original) || undefined
    return (
      <TableRow
        key={row.id}
        {...measure}
        aria-selected={selected}
        data-state={selected && 'selected'}
        className={cn(
          'border-0 transition-colors hover:bg-primary/5',
          rowClass,
          (onRowClick || href) && cn('cursor-pointer', ROW_FOCUS_CLASS),
          selected && SELECTED_ROW_CLASS
        )}
        onClick={e => {
          if (isOwnRowClick(e)) onRowClick?.(row.original)
        }}
        {...rowKeyboardProps(
          onRowClick && (() => onRowClick(row.original)),
          label
        )}
        {...(href && rowLinkProps(href, navigate, label ?? t('common.openRecord')))}
      >
        {row.getVisibleCells().map((cell, index) => (
          <TableCell key={cell.id} className={cellClass(cell.column)} style={columnWidth(cell.column.columnDef)}>
            {index === 0 && href && (
              <RowLinkAnchor href={href} label={label ?? t('common.openRecord')} />
            )}
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </TableCell>
        ))}
      </TableRow>
    )
  }

  const list = (
    <div className={cn('flex-1 min-h-0 flex flex-col', className)}>
      {enableSelection && selectedCount > 0 && bulkActions.length > 0 && (
        <div className='flex-shrink-0 px-3 py-2'>
          <BulkActionsToolbar
            selectedCount={selectedCount}
            selectedRows={selectedRows.map(row => row.original)}
            actions={bulkActions}
            onClearSelection={clearSelection}
          />
        </div>
      )}
      <div
        ref={scrollContainerRef}
        tabIndex={0}
        role='region'
        aria-label={t('list.recordsRegion')}
        className={cn(
          'flex-1 min-h-0 overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          PINNED_BOX_CLASS,
          // the surface of the pinned cells, whatever the list sits on
          'data-[pin-actions]:bg-background'
        )}
        // The virtualizer manages positions; native scroll anchoring
        // conflicts with the virtual paddings and causes scrollbar jitter
        style={{ overflowAnchor: 'none' }}
      >
        {cardMode ? (
          <div className='px-3 pt-2'>
            {virtualRows.length > 0 && virtualRows[0].start > 0 && (
              <div style={{ height: virtualRows[0].start }} />
            )}
            {virtualRows.map(virtualRow => {
              const row = rows[virtualRow.index]
              return (
                <div
                  key={row.id}
                  ref={virtualizer.measureElement}
                  data-index={virtualRow.index}
                  className='pb-2'
                >
                  {rowGroups?.startsAt(virtualRow.index) && (
                    <Heading className='pb-2 pt-1 text-xs font-semibold text-muted-foreground [overflow-wrap:anywhere]'>
                      {rowGroups.heading(virtualRow.index)}
                    </Heading>
                  )}
                  <InfiniteListCard
                    row={row}
                    onRowClick={cardClick}
                    rowLabel={rowLabel}
                    cardComponent={cardComponent}
                    actionsBelow={!!maxInlineMobile && !!actionsConfig && showsMainAction(actionsConfig)}
                  />
                </div>
              )
            })}
            {virtualRows.length > 0 && (
              <div
                style={{
                  height: totalSize - virtualRows[virtualRows.length - 1].end,
                }}
              />
            )}
          </div>
        ) : (
          /* border-separate fixes position:sticky on thead in Chrome (border-collapse breaks it) */
          <Table className='border-separate border-spacing-0'>
            <TableHeader className='sticky top-0 z-10 bg-background [&_tr]:border-b-0'>
              {table.getHeaderGroups().map(headerGroup => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map(header => (
                    <TableHead
                      key={header.id}
                      data-pinned={isPinnedActions(header.column) || undefined}
                      className={cn(
                        'h-8 px-3 text-xs font-medium text-muted-foreground border-b border-border/50',
                        uppercaseHeaders && 'uppercase tracking-wider',
                        tableId &&
                          header.column.getCanSort() &&
                          'cursor-pointer select-none hover:text-foreground',
                        isPinnedActions(header.column) && PINNED_CELL_CLASS,
                        expandCellClass(header.column)
                      )}
                      style={columnWidth(header.column.columnDef)}
                      onClick={
                        tableId
                          ? header.column.getToggleSortingHandler()
                          : undefined
                      }
                    >
                      {header.isPlaceholder ? null : (
                        <div className='flex items-center gap-1'>
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {tableId &&
                            header.column.getCanSort() &&
                            (header.column.getIsSorted() === 'desc' ? (
                              <ArrowDown className='h-3 w-3' />
                            ) : header.column.getIsSorted() === 'asc' ? (
                              <ArrowUp className='h-3 w-3' />
                            ) : (
                              <ArrowUpDown className='h-3 w-3 opacity-30' />
                            ))}
                        </div>
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            {rowExpand || rowGroups ? (
              <>
                <tbody>{paddingTop}</tbody>
                {/* One <tbody> per item: the row, its group's heading and what it opened are measured as one */}
                {virtualRows.map(({ index }) => {
                  const row = rows[index]
                  const open = rowExpand?.isOpen(row)
                  return (
                    <tbody
                      key={row.id}
                      ref={virtualizer.measureElement}
                      data-index={index}
                      id={open && rowExpand?.layout === 'rows' ? rowExpand.contentId(row) : undefined}
                    >
                      {rowGroups?.startsAt(index) && (
                        <tr>
                          <th scope='rowgroup' colSpan={row.getVisibleCells().length} className='p-0 text-left'>
                            {/* sticky, as wide as the scroll box (as OpenRow): a wide table scrolls behind it */}
                            <div className='sticky left-0 z-0 w-[var(--row-box,100%)] whitespace-normal border-b border-border/50 px-3 pb-1 pt-3 text-xs font-semibold'>
                              {rowGroups.heading(index)}
                            </div>
                          </th>
                        </tr>
                      )}
                      {/* striped by item: the sub-rows would shift `even:` */}
                      {renderRow(row, open ? OPEN_ROW_CLASS : index % 2 === 1 ? 'bg-muted/40' : undefined)}
                      {open && <OpenRow row={row} cellClass={cellClass} />}
                    </tbody>
                  )
                })}
                <tbody>{paddingBottom}</tbody>
              </>
            ) : (
              <TableBody>
                {paddingTop}
                {virtualRows.map(({ index }) =>
                  renderRow(rows[index], 'even:bg-muted/40', {
                    ref: virtualizer.measureElement,
                    'data-index': index,
                  })
                )}
                {paddingBottom}
              </TableBody>
            )}
          </Table>
        )}

        {/* Sentinel for IntersectionObserver + loading indicator */}
        <div
          ref={sentinelRef}
          data-testid='infinite-list-sentinel'
          className='h-1'
        />
        {isFetchingNextPage && (
          <div className='flex items-center justify-center py-4'>
            <Loader2 className='h-5 w-5 animate-spin text-muted-foreground' />
            <span className='ml-2 text-sm text-muted-foreground'>
              {t('common.loading')}
            </span>
          </div>
        )}
      </div>

      {/* Status bar */}
      <div className='flex-shrink-0 flex items-center justify-between gap-3 px-3 py-1 border-t bg-muted/30 text-xs text-muted-foreground'>
        <span className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 [overflow-wrap:anywhere]'>
          <span>{footerCounter}</span>
          {typeof footerContent === 'function'
            ? footerContent({ selectedRows: selectedRows.map(row => row.original) })
            : footerContent}
          {selectedCount > 0 && (
            <span
              className='font-medium text-foreground'
              data-testid='infinite-list-selection-counter'
            >
              {t('data.loadedOfTotal', {
                selected: selectedCount,
                loaded: data.length,
              })}
            </span>
          )}
        </span>
        {isFetchingNextPage && (
          <span className='flex shrink-0 items-center gap-1'>
            <Loader2 className='h-3 w-3 animate-spin' />
            {t('common.loading')}
          </span>
        )}
        {!hasNextPage && data.length > 0 && !isFetchingNextPage && (
          <span className='shrink-0'>{t('pagination.allLoaded')}</span>
        )}
      </div>
    </div>
  )
  return <RowExpandProvider value={rowExpand}>{list}</RowExpandProvider>
}
