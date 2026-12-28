'use client'

import * as React from 'react'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { cn } from '../../utils'
import { observeFit } from '../../utils/observe-fit'
import { renderIcon } from '../../utils/icon'
import {
  getColorClasses,
  DEFAULT_HEADER_GRADIENT,
} from '../../utils/color-presets'
import { StatBadges, StatsGrid, StatsRow, StatsStrip } from './StatsGrid'
import { MOBILE_DIALOG_TITLE, useMobileLayout } from './mobile-fullscreen'
import { HEADER_ACTIONS, HEADER_ACTIONS_BELOW, HeaderBadge, headerBadges, resolveString, resolveSubtitle } from './header-parts'
import { useHeaderActionsResolver, useHeaderLook } from '../../providers/DialogDefaultsProvider'
import type { DialogHeaderProps, DialogHeaderConfig } from '../../types/dialog-header'

/**
 * DialogHeaderContent Component
 *
 * Renders a rich dialog header with icon, title, subtitle, badge, and stats.
 * Stats are displayed inline on the right side with decorative backgrounds.
 *
 * @example
 * ```tsx
 * <DialogHeaderContent
 *   item={parametro}
 *   config={{
 *     icon: 'Settings',
 *     iconColor: 'purple',
 *     title: (p) => p.nome,
 *     subtitle: (p) => p.codigo,
 *     gradient: 'from-purple-50 to-indigo-50',
 *     badge: {
 *       field: 'api',
 *       variants: { true: 'default', false: 'secondary' },
 *       labels: { true: 'API', false: 'Sistema' }
 *     },
 *     stats: {
 *       columns: 4,
 *       items: [
 *         { label: 'Tipo', value: (p) => getTipo(p.valor), icon: 'FileType', color: 'blue' }
 *       ]
 *     }
 *   }}
 *   mode="view"
 * />
 * ```
 */
// No Record constraint: an app's entity interface (no index signature) types it
// directly, e.g. a detail page rendering its record with the dialogs' header.
export function DialogHeaderContent<T>({
  item,
  config,
  mode,
  actionsBelow = false,
}: DialogHeaderProps<T>) {
  const t = useTelamonjsT()
  const text = useText()
  const resolveActions = useHeaderActionsResolver()
  // iconColor/gradient may be functions of the item; without one (create) they fall back
  const { iconColor, gradient: gradientConfig } = config
  const iconColors = getColorClasses(
    typeof iconColor === 'function' ? (item ? iconColor(item) : 'gray') : iconColor
  )
  const gradient =
    (typeof gradientConfig === 'function'
      ? item && gradientConfig(item)
      : gradientConfig) || DEFAULT_HEADER_GRADIENT

  // Resolve title and subtitle
  const title = resolveString(item, config.title, text)
  const subtitle = resolveSubtitle(item, config.subtitle, text)
  // config.actions, else the DialogDefaultsProvider default
  const actions = resolveActions(config.actions, { mode, title, item, helpKey: config.helpKey })
  const look = useHeaderLook()
  const circle = (config.iconStyle ?? look.iconStyle) === 'circle'
  // `icon` is the color over the filled circle (white); alone, it is the preset's own color
  const iconClass = cn('h-5 w-5', circle ? iconColors.icon : [iconColors.text, 'dark:brightness-150'])
  const position = config.stats?.position ?? look.statsPosition
  const statsBeside = Boolean(config.stats && item && position === 'beside')
  const isMobile = useMobileLayout()
  const rowRef = React.useRef<HTMLDivElement>(null)
  const [statsBelow, setStatsBelow] = React.useState(false)
  React.useLayoutEffect(() => {
    const row = rowRef.current
    if (!row || !statsBeside) return
    const measure = () => {
      const [first, stats] = row.children as unknown as HTMLElement[]
      setStatsBelow(Boolean(first && stats && stats.offsetTop > first.offsetTop))
    }
    measure()
    return observeFit(row, measure)
  }, [statsBeside, isMobile])
  const badges = headerBadges(item, config.badges, text)
  const badgesLine = badges.length > 0 && (
    <div data-slot='dialog-header-badges' className='mt-1 flex flex-wrap items-center gap-1.5'>
      {badges}
    </div>
  )
  const chips = config.stats && item && position === 'chips' && (
    <div data-slot='dialog-header-chips' className='mt-1.5 flex flex-wrap items-center gap-1.5 empty:hidden'>
      <StatBadges item={item} stats={config.stats} />
    </div>
  )
  const heading =
    title || (mode === 'create' ? t('common.create') : t('common.loading'))

  const hasActions = actions != null && actions !== false

  // Phone: identity first (never pushed out by the stats), then a compact strip
  if (isMobile) {
    return (
      <div
        className={cn(
          'border-b bg-gradient-to-r px-4 py-3',
          'dark:bg-none dark:bg-card',
          gradient,
          config.className
        )}
      >
        {/* clears the dialog's close button and, with `navigation`, the two beside it */}
        <div className='flex items-center gap-3 pr-[calc(2.5rem+var(--dialog-nav,0px))]'>
          <div
            className={cn(
              'flex-shrink-0',
              // beside several lines, on the title's
              (badgesLine || chips) && 'self-start',
              circle && ['rounded-full p-2', iconColors.bg]
            )}
          >
            {renderIcon(config.icon, iconClass)}
          </div>
          <div className='min-w-0 flex-1'>
            <div className='flex min-w-0 items-center gap-2'>
              <h2 className={cn('min-w-0 text-base font-semibold text-foreground', MOBILE_DIALOG_TITLE)}>
                {heading}
              </h2>
              {config.badge && item && (
                <HeaderBadge item={item} badge={config.badge} text={text} className='shrink-0' />
              )}
            </div>
            {subtitle && (
              <div className='truncate text-xs text-muted-foreground'>{subtitle}</div>
            )}
            {badgesLine}
            {chips}
          </div>
          {hasActions && !actionsBelow && (
            // on the close button's line, not centered on a two-line subtitle
            <div data-slot='dialog-header-actions' className={cn(HEADER_ACTIONS, 'mt-2')}>
              {actions}
            </div>
          )}
        </div>
        {hasActions && actionsBelow && (
          <div data-slot='dialog-header-actions' className={HEADER_ACTIONS_BELOW}>
            {actions}
          </div>
        )}
        {config.stats && item && !chips && <StatsStrip item={item} stats={config.stats} />}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'border-b bg-gradient-to-r px-6 py-4',
        // In dark mode, the consumer's light gradient is neutralized to the theme surface.
        'dark:bg-none dark:bg-card',
        gradient,
        config.className
      )}
    >
      {/* One row while everything fits; else the stats go to a line of their own, and the
          title, the badge and the subtitle keep the first. */}
      <div ref={rowRef} className='flex flex-wrap items-start justify-between gap-x-4 gap-y-3'>
        {/* flex-auto: as wide as its content wants, so it is the stats that leave the row.
            The right padding clears the dialog's close button and, with `navigation`, the two
            beside it: only on this line. */}
        <div
          className={cn(
            'flex min-w-0 flex-auto items-start justify-between gap-4',
            statsBeside ? 'pr-[calc(1.5rem+var(--dialog-nav,0px))]' : 'pr-[calc(1rem+var(--dialog-nav,0px))]'
          )}
        >
          {/* Left: Icon + Title + Subtitle + Badge */}
          <div className='flex min-w-0 flex-auto items-start gap-3'>
            {/* plain: on the title's line, 28 px high */}
            <div className={cn('flex-shrink-0', circle ? ['rounded-full p-2.5', iconColors.bg] : 'pt-1')}>
              {renderIcon(config.icon, iconClass)}
            </div>
            <div className='min-w-0'>
              <div className='flex items-center gap-1'>
                <h2 className='text-lg font-semibold text-foreground truncate'>{heading}</h2>
                {config.badge && item && (
                  <HeaderBadge item={item} badge={config.badge} text={text} className='ml-2 shrink-0' />
                )}
              </div>
              {subtitle && (
                // div, not p: a ReactNode subtitle may hold block elements
                <div className='text-sm text-muted-foreground truncate mt-0.5'>{subtitle}</div>
              )}
              {badgesLine}
              {chips}
            </div>
          </div>

          {hasActions && (
            <div data-slot='dialog-header-actions' className={HEADER_ACTIONS}>
              {actions}
            </div>
          )}
        </div>

        {config.stats && item && statsBeside && (
          <StatsRow
            item={item}
            stats={config.stats}
            // beside the title they go over its padding: a shift changes no size, so it never
            // changes which line they are on
            className={statsBelow ? undefined : 'relative right-[calc(1.5rem+var(--dialog-nav,0px))]'}
          />
        )}
      </div>
      {config.stats && item && position === 'below' && <StatsGrid item={item} stats={config.stats} />}
    </div>
  )
}

/**
 * Helper to create a header renderer function from config
 * This is used to bridge headerConfig to the existing renderHeader pattern
 */
// eslint-disable-next-line react-refresh/only-export-components -- factory helper tied to DialogHeaderContent, colocated by design
export function createHeaderRenderer<T extends Record<string, unknown>>(
  config: DialogHeaderConfig<T>,
  mode: 'view' | 'edit' | 'create',
  actionsBelow?: boolean
): (item: T) => React.ReactNode {
  return (item: T) => (
    <DialogHeaderContent item={item} config={config} mode={mode} actionsBelow={actionsBelow} />
  )
}

/**
 * Helper to create a header renderer for create dialogs (no item)
 */
// eslint-disable-next-line react-refresh/only-export-components -- factory helper tied to DialogHeaderContent, colocated by design
export function createCreateHeaderRenderer<T extends Record<string, unknown>>(
  config: DialogHeaderConfig<T>
): () => React.ReactNode {
  return () => <DialogHeaderContent item={null} config={config} mode='create' />
}

export default DialogHeaderContent
