'use client'

import type { ReactNode } from 'react'
import { AdminHeader, type AdminHeaderProps } from '../../layouts/shell/AdminHeader'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { HeaderBadge, headerBadges, resolveString, resolveSubtitle } from './header-parts'
import { StatBadges } from './StatsGrid'
import type { DialogHeaderConfig } from '../../types/dialog-header'

export interface DetailHeaderProps<T> {
  /**
   * A dialog header config, usually the view dialog's `headerConfig`: `icon`,
   * `title`, `subtitle`, `badge` (the status, in its tone), `badges`, `stats` (inline
   * badges) and `actions`. `iconColor`, `iconStyle`, `gradient` and the layout of `stats` belong
   * to the dialog and are not used here.
   */
  config: DialogHeaderConfig<T>
  /** The record; `null` while it loads (the title reads "Loading", no badges). */
  item: T | null
  /** The `error` of the query. Without an `item`, the title says the record failed to load, not "Loading". */
  error?: unknown
  /**
   * Controls after `config.actions` and before the maximize button, e.g. Edit. Wrap the
   * secondary ones (here or in `config.actions`) in `HeaderAction priority='low'`: they move
   * into a "⋯" menu when the row would squeeze the title or wrap the badges. Other nodes stay, wrapping if needed.
   */
  actions?: ReactNode
  /** Passed to `AdminHeader`: `'compact'` is one slim row, with the subtitle on the title's line. */
  density?: AdminHeaderProps['density']
  /** Passed to `AdminHeader`: a short line above the title. Replaces the `AdminHeaderDefaultsProvider` default; `null` hides it. */
  eyebrow?: AdminHeaderProps['eyebrow']
  /** The maximize button, which toggles the `ShellPage` fullscreen (default `true`). */
  maximizable?: boolean
  /** Passed to `AdminHeader`: replaces the `AdminHeaderDefaultsProvider` title addon; `null` hides it. */
  titleAddon?: ReactNode
  className?: string
}

/**
 * DetailHeader — the one-line header of a record's page: `AdminHeader` fed
 * from a `DialogHeaderConfig`. Icon, title and the subtitle under it; the
 * status and the stats as badges after the title; at the right, always in this
 * order, `config.actions`, `actions` and the maximize button.
 *
 * @example
 * ```tsx
 * <ShellPage>
 *   <DetailHeader config={ordersConfig.dialogs?.view?.headerConfig ?? header} item={data ?? null} actions={editButton} />
 *   <AdminTabs tabs={tabs} value={tab} onValueChange={setTab} />
 * </ShellPage>
 * ```
 */
export function DetailHeader<T>({ config, item, error, actions, density, eyebrow, maximizable = true, titleAddon, className }: DetailHeaderProps<T>) {
  const t = useTelamonjsT()
  const text = useText()
  // ponytail: no DialogDefaultsProvider fallback here: its default is a dialog's (e.g. a link to this very page)
  const extra = typeof config.actions === 'function' ? config.actions(item) : config.actions
  const hasActions = (extra != null && extra !== false) || actions != null
  return (
    <AdminHeader
      title={resolveString(item, config.title, text) || t(!item && error ? 'dialog.loadDataError' : 'common.loading')}
      description={resolveSubtitle(item, config.subtitle, text)}
      icon={config.icon}
      badges={
        item && (config.badge || config.badges || config.stats) ? (
          <>
            {config.badge && <HeaderBadge item={item} badge={config.badge} text={text} />}
            {headerBadges(item, config.badges, text)}
            {config.stats && <StatBadges item={item} stats={config.stats} />}
          </>
        ) : null
      }
      actions={
        hasActions ? (
          <>
            {extra}
            {actions}
          </>
        ) : undefined
      }
      allowFullscreen={maximizable}
      density={density}
      eyebrow={eyebrow}
      titleAddon={titleAddon}
      // the record's name is not in any tab label: keep it inside a section too
      inSection='full'
      className={className}
    />
  )
}
