/**
 * Dialog Header Configuration Types
 *
 * Provides a declarative way to configure rich dialog headers with icons,
 * badges, gradients, and stats cards. This eliminates ~100 lines of
 * repetitive JSX per CRUD dialog.
 *
 * @example
 * ```typescript
 * const headerConfig: DialogHeaderConfig<Parametro> = {
 *   icon: 'Settings',
 *   iconColor: 'purple',
 *   title: (p) => p.nome,
 *   subtitle: (p) => p.codigo,
 *   gradient: 'from-purple-50 to-indigo-50',
 *   badge: {
 *     field: 'api',
 *     variants: { true: 'default', false: 'secondary' },
 *     labels: { true: 'API', false: 'System' }
 *   },
 *   stats: {
 *     columns: 4,
 *     items: [
 *       { label: 'Type', value: (p) => getTipo(p.valor), icon: 'FileType', color: 'blue' },
 *       { label: 'Editable', value: (p) => !p.api ? 'Yes' : 'No', icon: 'Edit', color: 'green' }
 *     ]
 *   }
 * }
 * ```
 */

import type { ReactNode } from 'react'
import type { BadgeVariant } from './actions'
import type { I18nText } from '../i18n/msg'

/**
 * Available color presets for icons and stats
 */
export type ColorPreset =
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'violet'
  | 'green'
  | 'emerald'
  | 'teal'
  | 'cyan'
  | 'orange'
  | 'amber'
  | 'red'
  | 'rose'
  | 'pink'
  | 'gray'
  | 'slate'

/**
 * Tone of a status value: the color of its `StatusBadge` (`tone`), of the
 * header badge (`HeaderBadgeConfig.tones`) and of its filter button's dot
 * (`STATUS_TONE_DOT`). `purple` says nothing by itself: a state beside the others, such as
 * "in review", when `info` is taken.
 */
export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'purple'

/**
 * Configuration for a single stat item in the header
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- public generic default; consumers write `StatItem`/`DialogHeaderConfig` without type args and expect free item-field access (mirrors CrudConfig's documented default, see types/crud.ts)
export interface StatItem<T = any> {
  /**
   * What the value is, shown before it: above it in the dialog cards, "Label: value" in the
   * `DetailHeader` badges. A literal or `msg()` (I18nText); `''` shows the value alone.
   */
  label: I18nText
  /**
   * Value to display: literal, number, `msg()` or a function of the item that returns any of them
   * (MessageRef accepted — e.g. `(v) => msg('produtos.count', { count: v.total })`).
   */
  value: I18nText | number | ((item: T) => I18nText | number | null | undefined)
  /** Lucide icon name (e.g., 'FileType', 'Edit', 'Clock') */
  icon: string
  /** Color preset for the icon background */
  color: ColorPreset
  /** Optional: hide this stat based on condition */
  hidden?: boolean | ((item: T) => boolean)
  /**
   * Optional: turns the stat into a link (e.g. the list filtered by this record).
   * A function returning null/undefined keeps that item's stat a plain card..
   */
  href?: string | ((item: T) => string | null | undefined)
}

/**
 * Badge configuration for header
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- public generic default, see StatItem above
export interface HeaderBadgeConfig<T = any> {
  /** Field path to get badge value (e.g., 'api', 'status') */
  field: string
  /** Map field values to badge variants (a value without one: `'secondary'`). Ignored when `tones` or `getTone` is set. */
  variants?: Record<string, BadgeVariant>
  /**
   * Map field values to status tones: the badge renders as a `StatusBadge` of
   * that tone, the color of the same value in a list's `StatusBadge` column and
   * status button dots. A value without a tone is `'neutral'`.
   */
  tones?: Record<string, StatusTone>
  /** Optional: Custom function to determine the tone (wins over `tones`) */
  getTone?: (item: T) => StatusTone
  /** Optional: Map field values to display labels */
  labels?: Record<string, I18nText>
  /** Optional: Custom function to determine badge variant */
  getVariant?: (item: T) => BadgeVariant
  /** Optional: Custom function to determine badge label (a `msg()` is resolved) */
  getLabel?: (item: T) => I18nText
  /** Extra classes of this badge */
  className?: string
}

/**
 * Stats grid configuration
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- public generic default, see StatItem above
export interface HeaderStatsConfig<T = any> {
  /** Stat items to display */
  items: StatItem<T>[]
  /** Columns of the stats below the title (2, 3 or 4) - defaults to items.length. Only `'below'` reads it. */
  columns?: 2 | 3 | 4
  /**
   * `'beside'` the title, going to a line below only when they do not fit, or always `'below'`, in
   * equal columns. On a phone both are a strip below. `'chips'`: small badges ("Orders: 3") under the
   * subtitle, going to another line when they do not fit, on a phone too; a `DetailHeader` always shows
   * them so. Default: the app's (`DialogDefaultsProvider`), else `'beside'`.
   */
  position?: 'beside' | 'below' | 'chips'
}

/**
 * Main dialog header configuration
 *
 * This is the primary interface for configuring rich dialog headers.
 * It supports icons, titles, subtitles, badges, gradients, and stats.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- public generic default, see StatItem above
export interface DialogHeaderConfig<T = any> {
  /** Lucide icon name (e.g., 'Settings', 'User', 'Building') */
  icon: string
  /**
   * Color preset for the icon background, or a function of the item (e.g. by
   * status). Without an item (create dialog) the function form falls back to `'gray'`.
   */
  iconColor: ColorPreset | ((item: T) => ColorPreset)
  /** `'plain'`: the icon alone, in its color, without the filled circle. Default: the app's (`DialogDefaultsProvider`), else `'circle'` */
  iconStyle?: 'circle' | 'plain'
  /**
   * Title (I18nText or function that receives item; the function may return a MessageRef).
   * Without an item (create dialog) the function form gives way to the title of the dialog.
   */
  title: I18nText | ((item: T) => I18nText)
  /**
   * Subtitle: I18nText, any ReactNode (rendered as is), or a function
   * that receives the item and returns either (the function may return a MessageRef).
   */
  subtitle?:
    | I18nText
    | ReactNode
    | ((item: T) => I18nText | ReactNode | null | undefined)
  /**
   * Tailwind gradient classes (e.g., 'from-purple-50 to-indigo-50'), or a
   * function of the item. Empty, or no item for the function form: the default gradient.
   */
  gradient?: string | ((item: T) => string | null | undefined)
  /** Badge configuration */
  badge?: HeaderBadgeConfig<T>
  /**
   * Up to three more badges, in a line of their own under the subtitle (after `badge` in a
   * `DetailHeader`). One without a value or a label for the record is left out.
   */
  badges?: HeaderBadgeConfig<T>[]
  /** Stats grid configuration */
  stats?: HeaderStatsConfig<T>
  /**
   * Extra controls at the right of the header (e.g. a help button), in the view,
   * edit and create dialogs. The function form receives the item, `null` in a
   * create dialog. Replaces the `DialogDefaultsProvider` default (or goes before it,
   * under its `headerActionsMode='append'`); `null` hides it.
   */
  actions?: ReactNode | ((item: T | null) => ReactNode)
  /**
   * App-defined id of the help topic for this dialog, handed to the
   * `DialogDefaultsProvider` `headerActions` as `ctx.helpKey`. A dialog's own
   * `helpKey` prop wins over it.
   */
  helpKey?: string
  /** Optional: Additional CSS class for the header container */
  className?: string
}

/**
 * Props for the DialogHeader component
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- public generic default, see StatItem above
export interface DialogHeaderProps<T = any> {
  /** The data item (null for create dialogs) */
  item: T | null
  /** Header configuration */
  config: DialogHeaderConfig<T>
  /** Mode: 'view', 'edit', or 'create' */
  mode: 'view' | 'edit' | 'create'
  /**
   * On a phone, the actions go on a line of their own (a view dialog with `navigation`)
   * @internal
   */
  actionsBelow?: boolean
}

/**
 * Props for the StatsGrid component
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- public generic default, see StatItem above
export interface StatsGridProps<T = any> {
  /** The data item */
  item: T
  /** Stats configuration */
  stats: HeaderStatsConfig<T>
}
