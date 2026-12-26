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
  /** The active item's href, when the URL alone does not say it (e.g. a page with no `?tab` yet); also picks its area */
  activeHref?: string
  /** The app's own search: the top bar's search button and Cmd/Ctrl+K run it instead of opening the command palette */
  onSearch?: () => void
  /**
   * Desktop (`lg` and up) arrangement. `'bar'` (default): the top bar runs the
   * full width and the collapsed panel opens as an overlay. `'columns'`: the
   * rail runs from the top of the screen, the logo sits above the panel, and the
   * collapsed panel stays as a 64px column of item icons. Below `lg` both are the same.
   */
  layout?: 'bar' | 'columns'
  /** Makes the logo a link (the app's start page) in the top bar; the mobile drawer then shows it too. Without it the logo is only an image. */
  logoHref?: string
  /** Accessible name of the logo link. Default: `systemName` and the localized "Home" */
  logoLabel?: I18nText
  /**
   * The name of the system written beside the logo, whose image is then decorative. A long one ends in
   * "…"; it goes away while the panel is collapsed and, in the top bar, below `sm`.
   */
  logoText?: I18nText
  /**
   * The panel collapsed or not, decided by the app: a toggle then only calls `onCollapsedChange`, and
   * nothing is saved. `undefined` (default): the person's own choice, saved in the browser.
   */
  collapsed?: boolean
  /** Every toggle of the panel by the person (its buttons, Ctrl/Cmd+B) */
  onCollapsedChange?: (collapsed: boolean) => void
  /** Rendered at the top of the area panel, above the items (pinned items, a filter); hidden in the compact column */
  panelTop?: ReactNode
  /**
   * The menu below `lg`. `'areas'` (default): the areas on top and the menu of the selected one under
   * them. `'list'`: one list, each area a heading that opens in place (the one of the page open) with
   * its `items` and then its `configItems`.
   */
  drawer?: 'areas' | 'list'
  /** Rendered at the bottom of that drawer, always in sight (the user and their menu). A link in it closes the drawer. */
  drawerFooter?: ReactNode
  /**
   * Footer, left block as wide as the rail and panel (the only footer content on
   * mobile). A function gets the panel state on desktop (`collapsed: false` below `lg`).
   */
  footerStart?: ReactNode | ((state: { collapsed: boolean }) => ReactNode)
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

/**
 * The href of the current page: the longest path the pathname is at or under
 * (ModernSidebar's active-item rule). An href with a query (`/hub?tab=a`)
 * also needs those params in `search`, and beats the same path without them.
 * When only hrefs whose query differs match the path (`/hub` with no `?tab`),
 * the first of them in menu order wins: usually the hub's default tab.
 */
export function bestMatchHref(hrefs: string[], pathname: string, search = ''): string | undefined {
  const current = new URLSearchParams(search)
  let best: { href: string; path: number; query: number } | undefined
  let fallback: { href: string; path: number } | undefined
  for (const href of hrefs) {
    const [path = '', query = ''] = href.split('?')
    if (pathname !== path && !pathname.startsWith(path + '/')) continue
    const wanted = [...new URLSearchParams(query)]
    if (wanted.every(([k, v]) => current.get(k) === v)) {
      if (!best || path.length > best.path || (path.length === best.path && wanted.length > best.query))
        best = { href, path: path.length, query: wanted.length }
    } else if (!fallback || path.length > fallback.path) {
      fallback = { href, path: path.length }
    }
  }
  return best?.href ?? fallback?.href
}

export const areaHrefs = (area: NavigationArea): string[] =>
  menuHrefs([...area.items, ...(area.configItems ?? [])])

/** localStorage key of the rail panel's collapsed state (`'collapsed'` | `'expanded'`). */
export const RAIL_PANEL_STORAGE_KEY = 'telamonjs-rail-panel'
