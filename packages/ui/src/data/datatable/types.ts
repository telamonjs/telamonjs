import React from 'react'
import { ColumnDef } from '@tanstack/react-table'
import { SortField } from '../../types/pagination'
import { ColumnFilterConfig } from '../../types/filters'
import { DataTableActionsConfig } from '../../types/actions'
import { BulkAction } from '../BulkActionsToolbar'
import { QueryBuilderField } from '../QueryBuilder'
import { PDFExportOptions } from '../exportUtils'
import type { ExportMenuProps } from '../ExportMenu'
import type { I18nText } from '../../i18n/msg'
import type { ReorderHandler } from '../use-reorder'
import type { RowExpandConfig } from '../row-expand'

/** `DataTable.exportMenuProps`: what the built-in export menu takes beyond the table rows. */
export type DataTableExportMenuProps<TData> = Partial<
  Pick<
    ExportMenuProps<TData>,
    'loadAll' | 'allCount' | 'onServerExport' | 'formats' | 'filename' | 'delimiter'
  >
>

/**
 * DataTableProps - Configuration for DataTable component
 *
 * @category Data
 *
 * @description
 * Comprehensive props interface for the DataTable component. Supports advanced features
 * like server-side pagination, multi-sort, query builder, bulk actions, expandable rows,
 * and mobile-responsive card views.
 */
export interface DataTableProps<TData, TValue> {
  /** TanStack Table column definitions. Required. */
  columns: ColumnDef<TData, TValue>[]

  /** Data array to display. For server-side pagination, pass current page data only. */
  data: TData[]

  /** Unique table ID for Zustand store. Defaults to pathname if not provided. */
  tableId?: string

  /** Table title displayed above the toolbar */
  title?: string

  /** Description text displayed below the title */
  description?: string

  // Search & Filters
  /** Placeholder text for global search input. Default: 'Buscar...' */
  searchPlaceholder?: string

  /** Enable global search functionality. Default: true */
  enableSearch?: boolean

  /** Enable column filters section. Default: true */
  enableFilters?: boolean

  /** Server-side filter options per column. Object with column ID as key. */
  filterOptions?: ColumnFilterConfig

  // Export
  /** Enable export functionality. Default: true */
  enableExport?: boolean

  /** Export formats to enable. Default: ['excel', 'csv', 'pdf'] */
  exportFormats?: Array<'excel' | 'csv' | 'pdf'>

  /** Base filename for exports (without extension). Default: 'export' */
  exportFilename?: string

  /** PDF export options (orientation, page size, etc.). */
  exportPdfOptions?: Omit<PDFExportOptions, 'filename' | 't' | 'locale'>

  /**
   * Extra props for the built-in export menu: `loadAll` (+ `allCount`) to export every
   * server page instead of the table rows, `onServerExport` for an app-side export.
   * `formats`/`filename` here win over `exportFormats`/`exportFilename`.
   */
  exportMenuProps?: DataTableExportMenuProps<TData>

  // Saved Views
  /** Enable saved views functionality (save/load column visibility, sorting, filters). Default: false */
  enableSavedViews?: boolean

  /** Name of default view to load on mount */
  defaultView?: string

  // Toolbar Actions
  /** Enable "Add" button. Default: true */
  enableAdd?: boolean

  /** Text and accessible name of the "Add" button. Default: localized "Add" */
  addLabel?: string

  /** Enable "Refresh" button. Default: true */
  enableRefresh?: boolean

  /** Enable column visibility toggle. Default: true */
  enableColumnVisibility?: boolean

  /** Enable row selection (internal). Default: false */
  enableSelection?: boolean

  /** Enable pagination controls. Default: true */
  enablePagination?: boolean

  /** Initial page size. Default: 10 */
  pageSize?: number

  /** Read-only mode (disables add/edit actions). Default: false */
  readOnly?: boolean

  /** Loading state (shows skeleton). Default: false */
  loading?: boolean

  /** Error message to display */
  error?: string

  /** When it failed, shown under the message (the query's `errorUpdatedAt`) */
  errorAt?: number | Date

  /** Title above the error message. Default: localized "Failed to load data" */
  errorTitle?: string

  /** Title for empty state. Default: 'Nenhum item encontrado' */
  emptyTitle?: string

  /** Description for empty state. Default: 'Tente ajustar os filtros ou adicione novos itens.' */
  emptyDescription?: string

  /** Icon for empty state: a Lucide icon name. Default: a list icon (a grid icon in the cards view) */
  emptyIcon?: string

  /**
   * A button under the empty-state texts, in the table and in the cards. Replaces the table's
   * own "Add item" button; `null` shows none.
   */
  emptyAction?: React.ReactNode

  // Callbacks
  /** Callback when "Add" button is clicked. Defaults to `router.push('${pathname}/adicionar')` */
  onAdd?: () => void

  /** Callback when "Refresh" button is clicked */
  onRefresh?: () => void

  /** Callback when "Export" button is clicked (legacy, use `ExportMenu` instead) */
  onExport?: () => void

  /**
   * Callback when row is clicked. **Without it, a row click navigates to
   * `${pathname}/${row.id}`** (unless `readOnly` or `rowClickNavigation={false}`).
   */
  onRowClick?: (row: TData) => void

  /** Accessible name of a clickable row, e.g. `row => \`Open ${row.code}\``. Default: the row's text. */
  rowLabel?: (row: TData) => string | undefined

  /**
   * The page a row opens, as a link: click or Enter navigates, Ctrl/Cmd/Shift + click,
   * Ctrl/Cmd + Enter or a middle click open a new tab, and screen readers find a real link.
   * A row it answers `undefined` for keeps `onRowClick`. Wins over `onRowClick` and the
   * default `${pathname}/${row.id}` navigation.
   */
  rowHref?: (row: TData) => string | undefined

  /**
   * Default row-click navigation to `${pathname}/${row.id}` when there is no `onRowClick`.
   * Set `false` for lists without a detail route (e.g. hub tabs). Default: `true`.
   */
  rowClickNavigation?: boolean

  /** Custom className for container div */
  className?: string

  /**
   * Border, rounded corners and card background around the table. `false`: edge to edge, only the
   * lines between rows. Default: the app's (`ListDefaultsProvider`), else `true`.
   */
  frame?: boolean

  // Advanced Features
  /** Enable density toggle (compact/comfortable/spacious). Default: true */
  enableDensity?: boolean

  /**
   * Initial density (store viewMode) applied on the first initialization
   * of the tableId. Default: 'comfortable' (datatable-store default). If the
   * tableId was already initialized (e.g. by ListPage), the prop does not override it.
   */
  defaultDensity?: ViewMode

  /** Enable fullscreen toggle. Default: false */
  enableFullscreen?: boolean

  /** Enable bulk actions toolbar when rows are selected. Default: false */
  enableBulkActions?: boolean

  /** Bulk actions configuration (delete, export, etc.) */
  bulkActions?: BulkAction<TData>[]

  /** Enable row selection checkboxes. Default: false */
  enableRowSelection?: boolean

  // Header Actions
  /** Custom action buttons to display in toolbar */
  headerActions?: Array<{
    label: string
    icon?: React.ReactNode
    onClick: () => void
    variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost'
    loading?: boolean
  }>

  // Mobile Features
  /** Enable mobile card view on small screens. Default: true */
  enableMobileCards?: boolean

  /** Default view mode (table or cards). Default: 'table' */
  defaultViewMode?: 'table' | 'cards'

  /** Actions to display in mobile cards */
  cardActions?: Array<{
    label: string
    onClick: (data: TData) => void
    variant?: 'default' | 'destructive'
  }>

  /** Custom card component for mobile view */
  cardComponent?: React.ComponentType<{
    data: TData
    onClick?: (data: TData) => void
  }>

  // Server-side Pagination
  /** Enable server-side pagination (manual control). Default: false */
  manualPagination?: boolean

  /** Total page count (for server-side pagination) */
  pageCount?: number

  /** Current page number (1-indexed, for server-side pagination) */
  currentPage?: number

  /** Total items count (for server-side pagination) */
  totalItems?: number

  /** Callback when pagination changes. `(page: number, pageSize: number) => void` */
  onPaginationChange?: (page: number, pageSize: number) => void

  /** Callback when global search changes (debounced 300ms). Server-side only. */
  onSearchChange?: (search: string) => void

  /** Callback when sorting changes. Server-side only. */
  onSortChange?: (sorting: SortField[]) => void

  /** Callback when column filters change. Server-side only. */
  onColumnFiltersChange?: (filters: Record<string, unknown>) => void

  // Multi-sort Options
  /** Enable multi-column sorting (automatic stacking). Default: true */
  enableMultiSort?: boolean

  // Actions Column
  /** Enable actions column (auto-injected if not present). Default: true */
  enableActions?: boolean

  /** Full actions configuration. */
  actionsConfig?: DataTableActionsConfig<TData>

  /**
   * Rows the user reorders: a drag-handle column first, the up and down arrow
   * keys on a focused handle, and "Move up"/"Move down" in the row menu (when
   * there is an `actionsConfig`). Rows are identified by their `id`.
   */
  reorder?: DataTableReorder<TData>

  /**
   * The look of an infinite list, with the status bar this returns: `ListPage` with `list.reorder`.
   * `off`: why the rows cannot be dragged now ('' without a reason), undefined when they can.
   * @internal
   */
  listStatusBar?: (state: { off: string | undefined; selectedRows: TData[] }) => React.ReactNode

  // Query Builder (Advanced Filters)
  /** Enable visual query builder for advanced filtering. Default: false */
  enableQueryBuilder?: boolean

  /** Fields available for query builder (field definitions) */
  queryBuilderFields?: QueryBuilderField[]

  /** Callback when query builder changes (returns Prisma where object) */
  onQueryBuilderChange?: (where: Record<string, unknown> | undefined) => void

  // Rows that open in place
  /**
   * Rows that open in place: an arrow column, and what `render` returns under the open
   * row (inside the card, in the cards view). Ignored with `reorder`.
   */
  expand?: RowExpandConfig<TData>

  /** @deprecated Use `expand`: `expand={{ render }}` is this plus `expandableRowContent`. */
  enableExpandableRows?: boolean

  /** @deprecated Use `expand`: `expand={{ render: expandableRowContent }}`. */
  expandableRowContent?: (row: TData) => React.ReactNode

  /** Hide the toolbar (search, filters, actions). Use when an external toolbar controls the table. */
  hideToolbar?: boolean

  /** Hide the title and description section above the toolbar. */
  hideTitleSection?: boolean
}

/**
 * ViewMode - Density options for table rows
 *
 * @category Data
 */
export type ViewMode = 'comfortable' | 'compact' | 'spacious'

/** Internal alias for the toolbar custom action items (same shape as DataTableProps['headerActions']). */
export type DataTableHeaderActions<TData, TValue> = NonNullable<
  DataTableProps<TData, TValue>['headerActions']
>

/** Internal alias for mobile card actions (same shape as DataTableProps['cardActions']). */
export type DataTableCardActions<TData, TValue> = NonNullable<
  DataTableProps<TData, TValue>['cardActions']
>

/**
 * `DataTable` `reorder`. Dragging turns itself off, with the reason on the
 * handles, while a search, a column filter or a column sort changes what the
 * rows show, and while a server page does not hold every row (`totalItems`);
 * with `partial`, only a column sort does.
 *
 * @category Data
 */
export interface DataTableReorder<TData> {
  /** Saves every row id in the new order. The table shows it at once; a rejection puts the order back. */
  onReorder: ReorderHandler
  /** The row's name in the handle's label and the announcements. Default: its id. */
  getLabel?: (row: TData) => string
  /** Turns dragging off; a text says why (a filter of the page that hides rows, say). */
  disabled?: boolean | I18nText
  /**
   * `onReorder` takes the rows shown only (the server keeps the hidden ones in
   * place): a search, a column filter or a partial page leave dragging on; a
   * column sort still turns it off.
   */
  partial?: boolean
}
