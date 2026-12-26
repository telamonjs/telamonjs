'use client'

import { useCallback, useMemo } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useRouter, usePathname } from 'next/navigation'
import { cn } from '../utils'
import { Button } from '../ui/button'
import { useTelamonjsT, useText } from '../i18n/use-t'
import type { CustomAction } from '../types/actions'
import { useReorder } from './use-reorder'
import { LIST_LOOK } from './list-look'
import { BulkActionsToolbar } from './BulkActionsToolbar'
import { TableReorder } from './datatable/reorder-rows'
import { useExpandUnlessReorder, useRowExpand } from './row-expand'
import { RowExpandProvider } from './row-expand-parts'
import { useTableColumnFilters, useTableGlobalFilter, useTableSorting } from '../stores/datatable-store'
import { LastTry } from '../components/utilities/LastTry'
import { useListDefaults } from '../providers/ListDefaultsProvider'
import { Z_INDEX } from '../constants/z-index'
import { DataTableProps } from './datatable/types'
import { useDataTableInstance } from './datatable/useDataTableInstance'
import { useServerSideSync } from './datatable/useServerSideSync'
import { useSpecialColumns } from './datatable/useSpecialColumns'
import { useQueryBuilderControl } from './datatable/useQueryBuilderControl'
import { useSavedViewsControl } from './datatable/useSavedViewsControl'
import { TableToolbar } from './datatable/TableToolbar'
import { TableFiltersPanel } from './datatable/TableFiltersPanel'
import { TableDesktopView } from './datatable/TableDesktopView'
import { TableCardsView } from './datatable/TableCardsView'
import { TableFooter } from './datatable/TableFooter'

export type { DataTableProps, DataTableExportMenuProps } from './datatable/types'

/**
 * DataTable - Advanced data table component with TanStack Table
 *
 * @category Data
 * @status stable
 *
 * @description
 * Production-ready data table component powered by TanStack Table v8, Zustand state management,
 * and Framer Motion animations. Supports advanced features like server-side pagination, multi-sort,
 * column filters, query builder, bulk actions, expandable rows, and mobile-responsive card views.
 *
 * **Key Features:**
 * - **Auto-pagination detection:** Automatically detects server-side vs client-side pagination
 * - **Multi-column sorting:** Stack sorts by clicking headers (numbered badges)
 * - **Advanced filters:** Column filters + visual query builder (Prisma where generation)
 * - **Bulk actions:** Select rows and perform batch operations
 * - **Export:** Excel, CSV, PDF with customizable options
 * - **Saved views:** Save/load column visibility, sorting, and filters
 * - **Mobile-responsive:** Auto-switches to card view on small screens
 * - **Expandable rows:** Show/hide detailed content per row
 * - **Zustand state:** Isolated state per table (by tableId or pathname)
 * - **Animations:** Smooth transitions with Framer Motion
 *
 * **State Management:**
 * Each DataTable instance has isolated state in Zustand store, keyed by `tableId` or `pathname`.
 * State includes: sorting, filters, column visibility, row selection, view mode, page size.
 *
 * @example
 * Client-side pagination (automatic):
 * ```tsx
 * import { DataTable, ColumnDef } from '@telamonjs/ui'
 *
 * const columns: ColumnDef<User>[] = [
 *   { header: 'Name', accessorKey: 'name' },
 *   { header: 'Email', accessorKey: 'email' }
 * ]
 *
 * export default function UsersTable({ users }: { users: User[] }) {
 *   return (
 *     <DataTable
 *       columns={columns}
 *       data={users}
 *       title="Users"
 *       enableSearch
 *       enableFilters
 *       enablePagination
 *     />
 *   )
 * }
 * ```
 *
 * @example
 * Server-side pagination:
 * ```tsx
 * 'use client'
 * import { DataTable } from '@telamonjs/ui'
 * import { useState, useEffect } from 'react'
 *
 * export default function ServerPaginatedTable() {
 *   const [data, setData] = useState([])
 *   const [pageCount, setPageCount] = useState(0)
 *   const [totalItems, setTotalItems] = useState(0)
 *   const [currentPage, setCurrentPage] = useState(1)
 *
 *   const fetchData = async (page: number, pageSize: number, search: string) => {
 *     const response = await fetch(`/api/users?page=${page}&pageSize=${pageSize}&search=${search}`)
 *     const result = await response.json()
 *     setData(result.data)
 *     setPageCount(result.pageCount)
 *     setTotalItems(result.total)
 *   }
 *
 *   return (
 *     <DataTable
 *       columns={columns}
 *       data={data}
 *       manualPagination
 *       pageCount={pageCount}
 *       currentPage={currentPage}
 *       totalItems={totalItems}
 *       onPaginationChange={(page, pageSize) => {
 *         setCurrentPage(page)
 *         fetchData(page, pageSize, '')
 *       }}
 *       onSearchChange={(search) => fetchData(currentPage, 10, search)}
 *     />
 *   )
 * }
 * ```
 *
 * @example
 * With bulk actions and row selection:
 * ```tsx
 * const bulkActions: BulkAction<User>[] = [
 *   {
 *     label: 'Delete selected',
 *     icon: <Trash className="w-4 h-4" />,
 *     variant: 'destructive',
 *     onAction: async (rows) => {
 *       await deleteUsers(rows.map(r => r.id))
 *     }
 *   },
 *   {
 *     label: 'Export selected',
 *     icon: <Download className="w-4 h-4" />,
 *     onAction: async (rows) => {
 *       exportToExcel(rows)
 *     }
 *   }
 * ]
 *
 * <DataTable
 *   columns={columns}
 *   data={data}
 *   enableBulkActions
 *   enableRowSelection
 *   bulkActions={bulkActions}
 * />
 * ```
 *
 * @example
 * With query builder (advanced filters):
 * ```tsx
 * const queryBuilderFields: QueryBuilderField[] = [
 *   { name: 'name', label: 'Name', type: 'text' },
 *   { name: 'age', label: 'Age', type: 'number' },
 *   { name: 'createdAt', label: 'Created At', type: 'date' },
 *   {
 *     name: 'status',
 *     label: 'Status',
 *     type: 'select',
 *     options: [
 *       { value: 'active', label: 'Active' },
 *       { value: 'inactive', label: 'Inactive' }
 *     ]
 *   }
 * ]
 *
 * <DataTable
 *   columns={columns}
 *   data={data}
 *   enableQueryBuilder
 *   queryBuilderFields={queryBuilderFields}
 *   onQueryBuilderChange={(where) => {
 *     // where is a Prisma where object
 *     fetchFilteredData(where)
 *   }}
 * />
 * ```
 *
 * @example
 * With rows that open in place:
 * ```tsx
 * <DataTable
 *   columns={columns}
 *   data={data}
 *   expand={{ render: order => <OrderItems orderId={order.id} /> }}
 * />
 * ```
 *
 * @example
 * With actions column (auto-injected):
 * ```tsx
 * const actionsConfig: DataTableActionsConfig<User> = {
 *   actions: [
 *     {
 *       type: 'view',
 *       label: 'View',
 *       href: (row) => `/users/${row.id}`
 *     },
 *     {
 *       type: 'edit',
 *       label: 'Edit',
 *       href: (row) => `/users/${row.id}/edit`
 *     },
 *     {
 *       type: 'delete',
 *       label: 'Delete',
 *       confirmTitle: 'Delete user?',
 *       confirmDescription: 'This action cannot be undone.',
 *       onAction: async (row) => {
 *         await deleteUser(row.id)
 *       }
 *     }
 *   ]
 * }
 *
 * <DataTable
 *   columns={columns}
 *   data={data}
 *   actionsConfig={actionsConfig}
 * />
 * ```
 *
 * @see {@link /apps/docs/content/docs/patterns/listpage-pattern.mdx | ListPage Pattern}
 */
export function DataTable<TData, TValue>({
  columns,
  data,
  tableId: providedTableId,
  title,
  description,
  searchPlaceholder: searchPlaceholderProp,
  enableSearch = true,
  enableFilters = true,
  enableExport = true,
  exportFormats = ['excel', 'csv', 'pdf'],
  exportFilename = 'export',
  exportPdfOptions = {},
  exportMenuProps,
  enableSavedViews = false,
  enableAdd = true,
  addLabel,
  enableRefresh = true,
  enableColumnVisibility = true,
  enableSelection: selectable = false,
  enablePagination = true,
  pageSize = 10,
  readOnly = false,
  loading = false,
  error,
  errorTitle,
  errorAt,
  emptyTitle: emptyTitleProp,
  emptyDescription: emptyDescriptionProp,
  emptyIcon,
  emptyAction,
  onAdd,
  onRefresh,
  onExport,
  onRowClick,
  rowLabel,
  rowHref,
  rowClickNavigation = true,
  className,
  frame,
  enableDensity = true,
  defaultDensity,
  enableFullscreen = false,
  enableBulkActions = false,
  bulkActions = [],
  enableRowSelection = false,
  headerActions = [],
  enableMobileCards = true,
  defaultViewMode = 'table',
  cardActions = [],
  cardComponent,
  // Server-side pagination props
  manualPagination = false,
  pageCount,
  currentPage,
  totalItems,
  onPaginationChange,
  onSearchChange,
  onSortChange,
  onColumnFiltersChange,
  enableMultiSort = true,
  // Filter options
  filterOptions,
  // Actions configuration
  enableActions = true,
  actionsConfig,
  // Query Builder
  enableQueryBuilder = false,
  queryBuilderFields = [],
  onQueryBuilderChange,
  // Rows that open in place
  expand: expandProp,
  enableExpandableRows = false,
  expandableRowContent,
  // Hide sections
  hideToolbar = false,
  hideTitleSection = false,
  reorder,
  listStatusBar,
}: DataTableProps<TData, TValue>) {
  const listDefaults = useListDefaults()
  const listLook = listStatusBar !== undefined
  const framed = !listLook && (frame ?? listDefaults.frame ?? true)
  const router = useRouter()
  const pathname = usePathname()
  const t = useTelamonjsT()
  const searchPlaceholder = searchPlaceholderProp ?? t('list.search')
  const emptyTitle = emptyTitleProp ?? t('list.empty')
  const emptyDescription = emptyDescriptionProp ?? t('list.emptyDescription')

  // Use pathname as default tableId if not provided
  const tableId = providedTableId || pathname

  // Rows that open in place; the deprecated pair is `expand` with only `render`
  const expand = useExpandUnlessReorder(
    expandProp ??
      (enableExpandableRows && expandableRowContent ? { render: expandableRowContent } : undefined),
    Boolean(reorder)
  )
  const rowExpand = useRowExpand(expand, actionsConfig?.rowLabelKey)

  // Reorder: the rows in the order the user just made, saved optimistically
  const text = useText()
  const reorderState = useReorder({
    items: data,
    getId: rowIdOf,
    getLabel: reorder?.getLabel,
    onReorder: reorder?.onReorder ?? noReorder,
  })
  const rows = reorder ? (reorderState.ordered as TData[]) : data
  // what the rows show must be the whole saved order: no search, filter, column sort or partial page
  const searching = useTableGlobalFilter(tableId) !== ''
  const filtering = Object.values(useTableColumnFilters(tableId)).some(hasValue)
  const sorted = useTableSorting(tableId).length > 0
  const reorderOff: string | undefined = !reorder
    ? undefined
    : reorder.disabled
      ? (typeof reorder.disabled === 'boolean' ? undefined : text(reorder.disabled)) ?? ''
      : sorted
        ? t('data.reorderOffSort')
        : reorder.partial
          ? undefined // the server keeps the rows a search, a filter or the page hides
          : searching
            ? t('data.reorderOffSearch')
            : filtering
              ? t('data.reorderOffFilters')
              : manualPagination && totalItems !== undefined && totalItems > data.length
                ? t('data.reorderOffPage')
                : undefined
  const canMove = Boolean(reorder) && reorderOff === undefined
  // "Move up" / "Move down" in the row menu: a way to reorder without dragging
  // rebuilt only when the order changes (moveBy is stable)
  const { ids: orderIds, moveBy } = reorderState
  const orderKey = orderIds.join('\n')
  const effectiveActionsConfig = useMemo(() => {
    if (!canMove || !actionsConfig) return actionsConfig
    const ids = orderKey.split('\n')
    const index = (row: TData) => ids.indexOf(rowIdOf(row))
    const moves: CustomAction<TData>[] = [
      {
        id: 'move-up',
        label: t('data.moveUp'),
        icon: ArrowUp,
        position: 'dropdown',
        visible: row => index(row) > 0,
        onClick: row => moveBy(rowIdOf(row), -1),
      },
      {
        id: 'move-down',
        label: t('data.moveDown'),
        icon: ArrowDown,
        position: 'dropdown',
        visible: row => index(row) < ids.length - 1,
        onClick: row => moveBy(rowIdOf(row), 1),
      },
    ]
    return { ...actionsConfig, custom: [...(actionsConfig.custom ?? []), ...moves] }
  }, [canMove, actionsConfig, t, orderKey, moveBy])

  // The checkboxes of `enableRowSelection` select, with or without `enableSelection`
  const enableSelection = selectable || enableRowSelection

  // Inject special columns (checkbox, expand, actions)
  const columnsWithSpecialColumns = useSpecialColumns({
    columns,
    enableRowSelection,
    enableBulkActions,
    enableSelection,
    enableExpand: Boolean(expand),
    enableActions,
    actionsConfig: effectiveActionsConfig,
    enableReorder: Boolean(reorder),
  })

  // Zustand store wiring + TanStack Table instance
  const {
    table,
    sorting,
    columnFilters,
    storeColumnFilters,
    storeGlobalFilter,
    storeSorting,
    storePageSize,
    columnVisibility,
    viewMode,
    currentViewMode,
    isFullscreen,
    showFilters,
    setStorePage,
    setStorePageSize,
    setColumnVisibility,
    setRowSelection,
    setViewMode,
    setCurrentViewMode,
    toggleFullscreen,
    setShowFilters,
    setGlobalFilter,
    setStoreSorting,
    clearColumnFilters,
  } = useDataTableInstance({
    tableId,
    data: rows,
    columns: columnsWithSpecialColumns,
    pageSize,
    manualPagination,
    pageCount,
    enableMultiSort,
    enableSelection,
    enableSearch,
    defaultViewMode,
    defaultDensity,
  })

  // Notify parent about filter/search/sort changes (server-side)
  const { isSearching } = useServerSideSync({
    manualPagination,
    storeColumnFilters,
    storeGlobalFilter,
    storeSorting,
    onColumnFiltersChange,
    onSearchChange,
    onSortChange,
  })

  // Query Builder state + handlers
  const queryBuilder = useQueryBuilderControl(onQueryBuilderChange)

  // Saved Views handlers
  const savedViews = useSavedViewsControl({
    table,
    columnVisibility,
    storeSorting,
    storeGlobalFilter,
    storeColumnFilters,
    queryGroup: queryBuilder.queryGroup,
    setQueryGroup: queryBuilder.setQueryGroup,
    setColumnVisibility,
    setStoreSorting,
    setGlobalFilter,
    clearColumnFilters,
    onQueryBuilderChange,
  })

  // ponytail: `enableMobileCards={false}` alone only hides the toolbar's switch, as it always did
  const showsTable = currentViewMode === 'table' || (listLook && !enableMobileCards)

  const selectedRows = table.getFilteredSelectedRowModel().rows.map(row => row.original)
  const selectedRowCount = selectedRows.length

  const isFiltered = storeGlobalFilter !== '' || columnFilters.length > 0

  // Handle row click
  const handleRowClick = useCallback(
    (row: TData) => {
      if (onRowClick) {
        onRowClick(row)
      } else if (!readOnly && rowClickNavigation) {
        const rowWithId = row as { id?: string | number }
        if (rowWithId.id !== undefined) {
          router.push(`${pathname}/${rowWithId.id}`)
        }
      }
    },
    [onRowClick, readOnly, rowClickNavigation, router, pathname]
  )
  // A row that does nothing on click is not offered to the keyboard either
  const rowClick = onRowClick || (!readOnly && rowClickNavigation) ? handleRowClick : undefined
  // Cards have no link semantics: a tap on a row with a page goes there, the others do the row click
  const cardClick = useMemo(
    () =>
      rowHref
        ? (row: TData) => {
            const href = rowHref(row)
            if (href) router.push(href)
            else rowClick?.(row)
          }
        : rowClick,
    [rowHref, rowClick, router]
  )

  // Clear all filters
  const clearFilters = useCallback(() => {
    setGlobalFilter('')
    clearColumnFilters()
  }, [setGlobalFilter, clearColumnFilters])

  // Handle add action
  const handleAdd = useCallback(() => {
    if (onAdd) {
      onAdd()
    } else {
      router.push(`${pathname}/adicionar`)
    }
  }, [onAdd, router, pathname])

  const cardsView = (
    <TableCardsView
      table={table}
      columns={columns}
      loading={loading}
      manualPagination={manualPagination}
      storePageSize={storePageSize}
      pageSize={pageSize}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyIcon={emptyIcon}
      emptyAction={emptyAction}
      onRefresh={onRefresh}
      cardComponent={cardComponent}
      cardActions={cardActions}
      handleRowClick={cardClick}
      rowLabel={rowLabel}
      expandable={Boolean(rowExpand)}
    />
  )

  const content = (
    <div
      className={cn(
        listLook ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-col space-y-4',
        isFullscreen && 'fixed inset-0 bg-background p-4',
        className
      )}
      style={isFullscreen ? { zIndex: Z_INDEX.modal } : undefined}
    >
      {/* Header */}
      {(!hideTitleSection || !hideToolbar) && (
        <div className='flex flex-col space-y-4'>
          {/* Title and description */}
          {!hideTitleSection && (title || description) && (
            <div className='space-y-1'>
              {title && (
                <h2 className='text-2xl font-bold tracking-tight'>{title}</h2>
              )}
              {description && (
                <p className='text-muted-foreground'>{description}</p>
              )}
            </div>
          )}

          {/* Toolbar */}
          {!hideToolbar && (
            <TableToolbar
              tableId={tableId}
              table={table}
              columns={columns}
              sorting={sorting}
              selectedRowCount={selectedRowCount}
              isFiltered={isFiltered}
              enableSearch={enableSearch}
              searchPlaceholder={searchPlaceholder}
              storeGlobalFilter={storeGlobalFilter}
              setGlobalFilter={setGlobalFilter}
              isSearching={isSearching}
              manualPagination={manualPagination}
              clearFilters={clearFilters}
              setStoreSorting={setStoreSorting}
              enableBulkActions={enableBulkActions}
              bulkActions={bulkActions}
              setRowSelection={setRowSelection}
              enableFilters={enableFilters}
              showFilters={showFilters}
              setShowFilters={setShowFilters}
              enableQueryBuilder={enableQueryBuilder}
              queryBuilderFields={queryBuilderFields}
              queryBuilder={queryBuilder}
              enableExport={enableExport}
              exportFormats={exportFormats}
              exportFilename={exportFilename}
              exportPdfOptions={exportPdfOptions}
              exportMenuProps={exportMenuProps}
              onExport={onExport}
              enableSavedViews={enableSavedViews}
              savedViews={savedViews}
              enableColumnVisibility={enableColumnVisibility}
              currentViewMode={currentViewMode}
              headerActions={headerActions}
              enableRefresh={enableRefresh}
              onRefresh={onRefresh}
              loading={loading}
              enableAdd={enableAdd}
              addLabel={addLabel}
              readOnly={readOnly}
              handleAdd={handleAdd}
              enableMobileCards={enableMobileCards}
              setCurrentViewMode={setCurrentViewMode}
              viewMode={viewMode}
              setViewMode={setViewMode}
              enableDensity={enableDensity}
              enableFullscreen={enableFullscreen}
              toggleFullscreen={toggleFullscreen}
              isFullscreen={isFullscreen}
            />
          )}

          {/* Advanced filters */}
          {!hideToolbar && (
            <TableFiltersPanel
              table={table}
              tableId={tableId}
              showFilters={showFilters}
              filterOptions={filterOptions}
            />
          )}
        </div>
      )}

      {/* A list has no toolbar here, where a table shows its bulk actions */}
      {listLook && enableBulkActions && selectedRowCount > 0 && bulkActions.length > 0 && (
        <div className='flex-shrink-0 px-3 py-2'>
          <BulkActionsToolbar
            selectedCount={selectedRowCount}
            selectedRows={selectedRows}
            actions={bulkActions}
            onClearSelection={() => setRowSelection({})}
          />
        </div>
      )}

      {/* Table */}
      <div
        className={cn(
          framed && 'rounded-lg border bg-card overflow-hidden',
          listLook && 'flex min-h-0 flex-1 flex-col'
        ) || undefined}
      >
        {error ? (
          <div className='flex h-32 items-center justify-center'>
            <div className='text-center'>
              <p className='text-sm text-red-700 dark:text-red-400'>
                {errorTitle ?? t('dialog.loadDataError')}
              </p>
              <p className='text-xs text-muted-foreground'>{error}</p>
              <LastTry at={errorAt} className='mt-1 text-xs text-muted-foreground' />
              {onRefresh && (
                <Button
                  variant='outline'
                  size='sm'
                  className='mt-3'
                  onClick={() => onRefresh()}
                  data-testid='list-retry'
                >
                  {t('common.retry')}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <TableReorder
            value={reorder ? { state: reorderState as never, off: reorderOff } : undefined}
          >
            {/* Conditional rendering based on view mode */}
            {showsTable ? (
              <TableDesktopView
                table={table}
                framed={framed}
                listLook={listLook}
                sorting={sorting}
                loading={loading}
                manualPagination={manualPagination}
                storePageSize={storePageSize}
                pageSize={pageSize}
                viewMode={viewMode}
                rowExpand={rowExpand}
                handleRowClick={rowClick}
                rowLabel={rowLabel}
                rowHref={rowHref}
                emptyTitle={emptyTitle}
                emptyDescription={emptyDescription}
                emptyIcon={emptyIcon}
                emptyAction={emptyAction}
                enableAdd={enableAdd}
                readOnly={readOnly}
                handleAdd={handleAdd}
              />
            ) : (
              /* Cards view */
              listLook ? (
                <div className={LIST_LOOK.box} tabIndex={0} role='region' aria-label={t('list.recordsRegion')}>
                  {cardsView}
                </div>
              ) : cardsView
            )}

            {/* Footer */}
            {enablePagination && (
              <TableFooter
                table={table}
                manualPagination={manualPagination}
                storePageSize={storePageSize}
                pageSize={pageSize}
                pageCount={pageCount}
                currentPage={currentPage}
                totalItems={totalItems}
                onPaginationChange={onPaginationChange}
                setStorePage={setStorePage}
                setStorePageSize={setStorePageSize}
                enableSelection={enableSelection}
                selectedRowCount={selectedRowCount}
              />
            )}
          </TableReorder>
        )}
        {listStatusBar?.({
          // cards have no handle: nothing to say about dragging
          off: showsTable ? reorderOff : '',
          selectedRows,
        })}
      </div>
      {reorder && (
        <div role='status' aria-live='polite' className='sr-only'>
          {reorderState.announcement}
        </div>
      )}
    </div>
  )
  return <RowExpandProvider value={rowExpand}>{content}</RowExpandProvider>
}

/** A row's id, the key `reorder` saves (rows without one cannot be reordered). */
const rowIdOf = (row: unknown) => String((row as { id?: string | number }).id ?? '')
const noReorder = () => {}
/** A column filter that narrows the rows (an empty value or list does not). */
const hasValue = (v: unknown) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)
