import { LucideIcon } from 'lucide-react'
import { ComponentType, SVGProps } from 'react'
import type { I18nText } from '../i18n/msg'

export type MenuItemType = 'single' | 'group' | 'separator'
export type MenuVariant = 'primary' | 'secondary' | 'accent' | 'neutral'

// Icon can be either a Lucide icon or any custom SVG component
export type IconComponent = LucideIcon | ComponentType<SVGProps<SVGSVGElement>>

export interface BaseMenuItem {
  id: string
  type: MenuItemType
  title?: I18nText
  description?: I18nText
  /** Icon as a Lucide/SVG component, or as a string key resolved via `getIcon()` */
  icon?: string | IconComponent
  variant?: MenuVariant
  priority?: number
  isDisabled?: boolean
  isNew?: boolean
  isBeta?: boolean
  isFavorite?: boolean
  badge?: string
  /** Color of `badge` in the `AdminShell` rail layout's panel and in the command palette; the default sidebar ignores it */
  badgeTone?: 'warning' | 'info'
  /**
   * Makes `badge` its own link beside the item's (e.g. the list already filtered), in the
   * `AdminShell` rail layout's panel. The default sidebar and the rail's collapsed column
   * show the badge without the link.
   */
  badgeHref?: string
  /** Accessible name of the `badgeHref` link, e.g. "3 overdue orders". Default: the item's title and the badge */
  badgeLabel?: I18nText
  shortcut?: string
  /**
   * Permission(s) needed to see this item (any of them grants, like an action's
   * `permission`); without one the item is always visible. Applied by
   * `AdminShell`'s `can` prop or `filterMenuByPermission`. Hiding a menu entry
   * is not access control: the route itself must still check. Readonly so an
   * app can narrow it to its own permission union, `as const` arrays included.
   */
  permission?: string | readonly string[]
}

export interface SingleMenuItem extends BaseMenuItem {
  type: 'single'
  href: string
  title: I18nText
}

export interface GroupMenuItem extends BaseMenuItem {
  type: 'group'
  title: I18nText
  children: SingleMenuItem[]
  href?: string
  defaultExpanded?: boolean
}

export interface SeparatorMenuItem extends BaseMenuItem {
  type: 'separator'
}

export type MenuItem = SingleMenuItem | GroupMenuItem | SeparatorMenuItem

export interface BreadcrumbData {
  label: I18nText
  href: string
  icon?: IconComponent
}

export interface MenuConfig {
  items: MenuItem[]
  settings?: {
    expandedByDefault?: boolean
    showIcons?: boolean
    showBadges?: boolean
  }
}

export interface SystemMenu {
  config: MenuConfig
  activeItem?: string
  activeSection?: string
}
