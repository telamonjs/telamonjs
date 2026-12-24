'use client'

import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Maximize2, Minimize2 } from 'lucide-react'
import { cn } from '../../utils'
import { Button } from '../../ui/button'
import { StatusIndicator } from '../../dashboard/StatusIndicator'
import { type DashboardStatus } from '../../types/dashboard'
import { useShellPage } from './ShellPageContext'
import { useIsMobile } from '../../hooks/use-mobile'
import { useInSection, useListToolbarSlot, useNestedHeader } from './SectionContext'
import type { IconComponent } from '../../types/menu'
import { getIcon } from '../../utils/icon'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { isMessageRef, type I18nText } from '../../i18n/msg'
import { PAGE_CHROME } from './page-chrome'
import { HeaderActionsBar } from '../header-actions'
import { useEyebrow, useTitleAddon } from '../../providers/AdminHeaderDefaultsProvider'

export interface AdminHeaderProps {
  /** Literal or `msg()` (I18nText) */
  title: I18nText
  /** Second line, small: a literal, a `msg()` or any ReactNode (rendered as is) */
  description?: I18nText | ReactNode
  /**
   * A short line above the title, naming where the page sits (`'Sales · Setup'`):
   * a literal or `msg()`. Replaces the `AdminHeaderDefaultsProvider` default; `null`
   * hides it on this header.
   */
  eyebrow?: I18nText | null
  /**
   * `'compact'`: one slim row (about 48 px; 56 with an `eyebrow`) for a section
   * header above a toolbar: smaller icon and title, the description on the title's
   * line. Default `'default'`. Both keep the 1px bottom border that separates
   * the header from a toolbar under it.
   */
  density?: 'default' | 'compact'
  /**
   * Badges right after the title (e.g. a `StatusBadge` and stat badges). They
   * wrap under the title on narrow screens, once the low-priority actions left for the
   * "⋯" menu; the actions stay at the right.
   */
  badges?: ReactNode
  /**
   * Right after the title, before `badges`, kept on the title's line (e.g. a
   * "pin this page" control). Replaces the `AdminHeaderDefaultsProvider`
   * default; `null` hides it on this header.
   */
  titleAddon?: ReactNode
  /**
   * Header icon. Accepts a string key resolved via `getIcon()` (preferred in link-mode
   * to avoid dual-instance TS errors) or a direct icon component.
   */
  icon?: string | IconComponent
  status?: DashboardStatus
  statusLabel?: I18nText
  /**
   * Controls at the right. When they would squeeze the title or wrap the badges, the ones wrapped in
   * `HeaderAction priority='low'` move into a "⋯" menu and the rest wrap.
   */
  actions?: ReactNode
  /** Enable fullscreen button (default: true). Only shown when inside ShellPage or when manual overrides provided. */
  allowFullscreen?: boolean
  /** Manual override — use when AdminHeader is outside ShellPage */
  isFullscreen?: boolean
  /** Manual override — use when AdminHeader is outside ShellPage */
  onFullscreenToggle?: () => void
  /**
   * Inside an `AdminTabs`/`AdminPortal` section, where the tab or rail label
   * already names the page. `'compact'` (default) drops the icon, title,
   * description, badges and fullscreen toggle: the `actions` (and `status`)
   * move into the toolbar of the `ListPage` whose `header` holds this
   * header, or else render alone in a slim right-aligned row (nothing at
   * all without them). `'full'` keeps the full header. No effect outside a
   * section.
   */
  inSection?: 'compact' | 'full'
  className?: string
}

/**
 * Resolves and renders the header icon (string key or direct component).
 * Plain function (not a component) so react-compiler doesn't treat the
 * locally-resolved icon as a JSX element type created during render.
 */
function renderAdminHeaderIcon(
  icon: string | IconComponent | undefined,
  className: string
) {
  if (!icon) return null
  const Icon = typeof icon === 'string' ? getIcon(icon) : icon
  return <Icon className={className} />
}

/**
 * AdminHeader — Pure header bar with icon, title, description, status, actions, and fullscreen toggle.
 *
 * Consumes ShellPage context automatically. Falls back to manual props when used standalone.
 *
 * Inside an `AdminTabs`/`AdminPortal` section it goes compact (only the
 * actions; in the toolbar when it is a `ListPage` header) — see `inSection`.
 *
 * @example
 * ```tsx
 * <AdminHeader title="Central de Alertas" description="Gerencie regras..." icon={Bell} />
 * ```
 */
export function AdminHeader({
  title,
  description,
  eyebrow: ownEyebrow,
  density = 'default',
  badges,
  titleAddon: ownTitleAddon,
  icon,
  status,
  statusLabel,
  actions,
  allowFullscreen = true,
  isFullscreen: isFullscreenProp,
  onFullscreenToggle: onFullscreenToggleProp,
  inSection = 'compact',
  className,
}: AdminHeaderProps) {
  const t = useTelamonjsT()
  const text = useText()
  const shell = useShellPage()
  const compact = useInSection() && inSection === 'compact'
  const nested = useNestedHeader()
  const titleAddon = useTitleAddon(ownTitleAddon, {
    title: text(title) ?? '',
    density,
    nested,
  })
  const eyebrow = useEyebrow(ownEyebrow, nested)
  const listSlot = useListToolbarSlot()
  // Phone: one tight line — no description, no fullscreen (the page already fills the screen)
  const isMobile = useIsMobile()

  if (compact) {
    const trailing =
      status || actions ? (
        <>
          {status && <StatusIndicator status={status} label={statusLabel} />}
          {actions}
        </>
      ) : null
    // In a ListPage header: one single row, the actions in its toolbar (the
    // slot node exists after the toolbar mounts — nothing until then, SSR included)
    if (listSlot)
      return trailing && listSlot.node
        ? createPortal(trailing, listSlot.node)
        : null
    if (!trailing) return null
    return (
      <div
        data-slot='page-header'
        className={cn(
          'flex items-center justify-end gap-2 px-4 py-2 border-b bg-background shrink-0',
          PAGE_CHROME,
          className
        )}
      >
        {trailing}
      </div>
    )
  }

  const isFullscreen = isFullscreenProp ?? shell?.isFullscreen ?? false
  const onToggle = onFullscreenToggleProp ?? shell?.toggleFullscreen
  const showFullscreen = allowFullscreen && !!onToggle && !isMobile

  const dense = density === 'compact'
  // one line, where the texts truncate and the badges never shrink; a phone has no room for it and wraps
  const oneLine = dense && !isMobile
  const heading = (
    <h1
      data-fit-title=''
      className={cn(
        'min-w-0 max-w-full font-semibold truncate leading-tight',
        dense ? 'text-base' : 'text-lg'
      )}
    >
      {text(title)}
    </h1>
  )
  const hasDescription =
    !isMobile && description != null && description !== false && description !== ''
  const descriptionNode = hasDescription && (
    // div, not p: a ReactNode description may hold block elements
    <div className='text-xs text-muted-foreground truncate'>
      {isMessageRef(description) ? text(description) : description}
    </div>
  )

  return (
    <div
      data-slot='page-header'
      data-density={density}
      className={cn(
        'flex items-center justify-between border-b bg-background/95 backdrop-blur-sm shrink-0',
        PAGE_CHROME,
        isMobile ? 'gap-2 px-3 py-2' : dense ? 'gap-2 px-4 py-1.5 min-h-12' : 'px-4 py-3',
        className
      )}
    >
      <div className='flex items-center gap-2.5 min-w-0'>
        {icon && (
          <div className={cn('rounded-lg bg-primary/10 shrink-0', dense ? 'p-1.5' : 'p-2')}>
            {renderAdminHeaderIcon(icon, cn('text-primary', dense ? 'h-4 w-4' : 'h-5 w-5'))}
          </div>
        )}
        <div className='min-w-0'>
          {eyebrow != null && eyebrow !== '' && (
            <div className='text-[11px] font-medium leading-tight text-muted-foreground truncate'>
              {text(eyebrow)}
            </div>
          )}
          <div data-fit-line='' className={cn('flex items-center gap-x-2 gap-y-1', oneLine ? 'min-w-0 flex-nowrap' : 'flex-wrap')}>
            {titleAddon != null && titleAddon !== false ? (
              // the addon stays on the title's line: the title truncates first
              <div className='flex min-w-0 max-w-full items-center gap-1.5'>
                {heading}
                <div className='flex shrink-0 items-center'>{titleAddon}</div>
              </div>
            ) : (
              heading
            )}
            {oneLine && badges ? (
              <div className='flex shrink-0 items-center gap-2 whitespace-nowrap'>{badges}</div>
            ) : (
              badges
            )}
            {dense && descriptionNode}
          </div>
          {!dense && descriptionNode}
        </div>
      </div>
      <HeaderActionsBar
        // what still does not fit without the low-priority actions wraps, leaving 13rem to icon and title
        className='gap-2 data-[collapsed]:max-w-[max(45%,calc(100%-13rem))] data-[collapsed]:flex-wrap data-[collapsed]:justify-end'
        trailing={showFullscreen && (
          <Button
            variant='outline'
            size='sm'
            onClick={onToggle}
            className='h-7 w-7 p-0'
            title={
              isFullscreen
                ? t('shell.exitFullscreenHint')
                : t('shell.fullscreen')
            }
            aria-label={
              isFullscreen ? t('shell.exitFullscreen') : t('shell.fullscreen')
            }
          >
            {isFullscreen ? (
              <Minimize2 className='h-3.5 w-3.5' />
            ) : (
              <Maximize2 className='h-3.5 w-3.5' />
            )}
          </Button>
        )}
      >
        {status && <StatusIndicator status={status} label={statusLabel} />}
        {actions}
      </HeaderActionsBar>
    </div>
  )
}
