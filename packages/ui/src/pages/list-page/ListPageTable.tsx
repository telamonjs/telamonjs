'use client'

import { useEffect, useMemo, type ComponentType, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { DataTable } from '../../data/DataTable'
import { InfiniteList } from '../../data/InfiniteList'
import { ListStatusBar } from '../../data/ListStatusBar'
import { useExpandUnlessReorder } from '../../data/row-expand'
import type { UseInfiniteListQueryReturn } from '../../hooks/useInfiniteListQuery'
import type { DataTableActionsConfig } from '../../types/actions'
import type { ListConfig } from '../../types/crud'
import type { ColumnFilterConfig } from '../../types/filters'
import type { BulkAction } from '../../data/BulkActionsToolbar'
import type { DataTableExportMenuProps, DataTableReorder } from '../../data/datatable/types'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { actionGranted } from '../../components/data/action-access'
import { useListDefaults } from '../../providers/ListDefaultsProvider'
import { usePermissionChecker } from '../../providers/PermissionsProvider'
import { Button } from '../../ui/button'
import { prefetchCreateDialog } from './prefetch-create-dialog'
import { resolveColumns } from './resolve-columns'
import type { ActiveFilterChip, ListPageProps } from './types'
import type { I18nText } from '../../i18n/msg'

interface ListPageTableProps<TData> {
  list: ListConfig<TData>
  /** Status bar extra (infinite scroll, `reorder`) — ListPage `footerContent` */
  footerContent?: ListPageProps<TData>['footerContent']
  data: TData[]
  total: number
  loading: boolean
  error: string | undefined
  errorAt?: number
  tableId: string
  page: number
  pageSize: number
  isServerSidePagination: boolean
  filterOptions: ColumnFilterConfig
  enableBulkActions: boolean
  bulkActions: BulkAction<TData>[]
  headerActions: NonNullable<ListPageProps<TData>['headerActions']>
  cardComponent?: ComponentType<{
    data: TData
    onClick?: (data: TData) => void
  }>
  /** When true, hides DataTable toolbar/title (container with embedded toolbar) */
  embedded: boolean
  /** True when embedded mode with list.infiniteScroll enabled */
  isInfiniteScroll: boolean
  infiniteQuery: UseInfiniteListQueryReturn<TData>
  /** True when `list.onAdd` or dialogs.create survives permissions/form (enables the Add button and the "start by adding" empty copy) */
  hasCreateDialog: boolean
  /** Already resolved: undefined when no view dialog is configured */
  onRowClick: ((row: TData) => void) | undefined
  /** Per-row title of what the row click opens; names the row "Open <title>" */
  rowTitle?: (row: TData) => I18nText
  /** Per-row title of the view dialog, whatever the row click does; names the arrow of `list.expand` */
  viewTitle?: (row: TData) => I18nText
  actionsConfig: DataTableActionsConfig<TData> | undefined
  onRefresh: () => Promise<void>
  /** Export menu props (`useListPageExport`); undefined = no export */
  exportMenu?: DataTableExportMenuProps<TData>
  onAdd: () => void
  /** Search or filters active → "no results" copy instead of "start by adding". */
  hasActiveQuery?: boolean
  /** The search applied, named in the "no results" title. */
  search?: string
  /** "Clear search and filters" of the "no results" state; undefined when there is nothing to clear. */
  onClearQuery?: () => void
  /** The filters the list query applies (keyed by filter key), for `list.reorder`. */
  activeFilters?: Record<string, unknown>
  /** The Filters panel's chips (ListPage `activeFilters`), for `list.reorder`. */
  panelFilters?: ActiveFilterChip[]
}

/**
 * ListPageTable - Table render for ListPage (internal)
 *
 * Decision tree:
 * - isInfiniteScroll (embedded or standalone): renders InfiniteList (virtualised).
 *   Embedded mode: toolbar lives above in ListPage; standalone mode: ListPageToolbar
 *   is rendered by ListPage itself above this component.
 * - paginated embedded: DataTable without toolbar/title (toolbar provided by parent).
 * - paginated standalone: DataTable with full toolbar + title section.
 *
 * @internal Extracted from ListPage during the god-component decomposition.
 */
export function ListPageTable<TData>({
  list,
  footerContent,
  data,
  total,
  loading,
  error,
  errorAt,
  tableId,
  page,
  pageSize,
  isServerSidePagination,
  filterOptions,
  enableBulkActions,
  bulkActions,
  headerActions,
  cardComponent,
  embedded,
  isInfiniteScroll,
  infiniteQuery,
  hasCreateDialog,
  onRowClick,
  rowTitle,
  viewTitle,
  actionsConfig,
  onRefresh,
  exportMenu,
  onAdd,
  hasActiveQuery = false,
  search = '',
  onClearQuery,
  activeFilters = {},
  panelFilters = [],
}: ListPageTableProps<TData>) {
  const t = useTelamonjsT()
  // A search/filter with no match is not an empty list: don't say "start by adding".
  const text = useText()
  // Custom empty texts only apply without an active search/filter.
  const query = search.trim()
  const emptyTitle = hasActiveQuery
    ? query
      ? t('list.noResultsFor', { query })
      : t('list.noResults')
    : (text(list.emptyTitle) ?? t('list.empty'))
  // Only invite adding when the "New" button exists (same `hasCreateDialog` decision)
  const emptyDescription = hasActiveQuery
    ? t('list.noResultsDescription')
    : (text(hasCreateDialog ? list.emptyDescription : (list.emptyDescriptionReadOnly ?? list.emptyDescription)) ??
      t(hasCreateDialog ? 'list.emptyDescriptionNewItem' : 'list.emptyDescriptionNoCreate'))
  const createLabel = text(list.createLabel)
  // `null`, not `undefined`: that would keep the DataTable's own "Add item"
  let emptyAction: ReactNode = null
  if (hasActiveQuery) {
    emptyAction = onClearQuery && (
      <Button variant='outline' size='sm' onClick={onClearQuery} data-testid='list-clear-query'>
        {t('list.clearSearchAndFilters')}
      </Button>
    )
  } else if (list.emptyAction !== undefined) {
    emptyAction = list.emptyAction
  } else if (hasCreateDialog && list.toolbar?.showAdd !== false) {
    // The toolbar's create button again: the paginated table's own toolbar says "Add"
    const prefetch = list.onAdd ? undefined : prefetchCreateDialog
    const ownToolbar = isInfiniteScroll || embedded || list.reorder
    emptyAction = (
      <Button
        variant='outline'
        size='sm'
        onClick={onAdd}
        onMouseEnter={prefetch}
        onFocus={prefetch}
        data-testid='table-empty-add-item'
      >
        <Plus className='mr-2 h-4 w-4' />
        {createLabel ?? (ownToolbar ? t('common.create') : t('list.add'))}
      </Button>
    )
  }
  const retry = () => void onRefresh()
  // `meta.exportOnly` columns feed only the export (ListPageToolbar)
  const columns = useMemo(
    () =>
      resolveColumns(
        list.columns.filter(c => !c.meta?.exportOnly),
        text
      ),
    [list.columns, text]
  )
  // A bulk action that succeeds changed server state: refetch the list so the
  // rows reflect it (same guarantee custom row actions already have). Handlers
  // that return { success: false } or throw leave the list as is; so does an
  // `undo` that throws.
  // `permission` is decided here with the row actions' checker (the config's
  // `can`/`userPermissions`, else the PermissionsProvider) and then dropped,
  // so the toolbar doesn't ask the provider again.
  const providerCan = usePermissionChecker()
  const refreshingBulkActions = useMemo<BulkAction<TData>[]>(
    () =>
      bulkActions
        .filter(action =>
          actionGranted(
            action.permission,
            actionsConfig?.userPermissions,
            actionsConfig?.can,
            providerCan
          )
        )
        .map(({ permission: _granted, undo, ...action }) => ({
          ...action,
          handler: async (rows: TData[]) => {
            const result = await action.handler(rows)
            if (result?.success !== false && !result?.cancelled) await onRefresh()
            return result
          },
          undo:
            undo &&
            (async (batchId: string | undefined, rows: TData[]) => {
              await undo(batchId, rows)
              await onRefresh()
            }),
        })),
    [bulkActions, onRefresh, actionsConfig?.userPermissions, actionsConfig?.can, providerCan]
  )

  // list.reorder: for whoever has its permission; off while a filter (other than
  // `within`) or a page that does not hold every row changes what the rows show
  const listReorder = list.reorder
  const reorderGranted =
    listReorder !== undefined &&
    actionGranted(listReorder.permission, actionsConfig?.userPermissions, actionsConfig?.can, providerCan)
  const within = listReorder?.within
  const otherFilter =
    Object.keys(activeFilters).some(key => key !== within) ||
    panelFilters.some(f => !f.isAll && f.key !== within && (f.apiKey ?? f.key) !== within)
  // `||`: `disabled: false` is "no reason of mine", the rows can still be a subset
  const reorderOff =
    listReorder?.disabled ||
    (listReorder?.partial
      ? undefined // the server keeps the rows a filter or the page hides
      : otherFilter
        ? t('data.reorderOffFilters')
        : total > data.length
          ? t('data.reorderOffPage')
          : undefined)
  const reorderLabel = listReorder?.getLabel
  const reorder: DataTableReorder<TData> | undefined =
    listReorder && reorderGranted
      ? {
          onReorder: async ids => {
            await listReorder.onReorder(ids)
            await onRefresh()
          },
          getLabel: reorderLabel && (row => text(reorderLabel(row)) ?? ''),
          disabled: reorderOff,
          partial: listReorder.partial,
        }
      : undefined

  // ponytail: try/catch because the title fn is written for the fetched item; a list row may lack its fields
  const titleOf = (title: (row: TData) => I18nText, row: TData) => {
    try {
      return text(title(row))
    } catch {
      return undefined
    }
  }
  const rowLabel = rowTitle
    ? (row: TData) => {
        const title = titleOf(rowTitle, row)
        return title ? t('list.openRow', { title }) : undefined
      }
    : undefined

  // a reorderable list shows the saved order: no column sort to click
  const tableColumns = useMemo(
    () => (listReorder ? columns.map(c => ({ ...c, enableSorting: false })) : columns),
    [columns, listReorder]
  )

  const listExpand = useExpandUnlessReorder(list.expand, listReorder !== undefined)
  const expand = listExpand && viewTitle
    ? {
        ...listExpand,
        rowLabel: (row: TData) => text(listExpand.rowLabel?.(row)) || titleOf(viewTitle, row),
      }
    : listExpand

  const groupsIgnored = list.groupBy !== undefined && !isInfiniteScroll
  useEffect(() => {
    if (!groupsIgnored || process.env.NODE_ENV === 'production') return
    console.warn('[telamonjs] `list.groupBy` is ignored on a paginated list and on one with `reorder`: it needs the infinite list.')
  }, [groupsIgnored])

  // DataTable props shared by the embedded and standalone renders
  const sharedTableProps = {
    columns: tableColumns,
    data,
    tableId,
    title: text(list.title) ?? '',
    description: text(list.description) ?? '',
    searchPlaceholder: text(list.searchPlaceholder) || t('list.search'),
    loading,
    error,
    errorAt,
    emptyTitle,
    emptyDescription,
    emptyIcon: list.emptyIcon,
    emptyAction: emptyAction ?? null,
    errorTitle: text(list.errorTitle),
    enableSearch: true,
    enableFilters: true,
    filterOptions,
    enableExport: Boolean(exportMenu),
    exportMenuProps: exportMenu,
    enableAdd: hasCreateDialog,
    addLabel: createLabel,
    enableRefresh: true,
    enableColumnVisibility: true,
    enableSelection: enableBulkActions,
    // a reorderable list holds every row on one page: no pager unless some do not fit
    enablePagination: !listReorder || total > data.length,
    enableDensity: true,
    enableBulkActions,
    pageSize,
    onRefresh,
    onAdd,
    bulkActions: refreshingBulkActions,
    headerActions,
    className: 'w-full',
    frame: list.frame,
    cardComponent,
    manualPagination: isServerSidePagination,
    pageCount: isServerSidePagination ? Math.ceil(total / pageSize) : undefined,
    currentPage: isServerSidePagination ? page : undefined,
    totalItems: isServerSidePagination ? total : undefined,
    onRowClick,
    rowLabel,
    rowHref: list.rowHref,
    rowClickNavigation: list.rowClickNavigation,
    enableActions: true,
    actionsConfig,
    reorder,
    expand,
  }

  // A reorderable list looks like every other list, unless it asks for the frame of a paginated table
  const listDefaults = useListDefaults()
  const listFrame = list.frame ?? listDefaults.frame
  const listLook = listReorder !== undefined && listFrame !== true

  // Infinite scroll path: same component for both embedded and standalone.
  // The parent (ListPage) ensures the root container has flex + h-full so
  // InfiniteList has a fixed-height scroll container to work with.
  // A reorderable list borrows its loading, error and empty states.
  if (isInfiniteScroll || (listLook && (loading || (data.length === 0 && (error || total === 0))))) {
    const query = isInfiniteScroll
      ? infiniteQuery
      : { data, total, isLoading: loading, isFetchingNextPage: false, hasNextPage: false, fetchNextPage: () => {}, error, errorAt }
    return (
      <InfiniteList
        columns={tableColumns}
        data={query.data}
        total={query.total}
        isLoading={query.isLoading}
        isFetchingNextPage={query.isFetchingNextPage}
        hasNextPage={query.hasNextPage}
        fetchNextPage={query.fetchNextPage}
        onRowClick={onRowClick}
        rowLabel={rowLabel}
        rowHref={list.rowHref}
        expand={expand}
        groupBy={list.groupBy}
        actionsConfig={actionsConfig}
        tableId={tableId}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        emptyIcon={list.emptyIcon}
        emptyAction={emptyAction}
        errorTitle={text(list.errorTitle)}
        counterLabel={list.toolbar?.counterLabel}
        footerContent={footerContent}
        statusBar={list.statusBar}
        error={query.error}
        errorAt={query.errorAt}
        onRetry={retry}
        enableSelection={enableBulkActions}
        bulkActions={refreshingBulkActions}
        mobileCards={list.mobile === 'cards'}
        cardComponent={cardComponent}
      />
    )
  }

  if (listLook) {
    return (
      <DataTable
        {...sharedTableProps}
        error={undefined}
        hideToolbar
        hideTitleSection
        enableMobileCards={list.mobile === 'cards'}
        listStatusBar={({ off = t('data.reorderHint'), selectedRows }) => (
          <ListStatusBar
            count={data.length}
            total={total}
            counterLabel={list.toolbar?.counterLabel}
            selected={selectedRows.length}
            config={list.statusBar}
            end={reorder && off && <span>{off}</span>}
          >
            {typeof footerContent === 'function' ? footerContent({ selectedRows }) : footerContent}
          </ListStatusBar>
        )}
      />
    )
  }

  // Paginated embedded, and a framed reorderable list: ListPage renders the toolbar above.
  if (embedded || listReorder) {
    return (
      <div
        tabIndex={0}
        role='region'
        aria-label={t('list.recordsRegion')}
        className='flex-1 min-h-0 overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
      >
        <DataTable {...sharedTableProps} hideToolbar hideTitleSection />
      </div>
    )
  }

  // Paginated standalone: full DataTable with built-in toolbar + title.
  // The region takes the focus only from code: after a row is deleted from its own dialog.
  return (
    <div
      tabIndex={-1}
      role='region'
      aria-label={t('list.recordsRegion')}
      className='rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
    >
      <DataTable
        {...sharedTableProps}
        hideToolbar={false}
        hideTitleSection={false}
      />
    </div>
  )
}
