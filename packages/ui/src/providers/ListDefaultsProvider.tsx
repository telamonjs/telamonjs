'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { ActionsDisplayConfig } from '../types/actions'

export interface ListDefaultsProviderProps {
  /**
   * How row actions show when a list's `actionsConfig.display` leaves it out,
   * field by field (a config's `display` wins). E.g. `{ mode: 'auto', maxInline: 1 }`:
   * one action inline, the rest in the "⋯" menu, everything in the menu on mobile.
   * Without it: every action inline.
   */
  actionsDisplay?: ActionsDisplayConfig
  children: ReactNode
}

const ListDefaultsContext = createContext<ActionsDisplayConfig | undefined>(undefined)

/**
 * App-wide defaults for the library lists (`ListPage`, `DataTable`,
 * `InfiniteList`). Without it nothing changes. Nest another one around a page
 * to change the default there.
 *
 * @example
 * ```tsx
 * 'use client'
 * <ListDefaultsProvider actionsDisplay={{ mode: 'auto', maxInline: 1 }}>
 *   <AdminShell menuConfig={menuConfig}>{children}</AdminShell>
 * </ListDefaultsProvider>
 * ```
 */
export function ListDefaultsProvider({ actionsDisplay, children }: ListDefaultsProviderProps) {
  return <ListDefaultsContext.Provider value={actionsDisplay}>{children}</ListDefaultsContext.Provider>
}

/**
 * The row actions display: the provider default under the config's own `display`.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- provider + its reader hook, tied together on purpose (same as DialogDefaultsProvider)
export function useActionsDisplay(own: ActionsDisplayConfig | undefined): ActionsDisplayConfig | undefined {
  const fallback = useContext(ListDefaultsContext)
  return fallback ? { ...fallback, ...own } : own
}
