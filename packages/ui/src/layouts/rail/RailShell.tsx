'use client'

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
} from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, Search, X, type LucideIcon } from 'lucide-react'
import { cn } from '../../utils'
import { HeaderActionsBar } from '../header-actions'
import { getIcon, renderIcon } from '../../utils/icon'
import { STATUS_TONE_BADGE } from '../../utils/color-presets'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { Button } from '../../ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../ui/tooltip'
import { MenuScroll } from '../MenuScroll'
import { ThemeToggle } from '../ThemeToggle'
import { useMediaQuery } from '../../hooks/use-mobile'
import type { IconComponent, MenuItem, SingleMenuItem } from '../../types/menu'
import {
  areaHrefs,
  bestMatchHref,
  menuHrefs,
  RAIL_PANEL_STORAGE_KEY,
  type AdminNavigation,
  type NavigationArea,
} from './areas'
import { MenuBadge } from '../../navigation/MenuBadge'
import { displayShortcut, useIsMac } from '../../navigation/shortcut'
import { ActiveNavigationContext } from './active-navigation'
import { useReturnFocus } from '../../utils/use-return-focus'

// String names go through getIcon (the app's setIconResolver), like the sidebar
const iconNode = (icon: string | IconComponent | undefined, className: string): ReactNode =>
  icon ? renderIcon(typeof icon === 'string' ? getIcon(icon) : (icon as LucideIcon), className) : null

// The saved panel state, read only on the client (the server renders it expanded)
const noSubscribe = () => () => undefined
function savedCollapsed(): boolean {
  try {
    return localStorage.getItem(RAIL_PANEL_STORAGE_KEY) === 'collapsed'
  } catch {
    return false // storage unavailable (privacy mode)
  }
}

const badgeText = (count: number) => (count > 99 ? '99+' : String(count))

/** @internal Everything AdminShell already resolved, for the rail layout. */
export interface RailShellProps {
  navigation: AdminNavigation
  /** `navigation.areas` filtered by the shell's `can` */
  areas: NavigationArea[]
  children: ReactNode
  className?: string
  contentClassName?: string
  innerClassName?: string
  afterContent?: ReactNode
  systemName?: string
  logoUrl?: string
  compactLogoUrl?: string
  logoClassName?: string
  headerActions?: ReactNode
  themeToggle: boolean | 'menu'
  banner: ReactNode
  bannerOnTop: boolean
  /** The shell's command palette element (rendered once, outside the layout) */
  palette: ReactNode
  onSearch: () => void
}

/**
 * Rail layout of `AdminShell` (`navigation={{ mode: 'rail', ... }}`): a top bar
 * (logo, search, header actions), an icon rail of areas, a panel with the
 * selected area's menu (collapsible, an overlay while collapsed), the content
 * and an optional footer. Below `lg` the rail and panel become a drawer.
 *
 * @internal Rendered by AdminShell only.
 */
export function RailShell({
  navigation,
  areas,
  children,
  className,
  contentClassName,
  innerClassName,
  afterContent,
  systemName,
  logoUrl,
  compactLogoUrl,
  logoClassName,
  headerActions,
  themeToggle,
  banner,
  bannerOnTop,
  palette,
  onSearch,
}: RailShellProps) {
  const t = useTelamonjsT()
  const searchLabel = t('shell.search', { shortcut: displayShortcut('Ctrl+K', useIsMac()) })
  const text = useText()
  const pathname = usePathname()
  const search = useSearchParams()?.toString() ?? ''
  const railRef = useRef<HTMLElement>(null)
  const columns = navigation.layout === 'columns'
  const desktop = useMediaQuery('(min-width: 1024px)')

  const matchedHref = useMemo(
    () => bestMatchHref(areas.flatMap(areaHrefs), pathname, search),
    [areas, pathname, search]
  )
  const activeHref = navigation.activeHref ?? matchedHref
  const routeAreaId =
    navigation.activeAreaId ??
    areas.find(a => activeHref !== undefined && areaHrefs(a).includes(activeHref))?.id
  // useActiveNavigation(): the route's area and item, not the area merely picked in the panel
  const active = useMemo(() => ({ areaId: routeAreaId, href: activeHref }), [routeAreaId, activeHref])

  // What the user picked (area in the panel, Work/Configure) and the open
  // layers last until the place in the menu changes; adjusted during render, not in an effect.
  const [picked, setPicked] = useState<{ areaId?: string; config?: boolean }>({})
  const [overlayOpen, setOverlayOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const overlayFocus = useReturnFocus()
  const drawerFocus = useReturnFocus()
  // A query that is no other menu item (a list's sort) is not another place, nor are
  // areas that arrive later: there the place changes without the route.
  const route = `${pathname}?${search}|${navigation.activeHref ?? ''}|${navigation.activeAreaId ?? ''}`
  const place = activeHref === undefined && routeAreaId === undefined ? null : `${activeHref}|${routeAreaId}`
  const [prev, setPrev] = useState({ pathname, route, place })
  if (route !== prev.route || place !== prev.place) {
    setPrev({ pathname, route, place })
    if (
      pathname !== prev.pathname ||
      (route !== prev.route && prev.place !== null && place !== prev.place)
    ) {
      setPicked({})
      setOverlayOpen(false)
      setDrawerOpen(false)
    }
  }

  const shownArea = areas.find(a => a.id === (picked.areaId ?? routeAreaId)) ?? areas[0]
  const hasConfig = !!shownArea?.configItems?.length
  const configMode =
    hasConfig &&
    (picked.config ??
      (activeHref !== undefined && menuHrefs(shownArea.configItems ?? []).includes(activeHref)))

  // Collapsed panel: the saved state until toggled here, then saved again
  const saved = useSyncExternalStore(noSubscribe, savedCollapsed, () => false)
  const [toggled, setToggled] = useState<boolean>()
  const { collapsed: controlled, onCollapsedChange } = navigation
  const collapsed = controlled ?? toggled ?? saved
  // Expanded from outside: the overlay would be there again at the next collapse
  if (!collapsed && overlayOpen) setOverlayOpen(false)
  const toggleCollapsed = useCallback(() => {
    const next = !collapsed
    onCollapsedChange?.(next)
    setOverlayOpen(false)
    if (controlled !== undefined) return
    setToggled(next)
    try {
      localStorage.setItem(RAIL_PANEL_STORAGE_KEY, next ? 'collapsed' : 'expanded')
    } catch {
      // storage unavailable: the state still applies to this page
    }
  }, [collapsed, controlled, onCollapsedChange])

  // A rail click shows the area; while collapsed it opens (or, on the shown area, closes) the
  // overlay, except in columns, where the compact column just shows the area's icons
  const selectArea = useCallback(
    (id: string) => {
      setPicked({ areaId: id })
      if (collapsed && !columns) setOverlayOpen(open => !(open && shownArea?.id === id))
    },
    [collapsed, columns, shownArea?.id]
  )

  // Ctrl/Cmd+B collapses the panel; Alt+1..9 switch areas
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        toggleCollapsed()
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-9]$/.test(e.code)) {
        const area = areas[Number(e.code.slice(5)) - 1]
        if (!area) return
        e.preventDefault()
        selectArea(area.id)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [areas, toggleCollapsed, selectArea])

  const closeLayers = useCallback(() => {
    setOverlayOpen(false)
    setDrawerOpen(false)
  }, [])

  const logoText = text(navigation.logoText)
  const logoName = logoText ?? systemName ?? t('shell.systemName')
  // The name written beside the image would be read twice
  const logoAlt = logoText ? '' : logoName
  const linkedLogo = !!navigation.logoHref && !!(logoUrl || logoText)
  const footerHeight = navigation.footerHeight ?? 56
  const hasFooter = navigation.footerStart != null || navigation.footer != null

  const panel = (heading: ReactNode, action?: ReactNode) =>
    shownArea && (
      <AreaPanel
        area={shownArea}
        heading={heading}
        action={action}
        configMode={configMode}
        onConfigModeChange={config => setPicked({ areaId: shownArea.id, config })}
        panelTop={navigation.panelTop}
        activeHref={activeHref}
        onNavigate={closeLayers}
      />
    )
  const panelHeadingClass = 'truncate text-sm font-semibold text-foreground'

  // The link's own name covers the images inside it
  const logoLink = (logo: ReactNode) =>
    navigation.logoHref && linkedLogo ? (
      <Link
        href={navigation.logoHref}
        aria-label={text(navigation.logoLabel) ?? `${logoName}: ${t('shell.breadcrumbHome')}`}
        onClick={closeLayers}
        className='flex min-w-0 max-w-full items-center gap-2 rounded-md transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
        {logo}
      </Link>
    ) : (
      logo
    )

  const layout = (
    <div className='relative flex h-screen flex-col overflow-hidden bg-background'>
      {bannerOnTop && banner}

      {/* Top bar: logo block as wide as what is visible of rail + panel, search, actions.
          Columns (lg+): an empty rail cell, the logo above the panel, each cell draws its line */}
      <header
        className={cn(
          'relative z-20 flex h-16 shrink-0 items-center border-b border-border/60 bg-card',
          columns && 'lg:border-b-0'
        )}
      >
        {columns && (
          <div className='hidden h-full w-16 shrink-0 lg:block bg-[hsl(var(--rail-background,222_47%_11%))]' />
        )}
        <div
          className={cn(
            'flex h-full min-w-0 shrink-0 items-center gap-2 pl-2 pr-4 lg:px-4',
            // A name starts at the same place whatever its length
            logoText && !collapsed ? 'lg:justify-start' : 'lg:justify-center',
            // Shrinking sooner would hide the overflow that sends the actions to the "⋯" menu
            'max-lg:[header:has([data-collapsed])_&]:shrink',
            collapsed ? 'lg:w-16' : columns ? 'lg:w-[264px]' : 'lg:w-[328px]',
            columns && 'lg:border-b lg:border-r lg:border-border'
          )}
        >
          <Button
            variant='ghost'
            size='icon'
            className='lg:hidden'
            aria-label={t('shell.openMenu')}
            onClick={() => setDrawerOpen(true)}
          >
            <Menu className='h-5 w-5' />
          </Button>
          {logoLink(
            <>
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt={logoAlt}
                  className={cn(
                    // --shell-logo-height (44px) tunes it; the width stays inside the slot
                    'h-[var(--shell-logo-height,44px)] w-auto min-w-0 max-w-[40vw] object-contain lg:max-w-full',
                    logoText && (collapsed ? 'max-lg:shrink-0' : 'shrink-0'),
                    collapsed && (compactLogoUrl ? 'lg:hidden' : 'lg:max-w-12'),
                    logoClassName
                  )}
                />
              )}
              {collapsed && compactLogoUrl && (
                <img
                  src={compactLogoUrl}
                  alt={logoAlt}
                  className={cn('hidden h-8 w-8 object-contain lg:block', logoClassName)}
                />
              )}
              {logoText && (
                <span className={cn(logoTextClass, 'max-w-48 max-sm:sr-only lg:max-w-none', collapsed && 'lg:sr-only')}>
                  {logoText}
                </span>
              )}
            </>
          )}
        </div>

        {/* Search: an icon button below `sm` (36px and its padding), a bar that shrinks down to 9rem from `sm` */}
        <div
          className={cn(
            'flex min-w-[3.25rem] flex-1 justify-end px-2 sm:min-w-36 sm:justify-center lg:px-4',
            columns && cellLine,
            columns && 'lg:items-center'
          )}
        >
          <Button
            variant='outline'
            data-testid='rail-search'
            aria-label={searchLabel}
            title={searchLabel}
            className='h-9 w-9 shrink-0 justify-center gap-2 px-0 font-normal text-muted-foreground sm:w-full sm:max-w-md sm:shrink sm:justify-start sm:px-3'
            onClick={navigation.onSearch ?? onSearch}
          >
            <Search className='h-4 w-4 shrink-0' />
            <span className='hidden truncate sm:inline'>{searchLabel}</span>
          </Button>
        </div>

        {(headerActions || themeToggle) && (
          <HeaderActionsBar className={cn('pr-2 sm:pr-4 lg:pr-6', columns && cellLine)}>
            {headerActions}
            {themeToggle && <ThemeToggle mode={themeToggle === 'menu' ? 'menu' : 'toggle'} />}
          </HeaderActionsBar>
        )}
      </header>

      <div className='relative flex min-h-0 flex-1 overflow-hidden'>
        {/* Rail: 64px of area icons, dark (--rail-background / --rail-foreground) */}
        <TooltipProvider>
          <nav
            ref={railRef}
            aria-label={t('shell.rail.areas')}
            className='hidden w-16 shrink-0 flex-col items-center gap-1 py-3 lg:flex bg-[hsl(var(--rail-background,222_47%_11%))] text-[hsl(var(--rail-foreground,210_40%_98%))]'
          >
            {areas.map(area => (
              <RailArea
                key={area.id}
                area={area}
                selected={area.id === shownArea?.id}
                onSelect={() => selectArea(area.id)}
              />
            ))}
            <div className='mt-auto'>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type='button'
                    aria-label={t(collapsed ? 'shell.rail.expandPanel' : 'shell.rail.collapsePanel')}
                    aria-keyshortcuts='Control+B'
                    onClick={toggleCollapsed}
                    className={railButtonClass(false)}
                  >
                    {collapsed ? (
                      <PanelLeftOpen className='h-5 w-5' />
                    ) : (
                      <PanelLeftClose className='h-5 w-5' />
                    )}
                  </button>
                </TooltipTrigger>
                {shortcutTooltip(t(collapsed ? 'shell.rail.expandPanel' : 'shell.rail.collapsePanel'))}
              </Tooltip>
            </div>
          </nav>
        </TooltipProvider>

        {/* Area panel, 264px; collapsed, it opens as an overlay over the content (columns: an icon column) */}
        {!collapsed && shownArea && (
          <div className='hidden w-[264px] shrink-0 flex-col border-r border-border bg-background lg:flex'>
            {panel(
              <h2 className={panelHeadingClass}>{text(shownArea.title)}</h2>,
              <Button
                variant='ghost'
                size='icon'
                className='h-8 w-8 text-muted-foreground'
                aria-label={t('shell.rail.collapsePanel')}
                onClick={toggleCollapsed}
              >
                <PanelLeftClose className='h-4 w-4' />
              </Button>
            )}
          </div>
        )}
        {collapsed && columns && shownArea && (
          <TooltipProvider>
            <div className='hidden w-16 shrink-0 flex-col border-r border-border bg-background lg:flex'>
              <div className='flex h-12 shrink-0 items-center justify-center border-b border-border'>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='h-8 w-8 text-muted-foreground'
                      aria-label={t('shell.rail.expandPanel')}
                      aria-keyshortcuts='Control+B'
                      onClick={toggleCollapsed}
                    >
                      <PanelLeftOpen className='h-4 w-4' />
                    </Button>
                  </TooltipTrigger>
                  {shortcutTooltip(t('shell.rail.expandPanel'))}
                </Tooltip>
              </div>
              <MenuScroll
                as='nav'
                aria-label={text(shownArea.title)}
                className='flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto py-3'
              >
                <CompactItems
                  items={configMode ? shownArea.configItems ?? [] : shownArea.items}
                  activeHref={activeHref}
                />
              </MenuScroll>
            </div>
          </TooltipProvider>
        )}
        {collapsed && !columns && shownArea && (
          <DialogPrimitive.Root open={overlayOpen} onOpenChange={setOverlayOpen} modal={false}>
            {overlayOpen && (
              <div
                aria-hidden='true'
                data-testid='rail-overlay-backdrop'
                className='absolute inset-y-0 left-16 right-0 z-30 bg-black/40 max-lg:hidden'
              />
            )}
            <DialogPrimitive.Content
              aria-describedby={undefined}
              onInteractOutside={e => {
                // a rail click decides itself (switch area or close)
                if (railRef.current?.contains(e.target as Node)) e.preventDefault()
              }}
              onCloseAutoFocus={overlayFocus.onCloseAutoFocus}
              className='absolute inset-y-0 left-16 z-40 flex w-[264px] flex-col border-r border-border bg-background shadow-xl max-lg:hidden'
            >
              {overlayFocus.openerMarker}
              {panel(
                <DialogPrimitive.Title className={panelHeadingClass}>
                  {text(shownArea.title)}
                </DialogPrimitive.Title>,
                <Button
                  variant='ghost'
                  size='icon'
                  className='h-8 w-8 text-muted-foreground'
                  aria-label={t('shell.rail.expandPanel')}
                  onClick={toggleCollapsed}
                >
                  <PanelLeftOpen className='h-4 w-4' />
                </Button>
              )}
            </DialogPrimitive.Content>
          </DialogPrimitive.Root>
        )}

        <div className='flex min-w-0 flex-1 flex-col overflow-hidden bg-muted/30'>
          {!bannerOnTop && banner}
          <main
            className={cn(
              'custom-scrollbar smooth-scroll flex-1',
              'flex flex-col overflow-auto',
              contentClassName,
              className
            )}
          >
            <div className={cn('max-w-full flex-1 min-h-0 flex flex-col', innerClassName)}>
              {children}
            </div>
          </main>
          {afterContent}
        </div>
      </div>

      {hasFooter && (
        <footer
          className={cn(
            'flex h-10 shrink-0 items-center border-t border-border bg-card text-sm',
            footerHeight === 56 ? 'lg:h-14' : 'lg:h-10'
          )}
        >
          <div
            className={cn(
              'flex h-full min-w-0 items-center px-4',
              columns && collapsed ? 'lg:w-32' : 'lg:w-[328px]',
              'lg:shrink-0'
            )}
          >
            {typeof navigation.footerStart === 'function'
              ? navigation.footerStart({ collapsed: collapsed && desktop })
              : navigation.footerStart}
          </div>
          <div className='hidden h-full min-w-0 flex-1 items-center px-4 lg:flex'>
            {navigation.footer}
          </div>
        </footer>
      )}

      {/* Mobile (< lg): rail + panel as a drawer, area names written */}
      <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className='fixed inset-0 z-50 bg-black/50 lg:hidden' />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onCloseAutoFocus={drawerFocus.onCloseAutoFocus}
            className='fixed inset-y-0 left-0 z-50 flex w-[328px] max-w-[90vw] flex-col bg-background shadow-2xl lg:hidden'
          >
            {drawerFocus.openerMarker}
            <div className='flex h-16 shrink-0 items-center justify-between border-b border-border px-4'>
              <DialogPrimitive.Title className={linkedLogo ? 'sr-only' : 'text-sm font-semibold'}>
                {t('shell.menu')}
              </DialogPrimitive.Title>
              {linkedLogo &&
                logoLink(
                  <>
                    {logoUrl && (
                      <img
                        src={logoUrl}
                        alt={logoAlt}
                        className={cn(
                          'h-[var(--shell-logo-height,44px)] w-auto min-w-0 max-w-full object-contain',
                          logoText && 'shrink-0',
                          logoClassName
                        )}
                      />
                    )}
                    {logoText && <span className={logoTextClass}>{logoText}</span>}
                  </>
                )}
              <DialogPrimitive.Close asChild>
                <Button variant='ghost' size='icon' aria-label={t('shell.closeMenu')}>
                  <X className='h-5 w-5' />
                </Button>
              </DialogPrimitive.Close>
            </div>
            {navigation.drawer === 'list' ? (
              <DrawerList
                areas={areas}
                currentAreaId={routeAreaId}
                panelTop={navigation.panelTop}
                activeHref={activeHref}
                onNavigate={closeLayers}
              />
            ) : (
              <div className='flex min-h-0 flex-1 flex-col overflow-y-auto'>
                <nav
                  aria-label={t('shell.rail.areas')}
                  className='space-y-1 p-2 bg-[hsl(var(--rail-background,222_47%_11%))] text-[hsl(var(--rail-foreground,210_40%_98%))]'
                >
                  {areas.map(area => {
                    const selected = area.id === shownArea?.id
                    return (
                      <button
                        key={area.id}
                        type='button'
                        data-testid={`rail-drawer-area-${area.id}`}
                        aria-pressed={selected}
                        onClick={() => setPicked({ areaId: area.id })}
                        className={cn(railButtonClass(selected, true), 'h-10 w-full justify-start gap-3 px-3 text-sm')}
                      >
                        {iconNode(area.icon, 'h-5 w-5 shrink-0')}
                        <span className='truncate'>{text(area.title)}</span>
                        {area.badge && (
                          <span className={cn('ml-auto rounded-full border px-1.5 text-xs font-medium leading-5', STATUS_TONE_BADGE[area.badge.tone])}>
                            {badgeText(area.badge.count)}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </nav>
                {panel(<h2 className={panelHeadingClass}>{shownArea && text(shownArea.title)}</h2>)}
              </div>
            )}
            {navigation.drawerFooter != null && (
              <div
                data-slot='drawer-footer'
                className='shrink-0 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
                onClick={onLinkClick(closeLayers)}
              >
                {navigation.drawerFooter}
              </div>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {palette}
    </div>
  )

  return <ActiveNavigationContext.Provider value={active}>{layout}</ActiveNavigationContext.Provider>
}

// ─── Pieces ──────────────────────────────────────────────────────────────────

// Gives way with an ellipsis; the image beside it keeps its width
const logoTextClass = 'min-w-0 truncate text-sm font-semibold text-foreground'

// Columns: the line under a header cell (the header itself draws none on lg)
const cellLine = 'lg:h-full lg:border-b lg:border-border'

// Centred on the icon's top-right corner (the icon is h-5 w-5 in the middle of the
// button), so "9", "42" and "99+" grow both ways, stay inside the button and leave the icon visible
const cornerBadgeClass =
  'pointer-events-none absolute left-[calc(50%+8px)] top-0.5 h-4 min-w-4 -translate-x-1/2 whitespace-nowrap rounded-full border px-0.5 text-center text-[11px] font-semibold leading-[14px]'

const shortcutTooltip = (label: string) => (
  <TooltipContent side='right' sideOffset={8} className='flex items-center gap-2'>
    <span>{label}</span>
    <kbd className='rounded border border-border bg-muted px-1 font-mono text-[10px] text-muted-foreground'>
      Ctrl+B
    </kbd>
  </TooltipContent>
)

function railButtonClass(selected: boolean, wide = false): string {
  return cn(
    'relative flex items-center justify-center rounded-lg transition-colors',
    !wide && 'h-11 w-11',
    'text-[hsl(var(--rail-foreground,210_40%_98%)/0.7)] hover:bg-[hsl(var(--rail-foreground,210_40%_98%)/0.08)] hover:text-[hsl(var(--rail-foreground,210_40%_98%))]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    selected &&
      'bg-[hsl(var(--rail-foreground,210_40%_98%)/0.14)] text-[hsl(var(--rail-foreground,210_40%_98%))]',
    selected &&
      !wide &&
      'before:absolute before:-left-[10px] before:bottom-2 before:top-2 before:w-[3px] before:rounded-r-full before:bg-[hsl(var(--rail-active,var(--primary)))]'
  )
}

function RailArea({
  area,
  selected,
  onSelect,
}: {
  area: NavigationArea
  selected: boolean
  onSelect: () => void
}) {
  const text = useText()
  const title = text(area.title) ?? ''
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type='button'
          aria-label={area.badge ? `${title} (${area.badge.count})` : title}
          aria-pressed={selected}
          onClick={onSelect}
          data-testid={`rail-area-${area.id}`}
          className={railButtonClass(selected)}
        >
          {iconNode(area.icon, 'h-5 w-5')}
          {area.badge && (
            <span
              aria-hidden='true'
              data-tone={area.badge.tone}
              className={cn(cornerBadgeClass, STATUS_TONE_BADGE[area.badge.tone])}
            >
              {badgeText(area.badge.count)}
            </span>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side='right' sideOffset={8} className='flex items-center gap-2'>
        <span className='font-medium'>{title}</span>
        {area.badge && (
          <span className={cn('rounded-full border px-1.5 text-xs font-medium', STATUS_TONE_BADGE[area.badge.tone])}>
            {area.badge.count}
          </span>
        )}
        {area.shortcut && (
          <kbd className='rounded border border-border bg-muted px-1 font-mono text-[10px] text-muted-foreground'>
            {area.shortcut}
          </kbd>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

function AreaPanel({
  area,
  heading,
  action,
  configMode,
  onConfigModeChange,
  panelTop,
  activeHref,
  onNavigate,
}: {
  area: NavigationArea
  heading: ReactNode
  action?: ReactNode
  configMode: boolean
  onConfigModeChange: (config: boolean) => void
  panelTop?: ReactNode
  activeHref?: string
  onNavigate: () => void
}) {
  const t = useTelamonjsT()
  const text = useText()
  const items = configMode ? area.configItems ?? [] : area.items
  return (
    <>
      <div className='flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border pl-4 pr-2'>
        {heading}
        {action}
      </div>
      {!!area.configItems?.length && (
        <div
          role='group'
          aria-label={t('shell.rail.panelMode')}
          className='mx-3 mt-3 grid shrink-0 grid-cols-2 gap-1 rounded-md bg-muted p-1'
        >
          {[false, true].map(config => (
            <button
              key={String(config)}
              type='button'
              data-testid={`rail-panel-${config ? 'configure' : 'work'}`}
              aria-pressed={configMode === config}
              onClick={() => onConfigModeChange(config)}
              className={cn(
                'h-7 rounded text-xs font-medium text-muted-foreground transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                configMode === config && 'bg-background text-foreground shadow-sm'
              )}
            >
              {t(config ? 'shell.rail.configure' : 'shell.rail.work')}
            </button>
          ))}
        </div>
      )}
      {panelTop != null && (
        <div className='shrink-0 px-3 pt-3' onClick={onLinkClick(onNavigate)}>
          {panelTop}
        </div>
      )}
      <MenuScroll as='nav' aria-label={text(area.title)} className='min-h-0 flex-1 space-y-0.5 overflow-y-auto p-3'>
        <PanelItems items={items} activeHref={activeHref} onNavigate={onNavigate} />
      </MenuScroll>
    </>
  )
}

// A link the app renders in a slot (a pinned page) closes the overlay/drawer like the panel's own
const onLinkClick = (onNavigate: () => void) => (e: MouseEvent) => {
  if (e.target instanceof Element && e.target.closest('a[href]')) onNavigate()
}

/**
 * The drawer as one list (`navigation.drawer: 'list'`). Mounted with the drawer, so each opening
 * starts at the area of the page. The areas open one by one, not one at a time: nothing above the
 * heading just touched closes and moves it.
 */
function DrawerList({
  areas,
  currentAreaId,
  panelTop,
  activeHref,
  onNavigate,
}: {
  areas: NavigationArea[]
  currentAreaId?: string
  panelTop?: ReactNode
  activeHref?: string
  onNavigate: () => void
}) {
  const t = useTelamonjsT()
  const text = useText()
  const baseId = useId()
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  return (
    <>
      {panelTop != null && (
        <div className='shrink-0 px-3 pt-3' onClick={onLinkClick(onNavigate)}>
          {panelTop}
        </div>
      )}
      <MenuScroll as='nav' aria-label={t('shell.rail.areas')} className='min-h-0 flex-1 overflow-y-auto p-2'>
        {areas.map(area => {
          const open = toggled[area.id] ?? area.id === currentAreaId
          const id = `${baseId}-${area.id}`
          return (
            <div key={area.id}>
              <h2>
                <button
                  type='button'
                  data-testid={`rail-drawer-area-${area.id}`}
                  aria-expanded={open}
                  aria-controls={id}
                  onClick={() => setToggled({ ...toggled, [area.id]: !open })}
                  className={cn(
                    'flex h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-semibold text-foreground transition-colors hover:bg-accent',
                    focusRing
                  )}
                >
                  {iconNode(area.icon, 'h-5 w-5 shrink-0')}
                  <span className='min-w-0 flex-1 truncate'>{text(area.title)}</span>
                  {area.badge && (
                    <span className={cn('rounded-full border px-1.5 text-xs font-medium leading-5', STATUS_TONE_BADGE[area.badge.tone])}>
                      {badgeText(area.badge.count)}
                    </span>
                  )}
                  <ChevronDown
                    aria-hidden='true'
                    className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
                  />
                </button>
              </h2>
              {/* Hidden, not removed: the active item is the same one when its area opens again */}
              <div id={id} hidden={!open} className='space-y-0.5 pb-2 pl-5 [&_:is(a,[aria-disabled])]:h-11'>
                <PanelItems items={area.items} activeHref={activeHref} onNavigate={onNavigate} />
                {!!area.configItems?.length && (
                  <>
                    {area.items.length > 0 && <p className={groupHeadClass}>{t('shell.rail.configure')}</p>}
                    <PanelItems items={area.configItems} activeHref={activeHref} onNavigate={onNavigate} />
                  </>
                )}
              </div>
            </div>
          )
        })}
      </MenuScroll>
    </>
  )
}

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const groupHeadClass =
  'px-3 pb-1 pt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground first:pt-0'

function PanelItems({
  items,
  activeHref,
  onNavigate,
}: {
  items: MenuItem[]
  activeHref?: string
  onNavigate: () => void
}) {
  const text = useText()
  return (
    <>
      {items.map(item => {
        if (item.type === 'separator') {
          return item.title ? (
            <p key={item.id} className={groupHeadClass}>
              {text(item.title)}
            </p>
          ) : (
            <hr key={item.id} className='my-2 border-border' />
          )
        }
        if (item.type === 'group') {
          return (
            <div key={item.id} className='space-y-0.5 pt-3 first:pt-0'>
              {item.href ? (
                <PanelLink
                  item={{ ...item, href: item.href }}
                  active={item.href === activeHref}
                  onNavigate={onNavigate}
                />
              ) : (
                <p className={cn(groupHeadClass, 'pt-0')}>{text(item.title)}</p>
              )}
              {item.children.map(child => (
                <PanelLink
                  key={child.id}
                  item={child}
                  active={child.href === activeHref}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          )
        }
        return (
          <PanelLink
            key={item.id}
            item={item}
            active={item.href === activeHref}
            onNavigate={onNavigate}
          />
        )
      })}
    </>
  )
}

function PanelLink({
  item,
  active,
  onNavigate,
}: {
  item: Pick<
    SingleMenuItem,
    'title' | 'href' | 'icon' | 'badge' | 'badgeTone' | 'badgeHref' | 'badgeLabel' | 'isDisabled'
  >
  active: boolean
  onNavigate: () => void
}) {
  const text = useText()
  const badge = item.badge && <MenuBadge badge={item.badge} badgeTone={item.badgeTone} />
  const badgeHref = item.isDisabled || !badge ? undefined : item.badgeHref
  const body = (
    <>
      {iconNode(item.icon, 'h-4 w-4 shrink-0')}
      <span className='truncate'>{text(item.title)}</span>
      {!badgeHref && badge}
    </>
  )
  const base = 'flex h-9 items-center gap-3 rounded-md px-3 text-sm'
  if (item.isDisabled) {
    return (
      <span aria-disabled='true' className={cn(base, 'cursor-default opacity-40')}>
        {body}
      </span>
    )
  }
  const link = (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      onClick={onNavigate}
      className={cn(
        base,
        'text-foreground/80 transition-colors hover:bg-accent hover:text-accent-foreground',
        focusRing,
        active && 'bg-accent font-medium text-primary',
        badgeHref && 'min-w-0 flex-1'
      )}
    >
      {body}
    </Link>
  )
  if (!badgeHref) return link
  // Siblings, never nested: the row keeps the item's background, the badge link its full height
  return (
    <div className={cn('flex items-center rounded-md transition-colors hover:bg-accent', active && 'bg-accent')}>
      {link}
      <Link
        href={badgeHref}
        aria-label={text(item.badgeLabel) ?? `${text(item.title)} (${item.badge})`}
        onClick={onNavigate}
        className={cn('flex h-9 shrink-0 items-center rounded-md pl-1 pr-3 hover:brightness-95', focusRing)}
      >
        {badge}
      </Link>
    </div>
  )
}

/** The collapsed panel in columns: each item as an icon, separators and plain group heads as rules */
function CompactItems({ items, activeHref }: { items: MenuItem[]; activeHref?: string }) {
  const rule = (key: string) => <hr key={key} className='my-1 w-7 border-border' />
  return (
    <>
      {items.flatMap(item => {
        if (item.type === 'separator') return [rule(item.id)]
        if (item.type === 'group') {
          return [
            item.href ? (
              <CompactLink key={item.id} item={{ ...item, href: item.href }} active={item.href === activeHref} />
            ) : (
              rule(item.id)
            ),
            ...item.children.map(child => (
              <CompactLink key={child.id} item={child} active={child.href === activeHref} />
            )),
          ]
        }
        return [<CompactLink key={item.id} item={item} active={item.href === activeHref} />]
      })}
    </>
  )
}

function CompactLink({
  item,
  active,
}: {
  item: Pick<SingleMenuItem, 'title' | 'href' | 'icon' | 'badge' | 'badgeTone' | 'isDisabled'>
  active: boolean
}) {
  const text = useText()
  const title = text(item.title) ?? ''
  const body = (
    <>
      {iconNode(item.icon, 'h-5 w-5') ?? (
        <span aria-hidden='true' className='text-sm font-semibold'>
          {title.charAt(0).toUpperCase()}
        </span>
      )}
      {item.badge && (
        <span
          aria-hidden='true'
          data-tone={item.badgeTone ?? 'neutral'}
          className={cn(cornerBadgeClass, STATUS_TONE_BADGE[item.badgeTone ?? 'neutral'])}
        >
          {item.badge}
        </span>
      )}
    </>
  )
  const base = 'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md'
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {item.isDisabled ? (
          // ponytail: no aria-label on a role-less span (axe); the title is in sr-only text
          <span aria-disabled='true' className={cn(base, 'cursor-default opacity-40')}>
            {body}
            <span className='sr-only'>{title}</span>
          </span>
        ) : (
          <Link
            href={item.href}
            aria-label={item.badge ? `${title} (${item.badge})` : title}
            aria-current={active ? 'page' : undefined}
            className={cn(
              base,
              'text-foreground/80 transition-colors hover:bg-accent hover:text-accent-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active && 'bg-accent text-primary'
            )}
          >
            {body}
          </Link>
        )}
      </TooltipTrigger>
      <TooltipContent side='right' sideOffset={8}>
        {title}
      </TooltipContent>
    </Tooltip>
  )
}
