'use client'

import { createContext, useContext } from 'react'

/** The rail layout's active area and item. */
export interface ActiveNavigation {
  /** The active area's id: `navigation.activeAreaId`, or the area holding the active href. */
  areaId?: string
  /** The active item's href: `navigation.activeHref`, or the longest menu href matching the route. */
  href?: string
}

const NONE: ActiveNavigation = {}

/** @internal Provided by the rail layout (RailShell). */
export const ActiveNavigationContext = createContext<ActiveNavigation>(NONE)

/**
 * The active area and item of `AdminShell`'s rail layout (`navigation={{ mode: 'rail' }}`), by the
 * same rule the rail highlights them. Outside the rail layout (the default sidebar, or outside
 * `AdminShell`) it returns `{}`.
 */
export function useActiveNavigation(): ActiveNavigation {
  return useContext(ActiveNavigationContext)
}
