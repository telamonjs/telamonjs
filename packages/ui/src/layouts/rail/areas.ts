import type { ReactNode } from 'react'
import type { I18nText } from '../../i18n/msg'
import type { IconComponent, MenuItem } from '../../types/menu'
import { actionGranted } from '../../components/data/action-access'
import { filterMenuByPermission } from '../../utils/menu-helpers'

/** One icon of the rail: a navigation area with its own menu, shown in the area panel. */
export interface NavigationArea {
  id: string
  title: I18nText
  /** Icon as a Lucide/SVG component, or as a string key resolved via `getIcon()` */
  icon: string | IconComponent
  /** Permission(s) needed to see the area (any of them grants), checked by `can` */
  permission?: string | readonly string[]
  /** Count on the icon corner and in its tooltip */
  badge?: { count: number; tone: 'warning' | 'info' }
  /** Display text of the area's shortcut in its tooltip, shown as written (e.g. `'Alt+1'`) */
  shortcut?: string
  /** The area's menu: separators with a `title` head a group, groups stay open */
  items: MenuItem[]
  /** A second menu shown by the panel's "Configure" switch (the switch only appears with it) */
  configItems?: MenuItem[]
}

/**
 * Opt-in navigation layout of `AdminShell`. `'rail'`: a narrow icon rail of
 * areas, a panel with the selected area's menu, a top bar with the logo, search
 * and `headerActions`, and an optional footer.
 */
export interface AdminNavigation {
  mode: 'rail'
  areas: NavigationArea[]
  /** The highlighted area; without it, the area holding the longest href that matches the route */
  activeAreaId?: string
  /** Rendered at the top of the area panel, above the items (pinned items, a filter) */
  panelTop?: ReactNode
  /** Footer, left block as wide as the rail and panel (the only footer content on mobile) */
  footerStart?: ReactNode
  /** Footer, the rest of the width */
  footer?: ReactNode
  /** Footer height in px on desktop. Default: 56 */
  footerHeight?: 40 | 56
}

/**
 * The areas a user may see: the area's own `permission` and its items filtered
 * by `can` (same rule as `filterMenuByPermission`); an area left without items
 * goes. Without `can`, every area shows.
 */
export function visibleAreas(
  areas: NavigationArea[],
  can: ((permission: string) => boolean) | undefined
): NavigationArea[] {
  if (!can) return areas
  return areas.flatMap(area => {
    if (!actionGranted(area.permission, undefined, can)) return []
    const items = filterMenuByPermission(area.items, can)
    const configItems = area.configItems && filterMenuByPermission(area.configItems, can)
    if (items.length === 0 && !configItems?.length) return []
    return [{ ...area, items, configItems }]
  })
}

/** Every href of a menu (singles, groups with their own href, group children). */
export function menuHrefs(items: MenuItem[]): string[] {
  return items.flatMap(item => {
    if (item.type === 'single') return [item.href]
    if (item.type === 'group') return [...(item.href ? [item.href] : []), ...item.children.map(c => c.href)]
    return []
  })
}

/** The longest href the pathname is at or under (ModernSidebar's active-item rule). */
export function bestMatchHref(hrefs: string[], pathname: string): string | undefined {
  let best: string | undefined
  for (const href of hrefs) {
    const matches = pathname === href || pathname.startsWith(href + '/')
    if (matches && (!best || href.length > best.length)) best = href
  }
  return best
}

export const areaHrefs = (area: NavigationArea): string[] =>
  menuHrefs([...area.items, ...(area.configItems ?? [])])

/** localStorage key of the rail panel's collapsed state (`'collapsed'` | `'expanded'`). */
export const RAIL_PANEL_STORAGE_KEY = 'telamonjs-rail-panel'
