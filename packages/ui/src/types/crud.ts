/**
 * CRUD Configuration Types
 *
 * @see apps/docs/content/docs/patterns/react-query.mdx for migration guide
 *
 * This module provides a unified configuration interface for CRUD operations,
 * consolidating all ListPage, Form, Query/Actions, and Dialogs configuration
 * into a single source of truth.
 *
 * React Query is the only supported data pattern.
 *
 * @example React Query (the only supported pattern):
 * ```typescript
 * 'use client'  // Required!
 *
 * import { parametrosApi } from '@/lib/api/parametros-client'
 *
 * export const parametrosConfig: CrudConfig<Parametro, ParametroFormData> = {
 *   module: {
 *     name: 'parametros',
 *     title: 'Parameters',
 *     description: 'Manage system parameters',
 *     route: '/admin/administracao/parametros'
 *   },
 *   list: {
 *     title: 'Parameters',
 *     description: 'List of system parameters',
 *     searchPlaceholder: 'Search parameters...',
 *     columns: [...],
 *     defaultSortBy: 'nome',
 *     defaultPageSize: 10,
 *     serverSidePagination: true
 *   },
 *   form: {
 *     sections: [...],
 *     validation: parametrosValidation
 *   },
 *   query: {
 *     queryKey: ['parametros'],
 *     queryFn: parametrosApi.list
 *   },
 *   mutations: {
 *     create: {
 *       mutationFn: parametrosApi.create,
 *       invalidates: [['parametros']]
 *     },
 *     update: {
 *       mutationFn: ({ id, data }) => parametrosApi.update(id, data),
 *       invalidates: [['parametros'], (id) => ['parametros', id]]
 *     },
 *     delete: {
 *       mutationFn: ({ id }) => parametrosApi.delete(id),
 *       invalidates: [['parametros']]
 *     }
 *   }
 * }
 * ```
 */

import type { ColumnDef, HeaderContext } from '@tanstack/react-table'
import type { RowExpandConfig } from '../data/row-expand'
import type { RowGroupConfig } from '../data/row-group'
import type { z } from 'zod'
import type {
  UseQueryOptions,
  UseMutationOptions,
  QueryKey,
} from '@tanstack/react-query'
import type { ComponentType, ReactNode } from 'react'
import type { UrlWriteOptions } from '../hooks/useUrlSync'
import type { ActionConfig, DataTableActionsConfig } from './actions'
import type { ListQueryParams, PaginatedResponse, SortField } from './pagination'
import type { ExportFormat } from '../data/ExportMenu'
import type { CsvDelimiter } from '../data/exportUtils'
import type { ExportColumn } from '../components/export/ExportButtons'
import type { ConfirmSaveConfig, FormSection } from './forms/admin-form'
import type { DialogHeaderConfig } from './dialog-header'
import type { DialogSize, DialogHeight } from '../utils/spacing'
import type { DialogSubmitAction, FormActionResult } from '../components/forms/AdminForm'
import type { PortalFooterAction, ViewPortalSection } from '../components/dialog/view-portal-dialog'
import type { I18nText } from '../i18n/msg'
import type { IconComponent } from './menu'

/**
 * Distributes `Omit` over a union so each member keeps its own discriminant
 * instead of collapsing into the union of all members' keys.
 */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never

/**
 * `ColumnDef` with a translatable `header`: a literal, a `MessageRef` (`msg('users.name')`,
 * resolved via `useText()` at the ListPage boundary — see `resolveColumns()`), or the
 * original render function (receives the raw `HeaderContext`, untouched).
 */
export type CrudColumnDef<T> = DistributiveOmit<ColumnDef<T>, 'header'> & {
  header?: I18nText | ((ctx: HeaderContext<T, unknown>) => ReactNode)
  /** Fixed width in px, padding included; a longer text is cut with an ellipsis. Default: the content decides. */
  size?: number
  /**
   * `meta.label`: plain-text name of the column where a header FUNCTION cannot be
   * rendered — CSV/Excel/PDF export, column selector, filters panel, mobile card. Without it
   * those places fall back to `column.id`. Ignored when `header` is a string/`msg()`.
   */
  meta?: ColumnDef<T>['meta'] & {
    label?: I18nText
    /**
     * Only in the export (CSV/Excel/PDF), never in the table: keeps
     * the export complete when the table merges fields into one cell (e.g.
     * cliente + CNPJ).
     */
    exportOnly?: boolean
    /**
     * The cell as written to the export (CSV, Excel and PDF), from the raw value and the
     * row (a unit, a label); the table's `cell` renderer never reaches the file.
     */
    exportFormat?: ExportColumn<T>['format']
    /** Excel column width, in characters. Default: fitted to the content (10–50). CSV and PDF ignore it */
    exportWidth?: number
    /**
     * Place of the column in the mobile card of an infinite list (`list.mobile: 'cards'`):
     * `'title'` (bold first line), `'subtitle'` (small line under it; several columns share it,
     * separated by a dot, the empty ones left out), `'detail'` (a
     * "label  value" row, up to 3), `'badge'` (a short status — e.g. a `StatusBadge` — in
     * the card's top row, before the "..." menu) or `false` (left out). The cell renders
     * with the column's own `cell`. Without it, the first column is the title and the next
     * two are details; no badge.
     */
    mobile?: 'title' | 'subtitle' | 'detail' | 'badge' | false
    /**
     * The column that takes the width the others leave, for a long text: it is cut with an
     * ellipsis instead of pushing the table sideways. Use it in one column per list. `size`
     * is then its minimum (default 128 px).
     */
    grow?: boolean
    /**
     * Alignment of the header and the cells, in every table; the mobile card does not use it.
     * `'right'` also gives the figures one width (`tabular-nums`), for amounts and counts. It is
     * the cell's `text-align`: a `cell` that returns a flex box aligns its own content.
     * Default: left.
     */
    align?: 'left' | 'center' | 'right'
  }
}

/**
 * Module metadata for identification and routing
 */
export interface ModuleMetadata {
  /** Unique module identifier (e.g., 'parametros', 'produtos') */
  name: string
  /** Human-readable module title */
  title: I18nText
  /** Module description for UI */
  description: I18nText
  /** Base route for the module */
  route: string
}

/**
 * Filter option for the toolbar
 */
export interface ToolbarFilterOption {
  value: string
  label: I18nText
  /** Dot color class (e.g. 'bg-green-500') — renders colored dot before label */
  dot?: string
  /** CSS class applied when this option is active */
  activeClass?: string
  /**
   * Row count shown next to the label of the button (`displayMode: 'buttons'`),
   * e.g. from a facet query. Left out while it loads: no number is shown.
   */
  count?: number
  /**
   * Less used option: not a button in the toolbar; listed in the "Filters"
   * panel (and shown as a removable chip when active)
   */
  more?: boolean
  /** Renders `data-help-target` on this status button: a help step's "Show on screen" can point at it. */
  helpTarget?: string
}

/**
 * Declarative filter for the toolbar
 * Rendered as button group (FilterButtons pattern)
 */
export interface ToolbarFilterConfig {
  /** Key that becomes the query param (e.g. 'ativo', 'status') */
  key: string
  /** Label for accessibility */
  label: I18nText
  /**
   * Filter options, the "no filter" choice first. With `loadOptions`, the fixed ones, shown
   * before the loaded ones; `[]` for none (the "no filter" choice is then "All").
   */
  options: ToolbarFilterOption[]
  /**
   * Options that come from the server (clients, units), after the fixed `options`.
   * `displayMode: 'select'` only. Loaded through React Query when the select first opens,
   * or at once when the value (e.g. from the URL) is not a fixed option: the trigger shows
   * the "no filter" wording until its label arrives. More than 10 options get a search
   * field, over what was loaded: it is not a server search.
   */
  loadOptions?: () => Promise<ToolbarFilterOption[]>
  /**
   * Initial value (default: first option). With `allValue` set it applies even
   * when it is the first option.
   */
  defaultValue?: string
  /**
   * The option value that means "no filter" (dropped from the query, shown when
   * nothing is selected). Set it and the first option is an ordinary option and
   * `'todos'`/`'all'` are ordinary values. Without it, the first option is the
   * "all" choice and `''`/`'todos'`/`'all'` mean "no filter".
   */
  allValue?: string
  /** Custom className */
  className?: string
  /** Display mode: 'buttons' (ButtonGroup) or 'select' (compact dropdown). Default: 'buttons' */
  displayMode?: 'buttons' | 'select'
  /**
   * Renders `data-help-target` on the filter (the button group, or the select's trigger):
   * a help step's "Show on screen" can point at it. Options take their own.
   */
  helpTarget?: string
  /**
   * Row counts of the buttons, by option value: the list calls it with its
   * search and filters minus this filter's own key (`page: 1`), and refetches
   * when they change or the list's query is invalidated. The "no filter"
   * option (`allValue`, else the first) gets the sum, or its own key when the
   * result has one (statuses that overlap, so the sum would count a row twice:
   * `{ all: 40, OPEN: 12, LATE: 5 }`); an option's own `count` wins. E.g.
   * `counts: params => api.statusCounts(params)` resolving `{ OPEN: 12, CLOSED: 30 }`.
   */
  counts?: (params: ListQueryParams) => Promise<Record<string, number>>
  /**
   * Buttons only: show the "no filter" option (`allValue`, else the first
   * option) as the LAST button, with its label and `count`, instead of hiding
   * it; `'start'` puts it first. Default `false`: the reset is the active button toggled off.
   */
  showAll?: boolean | 'start'
}

/**
 * Toolbar config for embedded ListPage
 */
export interface ToolbarConfig {
  /**
   * The page's title in the toolbar's own row, for a page without an `AdminHeader`: an `h1`, or an
   * `h2` in an `embedded` list. When the row does not fit, the counter, Export and Refresh move into
   * the "⋯" menu before it is cut; after that it ends in an ellipsis, so no filter collapses
   * because of a long one. On a phone it has a line of its own above the search. In a section (`AdminTabs`, `AdminPortal`) the tab names the list and no title shows.
   */
  title?: I18nText
  /** Icon before `title`: a `getIcon()` name or a component. */
  icon?: string | IconComponent
  /**
   * Right after `title` (e.g. a "pin this page" star). Replaces the `titleAddon` of
   * `AdminHeaderDefaultsProvider`; `null` hides it here.
   */
  titleAddon?: ReactNode
  /** Declarative Select filters */
  filters?: ToolbarFilterConfig[]
  /**
   * Show the search field (default: true). Turn it off when selectors in
   * `toolbarPrepend` or `filters` replace it.
   */
  showSearch?: boolean
  search?: {
    /**
     * Width of the search field on a desktop: `'md'` (default), `'sm'` (13rem), `'lg'` (half as wide again, giving
     * the difference back before any other control has to collapse) or `'fill'` (all the free space
     * of the row, never less than `'md'`). A phone gives it the whole line.
     */
    width?: 'sm' | 'md' | 'lg' | 'fill'
  }
  /** Show counter (default: true) */
  showCounter?: boolean
  /**
   * `data-help-target` values for the toolbar's own controls, so a help step's
   * "Show on screen" can point at them: `{ add: 'orders-new', filters: 'orders-filters' }`.
   * While Export and Refresh are inside the "⋯" menu, theirs point at its button.
   */
  helpTargets?: { add?: string; refresh?: string; filters?: string; search?: string; export?: string }
  /**
   * Counter label (default: localized "{count} results").
   * - string / function → rendered as `"{n} {label}"` (legacy).
   * - MessageRef → if its message uses `{count}` (ICU plural, e.g.
   *   `{count, plural, one {# produto} other {# produtos}}`), `count` is injected into `values` and the
   *   message renders on its own; otherwise it keeps the `"{n} {label}"` prefix.
   */
  counterLabel?: I18nText | ((count: number) => string)
  /** Show refresh (default: true) */
  showRefresh?: boolean
  /**
   * Show the toolbar's "New" button when `dialogs.create` or `list.onAdd` is set (default:
   * true). Turn it off when the page offers its own primary action (a header
   * button opening the create dialog through its `urlParam`).
   */
  showAdd?: boolean
  /**
   * A "Columns" button where the user hides columns: in the table, in the cards of a phone and in
   * the export. The choice is kept per table (`tableId`) until the page reloads. A column with
   * `enableHiding: false`, the selection and the actions always show. Default: `false`; the toolbar
   * of a standalone paginated table has its own.
   */
  showColumns?: boolean
  /**
   * Where the create button sits on desktop: `'start'` (default) before refresh and the "⋯"
   * menu, `'end'` after them, as the last control of the row. On phones it is always the last one.
   */
  addPosition?: 'start' | 'end'
  /**
   * Export + Refresh in one "⋯" menu instead of two buttons (less crowded
   * toolbar). A row that does not fit does this on its own (see `collapse`).
   */
  actionsMenu?: boolean
  /** A thin line between the `filters` of the desktop row (default: true) */
  filterSeparators?: boolean
  /** The funnel icon on the `select` filters, before their label (default: true) */
  filterIcon?: boolean
  /**
   * Phone: one "Filters" button holds every filter, the status buttons too (they leave the bar, and
   * the active one shows as a chip), with "Clear" and "Show 42 results" at the bottom of the
   * sheet. A choice applies at once, so the number follows it and closing the sheet any other way
   * keeps it. On a desktop the "Filters" panel gets the same two buttons. Default: `false`.
   */
  filtersMenu?: boolean
  /**
   * When the desktop row does not fit (default: true), it collapses in stages
   * while it still does not fit: the `select` filters move into the Filters
   * panel, then the counter, Export and Refresh into the "⋯" menu, then the
   * status buttons become a dropdown, then the row wraps. With a `title`, the "⋯"
   * menu comes first. Controls never shrink below their content. `false`: nothing collapses, the row wraps on a tablet and scrolls sideways from 1024 px on.
   */
  collapse?: boolean
}

/** The status bar under an infinite list, and under one with `reorder` */
export interface ListStatusBarConfig {
  /** "100 of 129 items". Default: `true` */
  count?: boolean
  /** "All items loaded" at the right, once an infinite list has them all. Default: `true` */
  allLoaded?: boolean
  /** A line between the count and `footerContent`, gone when that goes to a line of its own. Default: `false` */
  separator?: boolean
}

/**
 * List page configuration
 */
/** Current query of a ListPage, handed to `toolbarContent` (as a function) and `list.onExport` */
export interface ListQueryState {
  /** Search box value, as typed */
  search: string
  /** Every active filter: toolbar filters (resets dropped), column filters and `urlFilters` */
  filters: Record<string, unknown>
  /** Current sort */
  sorting: SortField[]
  /**
   * The params the list passes to `query.queryFn` (debounced search, one sort column).
   * `page`/`pageSize` are the paginated view's; set your own when fetching everything for an export.
   */
  params: ListQueryParams
}

/** Options of `list.exportAll` */
export interface ExportAllOptions {
  /** Rows per request (default: `list.defaultPageSize` or 50, what the list itself requests) */
  pageSize?: number
  /** Row cap (default 10 000): past it the file holds the first rows and a warning says so */
  maxRows?: number
}

export interface ListConfig<T> {
  /** Page title */
  title: I18nText
  /** Page description/subtitle */
  description: I18nText
  /** Search input placeholder */
  searchPlaceholder?: I18nText
  /** Text (and accessible name) of the create button, e.g. `msg('orders.new')`. Default: localized "New" ("Add" in the paginated table's own toolbar). */
  createLabel?: I18nText
  /**
   * What the create button does (toolbar and empty state), instead of opening `dialogs.create`:
   * go to a page, open the app's own dialog. The button then shows without `dialogs.create` and
   * without a `form`; `permissions.create` and `toolbar.showAdd` still decide if it shows.
   */
  onAdd?: () => void
  /**
   * Empty-state title for a list with no rows. Applies only when no search/filter is active
   * (an active search keeps the localized "no results" text). Works for DataTable and InfiniteList.
   * Default: localized "No items found".
   */
  emptyTitle?: I18nText
  /**
   * Empty-state description; same rules as `emptyTitle`. Default: "Start by adding a new item"
   * when the "New" button shows, else a neutral "There are no items to show yet" (no `form`,
   * no `dialogs.create`, or `permissions.create` denied). Set alone, it shows in both cases;
   * with `emptyDescriptionReadOnly` it is the text for users who can create.
   */
  emptyDescription?: I18nText
  /**
   * Empty-state description when the "New" button does not show (no create dialog or
   * `permissions.create` denied). Default: `emptyDescription`, else the neutral text.
   */
  emptyDescriptionReadOnly?: I18nText
  /**
   * Empty-state icon: a Lucide icon name, like the dialog header's `icon` (e.g. the
   * module's menu icon). Shown for an empty list and for a search with no results.
   * Default: a generic list icon.
   */
  emptyIcon?: string
  /**
   * What the empty state offers instead of the create button: another button, more than one, or
   * `null` for none. Only for a list with no rows: with a search or filter active, "Clear search
   * and filters" stays. No permission hides it: that is up to the app.
   */
  emptyAction?: ReactNode
  /**
   * Title of the error state, when the list could not load (the error's own message goes under
   * it, with "Try again"). Default: localized "Failed to load data".
   */
  errorTitle?: I18nText
  /**
   * What to say about the whole list (an alert, a total, a pending import), full width between
   * the toolbar and the rows; it does not scroll with them. A component, so it can use hooks;
   * `null` takes no space. Declare it at module level. `ListNotice` draws the strip. In the
   * paginated list, whose table brings its own toolbar, it is above the title and the toolbar.
   */
  notice?: ComponentType
  /**
   * What a row click does, instead of opening `dialogs.view` (e.g. an app's own
   * dialog behind its own URL param: `(row, { setParams }) => setParams({ order: row.id })`).
   * `setParams` is `useUrlSync`'s. The row actions and the detail link keep
   * working. Without it, a row click opens the view dialog when there is one.
   */
  onRowClick?: (
    row: T,
    helpers: {
      setParams: (updates: Record<string, string | number | null | undefined>, options?: UrlWriteOptions) => void
    }
  ) => void
  /**
   * The page a row opens (a detail hub), as a real link: click or Enter navigates,
   * Ctrl/Cmd/Shift + click, Ctrl/Cmd + Enter or a middle click open a new tab, and screen
   * readers find a link. Wins over `onRowClick` and `dialogs.view` for the rows it answers;
   * return `undefined` for a row without a page. On mobile cards a tap navigates.
   *
   * @example rowHref: row => `/admin/customers/${row.id}`
   */
  rowHref?: (row: T) => string | undefined
  /** Table columns definition */
  columns: CrudColumnDef<T>[]
  /** Default sort field: the column id or its data path (`'customer.name'`) */
  defaultSortBy?: string
  /** Default sort order (default: 'asc') */
  defaultSortOrder?: 'asc' | 'desc'
  /**
   * What the list sends as `sortBy` to `query.queryFn` (and `list.onExport`,
   * `toolbarContent`, the URL with `urlSync`, `exportAll`).
   * - `'id'` (default): the TanStack column id. A dotted `accessorKey` arrives
   *   with every `.` turned into `_` (`customer.name` → `customer_name`).
   * - `'path'`: the column's `accessorKey` with its dots (`customer.name`,
   *   `_count.items`); a column without one (`accessorFn`, display) sends its `id`.
   *
   * Stored sorts (saved views, `defaultSortBy`) work in either form in both modes.
   * `'path'` becomes the default in the next major.
   * @default 'id'
   */
  sortParam?: 'id' | 'path'
  /** Default page size */
  defaultPageSize?: number
  /** Enable server-side pagination */
  serverSidePagination?: boolean
  /** Enable export functionality */
  enableExport?: boolean
  /** Export file name, without extension: the date and the format's extension are appended */
  exportFilename?: string
  /**
   * What "Export all" exports. By default, the rows already loaded in the browser — with
   * infinite scroll, only the pages scrolled so far. `true` fetches every row matching the
   * current search, filters and sort through `query.queryFn`, page by page, with a progress
   * toast and Cancel, up to `maxRows` (10 000). For bigger exports, use `onExport`.
   */
  exportAll?: boolean | ExportAllOptions
  /** Formats the export menu offers (default: Excel, CSV, PDF) */
  exportFormats?: ExportFormat[]
  /**
   * What separates the fields of the exported CSV. `';'` opens in columns in an Excel whose decimal mark is
   * the comma. Default: the one of `ListDefaultsProvider`, else `','`.
   */
  exportDelimiter?: CsvDelimiter
  /**
   * App-side export, e.g. a file the server generates from the same query: the menu lists
   * `exportFormats` only and calls this with the list's current query. Wins over `exportAll`;
   * shows the export menu even without `enableExport`. Throw to show the export error toast;
   * announcing success (or a queued job) is up to you. `visibleColumns`: the ids of the columns
   * on the screen, in order, without the ones the user hid in the column chooser.
   */
  onExport?: (state: ListQueryState & { visibleColumns: string[] }, format: ExportFormat) => unknown
  /** Toolbar config for embedded mode */
  toolbar?: ToolbarConfig
  /**
   * Paginated mode (`infiniteScroll: false`) without `dialogs.view`: a row click navigates to
   * `${pathname}/${id}` by default. `false` disables it (DataTable `rowClickNavigation`).
   */
  rowClickNavigation?: boolean
  /**
   * Use infinite scroll + virtualisation instead of paginated DataTable.
   *
   * **Default: `true`** (infinite scroll is the default for all ListPage instances,
   * both embedded and standalone).
   *
   * Set `false` to opt-out and use the classic DataTable with server-side
   * pagination. Opt-out is appropriate when:
   * - The backend does not return `PaginatedResponse` with `page`/`totalPages`
   * - The UI needs "jump to page N" navigation
   * - The list is short and classic pagination is preferred
   *
   * **Requirement when using infinite (default):** `query.queryFn` MUST return
   * `PaginatedResponse<T>` with `page`, `totalPages`, and `total` fields so
   * `useInfiniteListQuery` can determine when to stop fetching pages.
   *
   * @default true
   */
  infiniteScroll?: boolean

  /**
   * Rows the user reorders by dragging a handle, with the arrow keys on it, or
   * with "Move up"/"Move down" in the row menu. The list looks like an
   * infinite one (`frame: true`: like the paginated table) but does not load
   * by scrolling, and must hold every row of the order on its page; a search,
   * a column sort, a filter other than `within`, or rows past the page turn
   * dragging off, with the reason in the status bar and on the handles. After
   * a save the list refetches.
   */
  reorder?: ListReorderConfig<T>
  /**
   * Rows that open in place: an arrow per row, and what `render` returns under it
   * (inside the card, on mobile cards). `layout: 'rows'` returns `SubRow`s aligned to
   * the columns. The row click keeps doing what it does. Ignored with `reorder`.
   *
   * @example expand: { render: order => <OrderItems orderId={order.id} /> }
   */
  expand?: RowExpandConfig<T>
  /**
   * A heading whenever `key` changes from one row to the next, e.g. a list by week. The order
   * comes from the server: the list neither sorts nor gathers, so set `defaultSortBy` to what
   * the groups follow. Sorted by another column the same group can come back further down;
   * turn off the sort of the columns that would (`enableSorting: false`). Infinite scroll only:
   * ignored in the paginated table and with `reorder`.
   *
   * @example groupBy: { key: order => order.week, label: week => msg('orders.week', { week }) }
   */
  groupBy?: RowGroupConfig<T>
  /**
   * Infinite scroll and `reorder` below 768px: `'cards'` renders each row as a card instead of a table
   * row: ListPage's `cardComponent` when given, else a card built from the columns'
   * `meta.mobile`. Row actions go to the card's "..." menu and a tap does what a row click
   * does. Default: the table on every screen.
   */
  mobile?: 'cards'
  /**
   * The paginated table (`infiniteScroll: false`) inside a border with rounded corners and the card
   * background; `false` leaves only the lines between rows. An infinite list has no frame. Default:
   * the app's (`ListDefaultsProvider`), else `true`. With `reorder`, only `true` (here or the app's)
   * gives the list the look of that table; without it, it looks like an infinite list.
   */
  frame?: boolean
  /**
   * What the status bar under the rows shows (infinite scroll, `reorder`), over the app's
   * (`ListDefaultsProvider`) field by field. With nothing left to show, there is no bar.
   */
  statusBar?: ListStatusBarConfig
}

/**
 * Form configuration (shared by create/edit/dialogs)
 */
export interface FormConfig {
  /** Form sections with fields */
  sections: FormSection | FormSection[]
  /** Zod validation schema (optional: without it the form submits unvalidated) */
  validation?: z.ZodSchema
  /** Use tabs for sections (default: false for create, true for edit) */
  useTabs?: boolean
  /**
   * Titles of the sections: `'auto'` shows them from two sections on, `'always'` also shows the
   * title of a single one. With tabs the title is the tab's.
   * @default 'auto'
   */
  sectionTitles?: 'auto' | 'always'
  /**
   * Callback fired when any form field value changes.
   * Use to auto-fill fields based on other field selections.
   *
   * @param params.field - Name of the field that changed
   * @param params.value - New value of the field
   * @param params.values - All current form values
   * @param params.setValue - Function to set another field's value
   *
   * @example
   * ```typescript
   * onFieldChange: async ({ field, value, setValue }) => {
   *   if (field === 'tipoId' && value) {
   *     const tipo = await tipoApi.getById(value as string)
   *     setValue('consumo', tipo.consumo)
   *   }
   * }
   * ```
   */
  onFieldChange?: (params: {
    field: string
    value: unknown
    values: Record<string, unknown>
    setValue: (name: string, value: unknown) => void
  }) => void | Promise<void>
}

/**
 * React Query configuration for data fetching
 */
export interface QueryConfig<T> {
  /** Query key for React Query */
  queryKey: QueryKey
  /**
   * Fetches one page. Gets what the list sends (`ListQueryParams`: one sort column as
   * a string), so an API client's list function fits as is: `queryFn: api.list`.
   */
  queryFn: (params: ListQueryParams) => Promise<PaginatedResponse<T>>
  /** Stale time in milliseconds (default: 5000) */
  staleTime?: number
  /**
   * Refetch interval in milliseconds (false to disable, default: false).
   * Infinite scroll refetches every loaded page.
   */
  refetchInterval?: number | false
  /** Additional React Query options. Infinite scroll reads only `refetchIntervalInBackground`. */
  options?: Omit<
    UseQueryOptions<PaginatedResponse<T>>,
    'queryKey' | 'queryFn' | 'staleTime' | 'refetchInterval'
  >
}

/**
 * Mutation configuration for a single operation
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- public generic defaults; `unknown` would break consumers that omit the type args or rely on bivariant mutationFn/callback inputs. Narrowing is a public-API change (requires a breaking-change review).
export interface MutationConfig<TInput = any, TOutput = any> {
  /** Mutation function */
  mutationFn: (input: TInput) => Promise<TOutput>
  /** Query keys to invalidate on success (supports dynamic keys with ID) */
  invalidates: (QueryKey | ((id?: string) => QueryKey))[]
  /** Optional success callback */
  onSuccess?: (data: TOutput, variables: TInput) => void
  /** Optional error callback */
  onError?: (error: Error, variables: TInput) => void
  /** Additional React Query options */
  options?: Omit<
    UseMutationOptions<TOutput, Error, TInput>,
    'mutationFn' | 'onSuccess' | 'onError'
  >
}

/**
 * React Query mutations configuration.
 *
 * `TResult` is the `data` that create/update resolve: the entity by default.
 * An API whose actions answer something else (`{ id }`, nothing in particular)
 * says so once, `CrudConfig<User, UserFormData, { id: string }>` (or `unknown`),
 * and `onSuccess` gets that type.
 */
export interface MutationsConfig<T, TFormData = T, TResult = T> {
  /**
   * Create mutation. Optional — omit for a read-only module
   * (no stub required; the create dialog/button simply won't be wired).
   */
  create?: MutationConfig<
    TFormData,
    { success: boolean; message?: string; data?: TResult }
  >
  /**
   * Update mutation. Optional — omit for a read-only (or
   * create-only) module.
   */
  update?: MutationConfig<
    { id: string; data: Partial<TFormData> },
    { success: boolean; message?: string; data?: TResult }
  >
  /**
   * Delete mutation. Optional — omit for a module with no
   * delete action.
   */
  delete?: MutationConfig<
    { id: string },
    { success: boolean; message?: string }
  >
  /**
   * Get record for editing (optional - can use query with ID). May resolve the
   * form data or the entity itself (e.g. the API's `getById`): the edit form
   * reads the fields it declares by name.
   */
  getForEdit?: (id: string) => Promise<TFormData | T>
  /** Get record for viewing (optional - can use query with ID) */
  getForView?: (id: string) => Promise<T>
}

/**
 * Dialog configuration for in-page modals
 */
export interface DialogConfig<T> {
  /** Dialog title (I18nText or function that receives item; in `create`, the default values of the form) */
  title: I18nText | ((item: T) => I18nText)
  /** Description/subtitle */
  description?: I18nText
  /**
   * Edit only: fields shown read-only (the record's parent, e.g. `faturaId` of
   * a payment — fix by deleting and creating under the right one). Create keeps
   * them editable
   */
  lockedFields?: readonly string[]
  /**
   * Default values for form. Keys of `T` keep their type; other keys (form-only
   * fields of a create dialog, e.g. `categoryId`) are accepted as is.
   */
  defaultValues?: Partial<T> & Record<string, unknown>
  /**
   * Custom render function for dialog header.
   * When provided, replaces the default DialogHeader with custom content.
   * Use for rich headers with icons, badges, stats cards, etc.
   */
  renderHeader?: (item: T) => React.ReactNode
  /**
   * Declarative header configuration.
   * Alternative to renderHeader - provides a structured way to configure
   * dialog headers with icons, badges, and stats.
   *
   * When both headerConfig and renderHeader are provided, renderHeader takes precedence.
   *
   * @example
   * ```typescript
   * headerConfig: {
   *   icon: 'Settings',
   *   iconColor: 'purple',
   *   title: (p) => p.nome,
   *   subtitle: (p) => p.codigo,
   *   gradient: 'from-purple-50 to-indigo-50',
   *   badge: {
   *     field: 'api',
   *     variants: { true: 'default', false: 'secondary' },
   *     labels: { true: 'API', false: 'Sistema' }
   *   },
   *   stats: {
   *     columns: 4,
   *     items: [
   *       { label: 'Tipo', value: (p) => getTipo(p.valor), icon: 'FileType', color: 'blue' }
   *     ]
   *   }
   * }
   * ```
   */
  headerConfig?: DialogHeaderConfig<T>
  /**
   * App-defined id of the help topic for this dialog, handed to the
   * `DialogDefaultsProvider` `headerActions` as `ctx.helpKey`. Wins over
   * `headerConfig.helpKey`.
   */
  helpKey?: string
  /**
   * View only: previous/next buttons beside the close button (and Alt+Up / Alt+Down) that walk
   * the rows of the list without closing the dialog. An infinite list loads its next page at the
   * last loaded row; a paginated one stops at its page. With `urlParam` the URL follows and Back
   * leaves the dialog. No buttons for a record outside the loaded rows (opened by a link).
   * @default false
   */
  navigation?: boolean
  /**
   * View only: "Close" in the footer. `true`: always, even with nothing to edit or delete, on a
   * phone too; `'desktop'`: the same, but on a phone only the close button of the header; `false`:
   * on a desktop, beside the other buttons, and no footer without them. Default: the app's
   * (`DialogDefaultsProvider`), else `false`.
   */
  footerClose?: boolean | 'desktop'
  /** Custom render function for dialog content */
  renderContent?: (item: T) => React.ReactNode
  /** Label of the submit button, create and edit only. Default: localized "Create" / "Save" */
  submitText?: I18nText
  /** Use tabs for sections (default: true for edit and create dialogs) */
  useTabs?: boolean
  /**
   * Create and edit: look of the tabs, `'underline'` as in `ContentTabs`. Default: the app's
   * (`DialogDefaultsProvider`), else `'default'`.
   */
  tabsVariant?: 'default' | 'underline'
  /**
   * Create and edit: `false` leaves only Cancel and the submit button in the footer of a form with
   * tabs, without Previous, Next and the dots. Default: the app's (`DialogDefaultsProvider`), else `true`.
   */
  tabsNavigation?: boolean
  /**
   * `false`: Cancel and the submit button of the form without their icons (in `view`, the form
   * of a section of the `portal`). Default: the app's (`DialogDefaultsProvider`), else `true`.
   */
  buttonIcons?: boolean
  /**
   * Extra dialog className. it is merged OVER the `size` preset
   * (the app class wins conflicts such as `max-w-*`) and also reaches the
   * mobile Sheet, minus width/height utilities.
   */
  dialogClassName?: string
  /**
   * Dialog height. `'auto'` (default): content-sized, capped at 90vh.
   * `'full'`: fixed `h-[min(800px,85vh)]` on desktop with the body scrolling
   * inside; the mobile Sheet keeps its own height.
   * @default 'auto'
   */
  dialogHeight?: DialogHeight
  /**
   * A button beside the close button that makes the dialog fill the screen, and back. What was
   * typed stays; every opening starts in the normal size; nothing on a phone.
   * @default false
   */
  maximizable?: boolean
  /**
   * Dialog size preset. When 'auto' (default), computes ideal size from form fields/sections.
   * @default 'auto'
   */
  size?: DialogSize
  /**
   * Query param name for deep-linking this dialog (view / edit / create).
   *
   * When set, ListPage keeps the dialog and the URL in **bidirectional** sync:
   * the dialog opens on load/deep-link, on client-side navigation and on browser
   * back/forward whenever the param is present. **Opening a dialog pushes a
   * history entry, so the browser Back button closes it** and returns to the
   * list; closing (X/ESC) replaces it (no history spam). Neither is a navigation:
   * the address changes at once, and a Server Component that reads the param from
   * `searchParams` sees it on load only.
   * Other params (`?tab`, `?page`, `?sort`, filters) are preserved — never
   * clobbered.
   *
   * - `view` / `edit` carry the entity id: `?view=42`, `?edit=42`.
   * - `create` has no id, so it uses a presence sentinel: `?create=1`.
   * - If several dialog params somehow coexist, precedence is `edit > view >
   *   create` (only one dialog is ever open). In normal operation a single
   *   transition rewrites the params atomically, so only one is ever present.
   *
   * @example
   * ```typescript
   * dialogs: {
   *   view:   { title: 'Detalhes', urlParam: 'view',   renderContent },
   *   edit:   { title: 'Editar',   urlParam: 'edit' },
   *   create: { title: 'Novo',     urlParam: 'create' },
   * }
   * // /admin/cadastro?tab=produtos&view=42 → opens the view dialog for record 42
   * // /admin/cadastro?tab=produtos&edit=42 → opens the edit dialog for record 42
   * // /admin/cadastro?tab=produtos&create=1 → opens the create dialog
   * ```
   */
  urlParam?: string
  /**
   * Renders the view dialog as a `ViewPortalDialog` (grid launcher → rail,
   * optional inline per-section editing) instead of the plain `ViewDialog`,
   * while keeping every ListPage integration (urlParam sync, row-click,
   * `actionsConfig.standard.view` override, edit>view precedence).
   *
   * Mutually exclusive with `renderContent` — when both are set, `portal`
   * wins and a dev warning is logged.
   *
   * `validation` for section edits comes from `form.validation` (no separate
   * field here — one schema per module, same as create/edit).
   *
   * @example
   * ```typescript
   * dialogs: {
   *   view: {
   *     title: p => p.numero,
   *     portal: {
   *       sections: data => [
   *         { value: 'geral', label: 'Overview', icon: 'Info', content: <Geral data={data} /> },
   *       ],
   *     },
   *   },
   * }
   * ```
   */
  portal?: {
    /** Derives the portal sections from the fetched record. */
    sections: (data: T) => ViewPortalSection[]
    /** Section opened by default (skips the grid launcher). */
    defaultSection?: string
    /** `'plain'`: only a text rail, open on the first section — see `ContentPortalProps.variant`. */
    variant?: 'launcher' | 'plain'
    /** Max grid columns at wide breakpoints — see `ContentPortalProps.columns`. */
    columns?: 3 | 4 | 5 | 6
    /**
     * Persists one section's edited values. Called with ONLY that section's field names;
     * `ctx` carries the record `id` and the fetched `item`.
     */
    onSaveSection?: (
      values: Record<string, unknown>,
      section: ViewPortalSection,
      ctx: { id: string; item: T }
    ) => Promise<FormActionResult>
    /**
     * The record's main actions, in a fixed footer: row actions (`visible`, `permission`,
     * `confirmDialog`…), after which come those of `actionsConfig.custom` with `footer` — see `ViewPortalDialogProps.footerActions`.
     */
    footerActions?: PortalFooterAction<T>[]
  }
}

/** The edit dialog: every `DialogConfig` option and its own. */
export interface EditDialogConfig<T> extends DialogConfig<T> {
  /**
   * A question before saving, only when it answers one: called with the values about to be sent
   * and the record, after the validation and before the request. Cancel sends nothing and leaves
   * the form as it was.
   *
   * @example
   * ```typescript
   * confirmSave: (values, item) =>
   *   values.plan !== item.plan ? { title: msg('customers.changePlan'), description: msg('customers.openInvoicesToo') } : null
   * ```
   */
  confirmSave?: (values: Record<string, unknown>, item: T) => ConfirmSaveConfig | null | undefined
}

/** What `dialogs.create.renderContent` gets. */
export interface CreateDialogContentApi {
  /** Closes the dialog, as Cancel does: asks first when `useDialogDirty` says something was typed */
  close: () => void
  /**
   * The record was created: closes the dialog without asking and refreshes the list. No message:
   * yours is the request, so yours is the toast. Wait for it before you navigate
   * (`await created(); router.push(...)`), or the address the dialog clears may cancel it.
   */
  created: () => Promise<void>
}

/** The create dialog: every `DialogConfig` option and its own. */
export interface CreateDialogConfig<T, TResult = T> extends Omit<DialogConfig<T>, 'renderContent'> {
  /**
   * Content of the app in place of the form, for a create that is a small flow (find a person,
   * then fill). The frame, the title, `urlParam`, `maximizable`, the permission and the question
   * about unsaved changes (`useDialogDirty` inside) are the dialog's; there is no footer, and no
   * `form` or `mutations.create` is needed. The options of the form are not used: `submitText`,
   * `submitActions`, `confirmSave`, `defaultValues`, `urlDefaults`, `useTabs`.
   */
  renderContent?: (api: CreateDialogContentApi) => React.ReactNode
  /**
   * A question before saving, only when it answers one: called with the values about to be sent
   * (those of the pressed `submitActions` included), after the validation and before the request.
   * Cancel sends nothing and leaves the form as it was.
   */
  confirmSave?: (values: Record<string, unknown>) => ConfirmSaveConfig | null | undefined
  /**
   * More submit buttons, before the main one: "Publish" (`values`), "Save and open"
   * (`onSuccess`), "Save and new" (`keepOpen`). Enter submits with the main one.
   */
  submitActions?: DialogSubmitAction<T, TResult>[]
  /**
   * The fields a link may fill, by name: `?create=1&type=visit` with `['type']` (needs
   * `urlParam`). Only these: a link must not preset what the person does not notice, so leave
   * out amounts, owners and permissions. The value is converted by the type of the field and
   * wins over `defaultValues`; an invalid one, or an option that does not exist, is ignored.
   * They leave the address with `create` when the dialog closes, so do not reuse the name of a
   * filter of the list.
   */
  urlDefaults?: string[]
}

/**
 * Dialogs configuration (optional - for in-page modals)
 */
export interface DialogsConfig<T, TResult = T> {
  /** View dialog configuration */
  view?: DialogConfig<T>
  /** Edit dialog configuration */
  edit?: EditDialogConfig<T>
  /** Create dialog configuration */
  create?: CreateDialogConfig<T, TResult>
}

/**
 * Page configuration (optional - for dedicated pages)
 */
export interface PagesConfig<T> {
  /** Create page configuration */
  create?: {
    title: I18nText
    description: I18nText
    submitText?: I18nText
    useTabs?: boolean
    defaultValues?: Partial<T>
  }
  /** Edit page configuration */
  edit?: {
    title: I18nText | ((item: T) => string)
    description?: I18nText
  }
  /** Detail page configuration */
  detail?: {
    title?: I18nText | ((item: T) => string)
    renderContent: (item: T) => React.ReactNode
  }
}

/**
 * Permission model of a CrudConfig. Each operation names the permission(s) it
 * needs (any of them, like an action's `permission`); an operation without
 * one stays allowed.
 *
 * Checked with `can` when set (bypass roles, wildcards: pass
 * `perm => checker.can(user, perm)` from `@telamonjs/permissions`), else against
 * `actionsConfig.userPermissions`, else with the `can` of a `PermissionsProvider`
 * above the list (set once for the whole app); with none, everything is allowed
 * (and a development warning says so) — unless `failClosed` is set.
 */
export interface CrudPermissions {
  /** Permission checker; wins over `actionsConfig.userPermissions` and the `PermissionsProvider` */
  can?: (permission: string) => boolean
  /**
   * Deny instead of allow when there is no way to check: with neither `can` nor
   * `actionsConfig.userPermissions` (a missing hook, a session still loading),
   * every declared operation and every action `permission` is denied. Same name
   * and meaning as `failClosed` in `@telamonjs/permissions`. Default `false`.
   */
  failClosed?: boolean
  /** The "New" button and the create dialog */
  create?: ActionConfig['permission']
  /** The row edit, the view dialog's Edit, the edit dialog and portal section saving */
  edit?: ActionConfig['permission']
  /** The row delete and the view dialog's Delete */
  delete?: ActionConfig['permission']
  /** The row view and the view dialog (row click included) */
  view?: ActionConfig['permission']
  /** The toolbar export menu (`list.enableExport` / `list.onExport`) */
  export?: ActionConfig['permission']
}

/**
 * Complete CRUD configuration
 *
 * This is the main interface that consolidates all CRUD-related configuration
 * into a single object. It replaces the need to pass multiple props to ListPage.
 *
 * Use `query` + `mutations` for all CRUD operations.
 *
 * @template T - The entity type (e.g., Parametro, Produto)
 * @template TFormData - The form data type (default: T)
 * @template TResult - The `data` create/update resolve (default: T); e.g. `{ id: string }`
 *
 * @example
 * React Query (required):
 * ```tsx
 * const config: CrudConfig<Fabricante, FabricanteFormData> = {
 *   query: {
 *     queryKey: ['fabricantes'],
 *     queryFn: fabricantesApi.list,
 *     staleTime: 5_000,
 *   },
 *   mutations: {
 *     create: {
 *       mutationFn: fabricantesApi.create,
 *       invalidates: ['fabricantes']
 *     },
 *     update: {
 *       mutationFn: fabricantesApi.update,
 *       invalidates: ['fabricantes', (id) => ['fabricantes', id]]
 *     },
 *     delete: {
 *       mutationFn: fabricantesApi.delete,
 *       invalidates: ['fabricantes']
 *     }
 *   }
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- public entrypoint generic default; consumers write `CrudConfig<User>` and may omit args. Changing the default to `unknown` is a public-API change (requires a breaking-change review).
export interface CrudConfig<T = any, TFormData = T, TResult = T> {
  /** Module metadata */
  module: ModuleMetadata

  /** List page configuration */
  list: ListConfig<T>

  /**
   * Form configuration (shared by create/edit/dialogs). Optional: a read-only
   * list omits it, and then no create or edit dialog is offered even when
   * `dialogs.create` / `dialogs.edit` are set (a create with `renderContent` is).
   */
  form?: FormConfig

  /**
   * React Query configuration for data fetching
   * REQUIRED - Replaces Server Actions pattern
   */
  query: QueryConfig<T>

  /**
   * React Query mutations configuration
   * REQUIRED - Replaces Server Actions pattern (a list that only reads: `ReadOnlyCrudConfig`)
   */
  mutations: MutationsConfig<T, TFormData, TResult>

  /** Actions column configuration (view/edit/delete buttons). Set to false to hide the column entirely. */
  actionsConfig?: DataTableActionsConfig<T> | false

  /** In-page dialogs configuration (optional) */
  dialogs?: DialogsConfig<T, TResult>

  /** Dedicated pages configuration (optional) */
  pages?: PagesConfig<T>

  /**
   * Who may create, edit, delete and view. Gates the "New" button, the row
   * actions, the view dialog footer, the create/edit dialogs and portal
   * section saving. Omit it and nothing changes.
   */
  permissions?: CrudPermissions
}

/**
 * The config of a list that only reads: no `form`, and `mutations` only to load the record of
 * `dialogs.view`. `ListPage` and `withScope` take it like a `CrudConfig`.
 *
 * @category CRUD
 */
export interface ReadOnlyCrudConfig<T> extends Omit<CrudConfig<T>, 'form' | 'mutations'> {
  form?: undefined
  mutations?: Pick<MutationsConfig<T>, 'getForView'>
}

/**
 * CrudConfig with the form-data and mutation-result sides erased (existential).
 *
 * `TFormData` appears in both covariant (`getForEdit` return) and
 * contravariant (`mutationFn` input) positions, and `TResult` in both the
 * `mutationFn` result and the `onSuccess` input, so no concrete type other
 * than `any` accepts every `CrudConfig<T, TFormData, TResult>`. This alias exists so
 * components that only consume the entity type (e.g. ListPage) can accept
 * any config without consumers having to thread the form-data generic
 * (`<ListPage<Entity> config={config} />` stays valid).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CrudConfigWithAnyForm<T> = CrudConfig<T, any, any>

/**
 * `ListConfig.reorder`.
 *
 * @category CRUD
 */
export interface ListReorderConfig<T> {
  /** Saves every listed row id in the new order; a rejection puts the order back. */
  onReorder: (ids: string[]) => Promise<unknown> | unknown
  /** The row's name in the handle's label and the announcements. Default: its id. */
  getLabel?: (row: T) => I18nText
  /**
   * The filter key of the group the order lives in (`pipelineId`): it may be
   * active, any other filter (toolbar or Filters panel) turns dragging off.
   * Whether it must be set is the caller's call, through `disabled`.
   */
  within?: string
  /** Who may reorder (checked as the row actions are); without it, everyone who sees the list. */
  permission?: string | string[]
  /** Turns dragging off; a text says why ("Filter by pipeline to reorder"). */
  disabled?: boolean | I18nText
  /**
   * `onReorder` takes the rows on screen only, and the server keeps the rows a
   * filter, a search or the page hides in their places (a generated
   * `PATCH /<name>/reorder` does). Then only a column sort turns dragging off.
   */
  partial?: boolean
}
