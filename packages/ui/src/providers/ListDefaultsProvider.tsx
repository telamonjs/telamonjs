'use client'

import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { CsvDelimiter } from '../data/exportUtils'
import type { ActionsDisplayConfig } from '../types/actions'
import type { ListStatusBarConfig, ToolbarConfig } from '../types/crud'

/** Only how the toolbar looks: `filters`, `helpTargets` and the like are about one list. */
type ToolbarDefaults = Pick<
  ToolbarConfig,
  | 'actionsMenu'
  | 'addPosition'
  | 'showCounter'
  | 'showRefresh'
  | 'showColumns'
  | 'collapse'
  | 'search'
  | 'filtersMenu'
  | 'filterSeparators'
  | 'filterIcon'
>

export interface ListDefaultsProviderProps {
  /**
   * How row actions show when a list's `actionsConfig.display` leaves it out,
   * field by field (a config's `display` wins). E.g. `{ mode: 'auto', maxInline: 1 }`:
   * one action inline, the rest in the "⋯" menu, everything in the menu on mobile.
   * Without it: every action inline.
   */
  actionsDisplay?: ActionsDisplayConfig
  /**
   * How a `ListPage` toolbar looks when the list's own `list.toolbar` leaves it out, field
   * by field (the list's value wins, `false` included; `search` by its own fields too). E.g. `{ actionsMenu: true, addPosition: 'end' }`.
   * The table's own toolbar (`infiniteScroll: false`, standalone) does not read it, as it does not read `list.toolbar`.
   */
  toolbar?: ToolbarDefaults
  /**
   * `false`: every `DataTable`, the paginated table of a `ListPage` included, without its border,
   * rounded corners and background, unless it sets its own `frame` (`list.frame`). Default: `true`.
   * A list with `reorder` only has the frame, and the look of that table, with an explicit `true`.
   */
  frame?: boolean
  /**
   * `false`: the column headers of an infinite list, and of one with `reorder`, as they are written. Default: `true`,
   * in uppercase. The headers of a `DataTable` are never changed.
   */
  uppercaseHeaders?: boolean
  /** `true`: "Actions" shows over the actions column of every list. Default: `false`, only screen readers get it. */
  actionsHeader?: boolean
  /**
   * What the status bar of an infinite list, and of one with `reorder`, shows when `list.statusBar`
   * leaves it out, field by field. E.g. `{ allLoaded: false, separator: true }`.
   */
  statusBar?: ListStatusBarConfig
  /** What separates the fields of the CSV every export menu writes, unless the list says it (`list.exportDelimiter`). Default: `','`. */
  exportDelimiter?: CsvDelimiter
  children: ReactNode
}

type ListDefaults = Omit<ListDefaultsProviderProps, 'children'>

const ListDefaultsContext = createContext<ListDefaults>({})

/**
 * App-wide defaults for the library lists (`ListPage`, `DataTable`,
 * `InfiniteList`). Without it nothing changes. Nest another one around a page
 * to change the default there: a prop it leaves out keeps the outer provider's.
 *
 * @example
 * ```tsx
 * 'use client'
 * <ListDefaultsProvider
 *   actionsDisplay={{ mode: 'auto', maxInline: 1 }}
 *   toolbar={{ actionsMenu: true, addPosition: 'end' }}
 * >
 *   <AdminShell menuConfig={menuConfig}>{children}</AdminShell>
 * </ListDefaultsProvider>
 * ```
 */
export function ListDefaultsProvider({
  actionsDisplay,
  toolbar,
  frame,
  uppercaseHeaders,
  actionsHeader,
  statusBar,
  exportDelimiter,
  children,
}: ListDefaultsProviderProps) {
  const outer = useContext(ListDefaultsContext)
  const value = useMemo(
    () => underDefaults<ListDefaults>(outer, { actionsDisplay, toolbar, frame, uppercaseHeaders, actionsHeader, statusBar, exportDelimiter }),
    [actionsDisplay, toolbar, frame, uppercaseHeaders, actionsHeader, statusBar, exportDelimiter, outer]
  )
  return <ListDefaultsContext.Provider value={value}>{children}</ListDefaultsContext.Provider>
}

/**
 * The row actions display: the provider default under the config's own `display`.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- provider + its reader hook, tied together on purpose (same as DialogDefaultsProvider)
export function useActionsDisplay(own: ActionsDisplayConfig | undefined): ActionsDisplayConfig | undefined {
  const { actionsDisplay: fallback } = useContext(ListDefaultsContext)
  return fallback ? underDefaults(fallback, own) : own
}

/**
 * The status bar of a list: the provider default under the list's own `statusBar`.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useActionsDisplay
export function useStatusBar(own: ListStatusBarConfig | undefined): ListStatusBarConfig {
  const { statusBar: fallback } = useContext(ListDefaultsContext)
  return underDefaults(fallback ?? {}, own)
}

/**
 * `defaults` with what `own` sets on top, field by field; an `undefined` field sets nothing.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useActionsDisplay
export const underDefaults = <T extends object>(defaults: T, own: T | undefined): T => ({
  ...defaults,
  ...Object.fromEntries(Object.entries(own ?? {}).filter(([, value]) => value !== undefined)),
})

/**
 * The app's defaults, for a list to put under its own config.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useActionsDisplay
export const useListDefaults = (): ListDefaults => useContext(ListDefaultsContext)
