'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useTableColumnFilters,
  useTableSorting,
  useTableGlobalFilter,
  useTablePage,
  useTablePageSize,
  useDataTableActions,
  useDataTableStore,
} from '../stores/datatable-store'
import { withComponent } from '../utils/logger'
import { ErrorBoundary } from '../components/utilities/ErrorBoundary'
import type { FormSection } from '../components/forms/AdminForm'
import { useCrudMutations } from '../hooks/useCrudMutations'
import type { CrudConfigWithAnyForm, ToolbarConfig } from '../types/crud'
import { ColumnFilterConfig } from '../types/filters'
import type { ListPageProps, ListQueryState } from './list-page/types'
import { useUrlSync } from '../hooks/useUrlSync'
import {
  useListPageUrlSync,
  tableStateFromUrl,
  listParamKeys,
} from './list-page/useListPageUrlSync'
import { useListPageToolbar, toolbarQueryFilters } from './list-page/useListPageToolbar'
import { useFilterCounts } from './list-page/useFilterCounts'
import { useListPageData } from './list-page/useListPageData'
import { useListPageDialogs } from './list-page/useListPageDialogs'
import { useViewNavigation } from './list-page/useViewNavigation'
import { useListPageActions } from './list-page/useListPageActions'
import { ListPageToolbar } from './list-page/ListPageToolbar'
import { ListPageTable } from './list-page/ListPageTable'
import { ListPageDialogs } from './list-page/ListPageDialogs'
import { useListPageExport } from './list-page/useListPageExport'
import { applyCrudPermissions } from './list-page/apply-crud-permissions'
import { usePermissionChecker } from '../providers/PermissionsProvider'
import { underDefaults, useListDefaults } from '../providers/ListDefaultsProvider'
import { toSortParam } from '../data/datatable/sort-field'
import { toListQueryParams } from '../types/pagination'
import {
  ListToolbarSlotContext,
  NestedHeaderContext,
  useInSection,
  type ListToolbarSlotValue,
} from '../layouts/shell/SectionContext'

const logger = withComponent('ListPage')

/**
 * ListPage - Complete list page driven by a single `CrudConfig`.
 *
 * @category Pages
 * @status stable
 *
 * @description
 * Renders the toolbar (search, filters, actions), the table (infinite scroll by
 * default, or paginated), row actions and the create/edit/view/delete dialogs,
 * all from one `CrudConfig` object. Data comes from React Query:
 * `config.query.queryFn` must resolve a `PaginatedResponse<T>` and each
 * `config.mutations.*.mutationFn` must resolve `{ success, data? }`.
 *
 * **Internal structure:** ListPage is an orchestrator — state and behaviors
 * live in the internal `./list-page/` hooks and components (url-sync,
 * toolbar, data, dialogs, actions, table).
 *
 * @example
 * ```tsx
 * // config.tsx
 * 'use client'
 * import { type CrudConfig } from '@telamonjs/ui'
 * import { usersApi } from '@/lib/api/users'
 *
 * export const usersConfig: CrudConfig<User, UserFormData> = {
 *   module: { name: 'users', title: 'Users', route: '/admin/users' },
 *   list: { columns, searchPlaceholder: 'Search users...' },
 *   form: { sections, validation },
 *   query: { queryKey: ['users'], queryFn: usersApi.list },
 *   mutations: {
 *     create: {
 *       mutationFn: async data => ({ success: true, data: await usersApi.create(data) }),
 *       invalidates: [['users']],
 *     },
 *   },
 * }
 *
 * // page.tsx
 * export default function UsersPage() {
 *   return <ListPage config={usersConfig} />
 * }
 * ```
 *
 * @see apps/docs/content/docs/patterns/admin-module-structure.mdx and apps/docs/content/docs/patterns/listpage-pattern.mdx
 */
export function ListPage<TData>({
  config: givenConfig,
  tableId: providedTableId,
  urlSync = false,
  urlFilters = {},
  cardComponent,
  className,
  onRefreshAction,
  filterOptions: initialFilterOptions,
  loadFilterOptions,
  enableBulkActions = false,
  bulkActions = [],
  headerActions = [],
  disableAutoRefresh = true,
  errorBoundary = true,
  errorFallback,
  toolbarPrepend,
  toolbarContent,
  toolbarEnd,
  toolbarMenu,
  footerContent,
  filtersPanel,
  activeFilters,
  onClearFilters,
  embedded = false,
  dialogUrlSync = true,
  header,
}: ListPageProps<TData>) {
  // A `ReadOnlyCrudConfig` may come without `mutations`
  const config = useMemo(
    () => (givenConfig.mutations ? givenConfig : { ...givenConfig, mutations: {} }) as CrudConfigWithAnyForm<TData>,
    [givenConfig]
  )
  // Destructure config for easier access
  const { module, form, mutations, actionsConfig: rawActionsConfig } = config
  const actionsDisabled = rawActionsConfig === false
  // Checks what the config has no checker for (config.permissions/actionsConfig win)
  const providerCan = usePermissionChecker()
  // `config.permissions` and a missing `form` applied once: denied (or
  // formless create/edit) dialogs dropped, row actions carrying the
  // operation's permission, a denied export off (identity when there is neither)
  const {
    dialogs,
    actionsConfig,
    list: ownList,
  } = useMemo(
    () =>
      applyCrudPermissions(
        config,
        actionsDisabled ? undefined : rawActionsConfig,
        providerCan
      ),
    [config, actionsDisabled, rawActionsConfig, providerCan]
  )
  // The app's toolbar defaults under the list's own `toolbar`
  const { toolbar: toolbarDefaults } = useListDefaults()
  const list = useMemo(
    () =>
      toolbarDefaults
        ? {
            ...ownList,
            toolbar: {
              ...underDefaults<ToolbarConfig>(toolbarDefaults, ownList.toolbar),
              search: underDefaults(toolbarDefaults.search ?? {}, ownList.toolbar?.search),
            },
          }
        : ownList,
    [ownList, toolbarDefaults]
  )

  // FormConfig accepts `FormSection | FormSection[]`; the integrated dialogs
  // expect an array (existing runtime contract — type-level cast only).
  const formSections = (form?.sections ?? []) as FormSection[]

  const [filterOptions, setFilterOptions] = useState<ColumnFilterConfig>(
    initialFilterOptions || {}
  )

  // Use module.route as default tableId if not provided
  const tableId = providedTableId || module.route

  // Get actions from Zustand store
  const {
    setGlobalFilter: setStoreGlobalFilter,
    setPage: setStorePage,
    clearColumnFilters,
  } = useDataTableActions(tableId)

  const urlSeed = useUrlSync()
  const { setParams } = urlSeed
  const customRowClick = list.onRowClick
  const rowClick = useMemo(
    () => (customRowClick ? (row: TData) => customRowClick(row, { setParams }) : undefined),
    [customRowClick, setParams]
  )
  // a reorderable list is paginated too (see isInfiniteScroll)
  const pagination = list.infiniteScroll === false || Boolean(list.reorder)

  // The table follows the config defaults, under (with urlSync) the URL's
  // page/pageSize/sort/search: what is missing from the URL is the default.
  const tableStateAt = (getParam: (key: string) => string | null) => ({
    pageSize: list.defaultPageSize || 10,
    sorting: list.defaultSortBy
      ? [
          {
            field: list.defaultSortBy,
            order: list.defaultSortOrder || ('asc' as const),
          },
        ]
      : [],
    globalFilter: '',
    ...(urlSync ? tableStateFromUrl(getParam, pagination) : {}),
  })

  // Seeded during render, before the children mount: DataTable calls
  // `initTable` in its own effect, and child effects run before the parent's,
  // so a ListPage effect found the table already created with the store
  // defaults (pageSize 10, no sort).
  const [seededFor, setSeededFor] = useState<string>()
  if (seededFor !== tableId) {
    setSeededFor(tableId)
    const store = useDataTableStore.getState()
    if (!store.tables[tableId]) {
      store.initTable(tableId, tableStateAt(urlSeed.getParam))
    } else if (
      urlSync &&
      listParamKeys(urlFilters, pagination).some(k => urlSeed.hasParam(k))
    ) {
      // The store outlives the page: a link carrying the list's params
      // replaces the state left by the previous visit
      store.applyTableState(tableId, tableStateAt(urlSeed.getParam))
    }
  }

  // Get state from Zustand store
  const columnFilters = useTableColumnFilters(tableId)
  // The store keeps what the table works with (column ids, or a dotted
  // defaultSortBy/saved view); everything sent out uses `list.sortParam`
  const storeSorting = useTableSorting(tableId)
  const sorting = useMemo(
    () => toSortParam(storeSorting, list.columns, list.sortParam),
    [storeSorting, list.columns, list.sortParam]
  )
  const search = useTableGlobalFilter(tableId)
  const page = useTablePage(tableId)
  const pageSize = useTablePageSize(tableId)

  // Get mutations (for delete actions, etc.)
  const dropFromUrlRef = useRef<() => Promise<void> | void>(() => {})
  const { createMutation, updateMutation, deleteMutation } = useCrudMutations({
    config,
    beforeOnSuccess: dropFromUrlRef,
  })

  // Keys of the declarative toolbar filters: when they are also listed in
  // `urlFilters`, the toolbar select is seeded from the URL and keeps the URL
  // updated. Before, `?status=x` filtered the data but the select
  // still showed "all".
  const toolbarFilterKeys = useMemo(
    () => (list.toolbar?.filters ?? []).map(f => f.key),
    [list.toolbar?.filters]
  )

  // The toolbar selects that are also URL filters, read from the URL: once at
  // mount, and again when the URL changes from outside (the hook keeps its
  // own state in between)
  const toolbarUrlKeys = toolbarFilterKeys.filter(key => key in urlFilters)
  const toolbarSeed = (getParam: (key: string) => string | null) => {
    const seed: Record<string, string> = {}
    for (const key of toolbarUrlKeys) {
      const value = getParam(key)
      if (value) seed[key] = value
    }
    return seed
  }
  const initialToolbarFilters = useMemo(
    () => (urlSync ? toolbarSeed(urlSeed.getParam) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  // Embedded toolbar state (declarative filters + debounced search)
  const {
    toolbarFilters,
    localSearch,
    handleToolbarSearch,
    handleToolbarFilterChange,
    resetToolbarFilters,
    clearToolbar,
  } = useListPageToolbar({
    list,
    search,
    setStoreGlobalFilter,
    setStorePage,
    initialFilters: initialToolbarFilters,
  })

  // Toolbar selects that are also URL filters follow the user into the URL
  const liveFilters = useMemo(() => {
    if (!urlSync) return undefined
    const live: Record<string, string | undefined> = {}
    for (const key of toolbarFilterKeys) {
      if (key in urlFilters) live[key] = toolbarFilters[key]
    }
    return live
  }, [urlSync, urlFilters, toolbarFilterKeys, toolbarFilters])

  // URL sync: extract custom filters from URL + keep pagination state synced
  const customFiltersFromUrl = useListPageUrlSync({
    urlSync,
    urlFilters,
    page,
    pageSize,
    search,
    sorting,
    liveFilters,
    pagination,
    // Back/Forward or a link to this same page: Next keeps it mounted
    onUrlChange: getParam => {
      useDataTableStore
        .getState()
        .applyTableState(tableId, tableStateAt(getParam))
      resetToolbarFilters(toolbarUrlKeys, toolbarSeed(getParam))
    },
  })

  // A toolbar-owned key must not be re-applied from the mount-time URL value
  // after the user clears the select
  const customFilters = useMemo(() => {
    if (toolbarFilterKeys.length === 0) return customFiltersFromUrl
    const rest: Record<string, string | number> = {}
    for (const [k, v] of Object.entries(customFiltersFromUrl)) {
      if (!toolbarFilterKeys.includes(k)) rest[k] = v
    }
    return rest
  }, [customFiltersFromUrl, toolbarFilterKeys])

  // Use explicit flag from config
  const isServerSidePagination = list.serverSidePagination || false

  // Merge custom filters, column filters, and toolbar filters
  const allFilters = useMemo(
    () => ({
      ...customFilters,
      ...columnFilters,
      ...toolbarQueryFilters(toolbarFilters, list.toolbar?.filters),
    }),
    [customFilters, columnFilters, toolbarFilters, list.toolbar?.filters]
  )

  // Default: infinite scroll (opt-out with list.infiniteScroll === false).
  // The embedded check previously gated infinite to tabs only; now both
  // embedded and standalone use InfiniteList by default. The root container
  // switches to flex+h-full for standalone-infinite so InfiniteList has a
  // bounded scroll container. Opt-out (infiniteScroll: false) keeps the
  // classic container/space-y-6 layout with DataTable pagination.
  // a reorderable list is the paginated table: every row of the order on one page
  const isInfiniteScroll = list.infiniteScroll !== false && !list.reorder

  // Data fetching (paginated or infinite) + refresh + focus revalidation
  const {
    data,
    total,
    loading,
    error,
    errorAt,
    infiniteQuery,
    effectiveTotal,
    effectiveLoading,
    effectiveIsFetching,
    handleRefresh,
    paginationParams,
  } = useListPageData({
    config,
    page,
    pageSize,
    search,
    sorting,
    allFilters,
    isInfiniteScroll,
    disableAutoRefresh,
    onRefreshAction,
  })

  // `toolbarContent` as a function gets the list's current query (export
  // buttons that must fetch exactly what the list shows)
  const listQuery = useMemo<ListQueryState>(
    () => ({
      search,
      filters: allFilters,
      sorting,
      params: toListQueryParams(paginationParams),
    }),
    [search, allFilters, sorting, paginationParams]
  )
  // Status buttons with `counts`: one request per filter, minus its own key
  const countedFilters = useFilterCounts(list.toolbar?.filters, {
    queryKey: config.query.queryKey,
    params: listQuery.params,
    staleTime: config.query.staleTime,
  })
  const toolbarList = useMemo(
    () =>
      countedFilters === list.toolbar?.filters
        ? list
        : { ...list, toolbar: { ...list.toolbar, filters: countedFilters } },
    [list, countedFilters]
  )
  const resolvedToolbarContent =
    typeof toolbarContent === 'function'
      ? toolbarContent(listQuery)
      : toolbarContent

  // Export menu (toolbar + paginated DataTable): loaded rows by default,
  // every page with `list.exportAll`, the app's handler with `list.onExport`
  const exportMenu = useListPageExport({
    // `list` with a denied `permissions.export` already off
    config: { ...config, list },
    tableId,
    listQuery,
    total: effectiveTotal,
  })

  // Root element ref — lets useDialogUrlSync gate URL→state opening by visibility
  // (keep-alive tab dashboards co-mount several ListPages sharing one param).
  const rootRef = useRef<HTMLDivElement>(null)

  // Inside an AdminTabs/AdminPortal section, a compact AdminHeader in `header`
  // portals its actions into a slot at the end of the toolbar. Outside a
  // section there is no slot at all (the DOM is unchanged).
  const inSection = useInSection()
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null)
  const toolbarSlotValue = useMemo<ListToolbarSlotValue | null>(
    () => (inSection ? { node: toolbarSlot, register: setToolbarSlot } : null),
    [inSection, toolbarSlot]
  )

  // Dialog states + handlers (create/edit/view, view -> edit handoff)
  const {
    editDialogOpen,
    setEditDialogOpen,
    selectedEntityId,
    selectedEditRow,
    selectedViewRow,
    viewDialogOpen,
    setViewDialogOpen,
    selectedViewEntityId,
    createDialogOpen,
    createFromUrl,
    setCreateDialogOpen,
    dropFromUrl,
    urlParams: dialogUrlParams,
    openEditForRow,
    openViewForRow,
    viewAnother,
    handleAdd,
    handleRowClick,
    handleViewDialogEdit,
    handleViewDialogDelete,
    handleEditDialogSuccess,
    createSubmitValues,
    updateSubmitValues,
    fetchActionWrapper,
  } = useListPageDialogs({
    dialogs,
    mutations,
    actionsConfig,
    // Rows the list actually shows: in infinite mode (the default) the paginated `data`
    // is always empty, so headerRow (edit) and the view-dialog delete row came up empty.
    data: isInfiniteScroll ? infiniteQuery.data : data,
    createMutation,
    updateMutation,
    deleteMutation,
    handleRefresh,
    rootRef,
    dialogUrlSync,
  })

  useEffect(() => {
    dropFromUrlRef.current = dropFromUrl
  })

  const { onAdd } = list
  const canAdd = Boolean(onAdd || dialogs?.create)
  const add = onAdd ? () => onAdd() : handleAdd

  const viewNavigation = useViewNavigation({
    enabled: Boolean(dialogs?.view?.navigation),
    id: selectedViewEntityId,
    rows: isInfiniteScroll ? infiniteQuery.data : data,
    nextPage: isInfiniteScroll
      ? {
          has: infiniteQuery.hasNextPage,
          isFetching: infiniteQuery.isFetchingNextPage,
          fetch: infiniteQuery.fetchNextPage,
        }
      : undefined,
    onShow: viewAnother,
  })

  // Final actions column config (dialog handler overrides + onAfterAction)
  const finalActionsConfig = useListPageActions({
    actionsDisabled,
    actionsConfig,
    dialogs,
    mutations,
    deleteMutation,
    handleRefresh,
    openEditForRow,
    openViewForRow,
    rowOpensView: !rowClick && !list.rowHref && Boolean(dialogs?.view),
  })

  // The view title, when it is per item: names the row ("Open <title>") that opens the view,
  // and the arrow of `list.expand`
  const viewTitle =
    dialogs?.view
      ? typeof dialogs.view.headerConfig?.title === 'function'
        ? dialogs.view.headerConfig.title
        : typeof dialogs.view.title === 'function'
          ? dialogs.view.title
          : undefined
      : undefined

  // Load filter options dynamically if loader function provided
  useEffect(() => {
    if (loadFilterOptions) {
      loadFilterOptions()
        .then(options => {
          setFilterOptions(options)
        })
        .catch(error => {
          logger.error('Failed to load filter options', {
            error: error instanceof Error ? error.message : String(error),
          })
        })
    }
  }, [loadFilterOptions])

  // Root container class:
  // - Infinite (embedded or standalone): flex column, full height, min-h-0 so
  //   InfiniteList's internal scroll container works correctly. In a shell with
  //   <main class="flex-1 overflow-auto">, the page takes up the available
  //   height and the list becomes the scroll-root (not the window). flex-1:
  //   fills a flex-column parent too, where h-full fails on a flex item
  //   (WebKit; the `mobileFill` panel of ContentPortal/AdminPortal).
  // - Paginated standalone: classic container with spacing (unchanged layout).
  // a reorderable list keeps ListPage's own toolbar, as an infinite or embedded one
  const ownToolbar = isInfiniteScroll || embedded || Boolean(list.reorder)
  const rootClassName =
    ownToolbar
      ? `flex flex-1 flex-col h-full min-h-0 ${className || ''}`
      : `container mx-auto space-y-6 p-4 lg:p-6 ${className || ''}`

  // What the user set and can clear here: a filter on its default is how the
  // list opens, not a filter: the panel's chips (`isDefault`), then the toolbar's
  // (`defaultValue`). A `urlFilters` param without a control of its own is the link's.
  const panelChips = (activeFilters ?? []).filter(chip => !chip.isDefault && !chip.isAll)
  const canClearQuery =
    Boolean(search) ||
    panelChips.length > 0 ||
    Object.entries(allFilters).some(
      ([k, v]) =>
        v !== customFilters[k] &&
        v !== list.toolbar?.filters?.find(f => f.key === k)?.defaultValue
    )
  const clearQuery = () => {
    clearToolbar()
    clearColumnFilters()
    if (onClearFilters) onClearFilters()
    else panelChips.forEach(chip => chip.onRemove())
  }

  const Notice = list.notice

  // Extract content to enable ErrorBoundary wrapping
  const content = (
    <>
      <ListToolbarSlotContext.Provider value={toolbarSlotValue}>
        <div ref={rootRef} className={rootClassName}>
          {/* Bars/alerts above the list: inside the root, so in the flex column
              the table below keeps filling only what is left (footer at the bottom) */}
          {header ? (
            <div className='shrink-0' data-testid='list-page-header'>
              {/* an embedded list's header is not the page's own (AdminHeaderDefaultsProvider) */}
              <NestedHeaderContext.Provider value={embedded}>{header}</NestedHeaderContext.Provider>
            </div>
          ) : null}

          {/* Toolbar for embedded mode, standalone-infinite and reorderable lists.
              In paginated standalone the DataTable renders its own toolbar. */}
          {ownToolbar && (
            <ListPageToolbar<TData>
              list={toolbarList}
              queryKey={config.query.queryKey}
              tableId={tableId}
              toolbarPrepend={toolbarPrepend}
              toolbarContent={resolvedToolbarContent}
              toolbarEnd={toolbarEnd}
              toolbarMenu={toolbarMenu}
              embedded={embedded}
              filtersPanel={filtersPanel}
              activeFilters={activeFilters}
              onClearFilters={onClearFilters}
              onResetFilters={keys => {
                resetToolbarFilters(keys, {})
                setStorePage(1)
              }}
              localSearch={localSearch}
              onSearchChange={handleToolbarSearch}
              toolbarFilters={toolbarFilters}
              onFilterChange={handleToolbarFilterChange}
              total={effectiveTotal}
              loading={effectiveLoading}
              isFetching={effectiveIsFetching}
              showAddButton={canAdd}
              onAdd={add}
              onRefresh={handleRefresh}
              exportData={isInfiniteScroll ? infiniteQuery.data : data}
              exportFilename={module.name}
              exportMenu={exportMenu}
            />
          )}

          {/* No wrapper: a notice that returns null takes no space */}
          {Notice && <Notice />}

          <ListPageTable<TData>
            list={list}
            footerContent={footerContent}
            data={data}
            total={total}
            loading={loading}
            error={error}
            errorAt={errorAt}
            tableId={tableId}
            page={page}
            pageSize={pageSize}
            isServerSidePagination={isServerSidePagination}
            filterOptions={filterOptions}
            enableBulkActions={enableBulkActions}
            bulkActions={bulkActions}
            headerActions={headerActions}
            cardComponent={cardComponent}
            embedded={embedded}
            isInfiniteScroll={isInfiniteScroll}
            infiniteQuery={infiniteQuery}
            hasCreateDialog={canAdd}
            onRowClick={rowClick ?? (dialogs?.view ? handleRowClick : undefined)}
            rowTitle={rowClick ? undefined : viewTitle}
            viewTitle={viewTitle}
            actionsConfig={finalActionsConfig}
            onRefresh={handleRefresh}
            exportMenu={exportMenu}
            onAdd={add}
            hasActiveQuery={canClearQuery || Object.keys(customFilters).length > 0}
            search={search}
            onClearQuery={canClearQuery ? clearQuery : undefined}
            activeFilters={allFilters}
            panelFilters={activeFilters}
          />
        </div>
      </ListToolbarSlotContext.Provider>

      {/* Integrated dialogs (Create/Edit/View) */}
      <ListPageDialogs<TData>
        dialogs={dialogs}
        mutations={mutations}
        form={form}
        permissions={config.permissions}
        formSections={formSections}
        actionsConfig={actionsConfig}
        onAfterAction={finalActionsConfig?.onAfterAction}
        editDialogOpen={editDialogOpen}
        setEditDialogOpen={setEditDialogOpen}
        selectedEntityId={selectedEntityId}
        selectedEditRow={selectedEditRow}
        selectedViewRow={selectedViewRow}
        fetchActionWrapper={fetchActionWrapper}
        updateSubmitValues={updateSubmitValues}
        handleEditDialogSuccess={handleEditDialogSuccess}
        viewDialogOpen={viewDialogOpen}
        setViewDialogOpen={setViewDialogOpen}
        selectedViewEntityId={selectedViewEntityId}
        viewNavigation={viewNavigation}
        handleViewDialogEdit={handleViewDialogEdit}
        handleViewDialogDelete={handleViewDialogDelete}
        createDialogOpen={createDialogOpen}
        createFromUrl={createFromUrl}
        setCreateDialogOpen={setCreateDialogOpen}
        dropFromUrl={dropFromUrl}
        urlParams={dialogUrlParams}
        createSubmitValues={createSubmitValues}
        handleRefresh={handleRefresh}
      />
    </>
  )

  // Wrap with ErrorBoundary (opt-out via errorBoundary prop)
  if (!errorBoundary) {
    return content
  }

  return <ErrorBoundary fallback={errorFallback}>{content}</ErrorBoundary>
}
