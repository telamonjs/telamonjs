'use client'

import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useRouter } from 'next/navigation'
import { useText } from '../i18n/use-t'
import type { I18nText } from '../i18n/msg'
import { ModernSidebar } from './ModernSidebar'
import { ThemeToggle } from './ThemeToggle'
import { HeaderActionsBar } from './header-actions'
import type { ModernSidebarProps } from './ModernSidebar'
import type { CommandPaletteItem, CommandPaletteProps } from '../navigation/CommandPalette'

// cmdk is only needed once the palette is first opened (Cmd/Ctrl+K)
const CommandPalette = lazy(() =>
  import('../navigation/CommandPalette').then(m => ({
    default: m.CommandPalette,
  }))
)
import { ResponsiveBreadcrumb } from '../navigation/Breadcrumb'
import type { BreadcrumbCustomSegments } from '../navigation/Breadcrumb'
import { ImpersonationBanner } from '../components/impersonation/ImpersonationBanner'
import { useStopImpersonation } from '../components/impersonation/use-stop-impersonation'
import { cn } from '../utils'
import { filterMenuByPermission } from '../utils/menu-helpers'
import { usePermissionChecker } from '../providers/PermissionsProvider'
import { getIcon } from '../utils/icon'
import { RailShell } from './rail/RailShell'
import { visibleAreas, type AdminNavigation } from './rail/areas'
import type {
  MenuItem,
  SingleMenuItem,
  GroupMenuItem,
  IconComponent,
} from '../types/menu'

// ─── Public Types ────────────────────────────────────────────────────────────

export interface AdminShellBreadcrumbProps {
  /** Entity name override (e.g. "Asset #123") for detail pages */
  entityName?: string
  /** Overrides keyed by full path (`/admin/configuracoes`) or by segment (`configuracoes`):
   * a label, or `{ label, href }` to link a segment that is not a menu route. */
  customSegments?: BreadcrumbCustomSegments
}

export interface AdminShellProps {
  // ── Layout ──────────────────────────────────────────────────────────────
  children: React.ReactNode
  className?: string
  /** Extra CSS classes applied to the scrollable <main> content area */
  contentClassName?: string
  /** Extra CSS classes on the div inside <main> that wraps `children` (merged after its defaults) */
  innerClassName?: string
  /**
   * Rendered after <main>, inside the main column (outside the scrollable
   * area): a host for a peek panel or a drawer that sits beside the page.
   */
  afterContent?: React.ReactNode

  // ── Menu & Navigation ───────────────────────────────────────────────────
  /** Menu tree passed to ModernSidebar, breadcrumb and CommandPalette (filtered by `can` when set) */
  menuConfig: MenuItem[]
  /**
   * Permission checker for `MenuItem.permission` (any of them grants). When set,
   * the sidebar and the command palette show only the items it grants (see
   * `filterMenuByPermission`); the breadcrumb still labels routes from the full
   * menu, since a page may be reached by link. Without it, the `can` of a
   * `PermissionsProvider` above the shell filters instead; without either every
   * item shows.
   *
   * Menu already filtered on the server? Pass `can={() => true}`: it wins over
   * the provider's `can`, so the shell shows `menuConfig` as given and does not
   * filter it again on the client.
   *
   * @example
   * ```tsx
   * // with @telamonjs/permissions
   * <AdminShell menuConfig={menuConfig} can={perm => checker.can(session.user, perm)}>
   * // menu filtered on the server
   * <AdminShell menuConfig={serverMenu} can={() => true}>
   * ```
   */
  can?: (permission: string) => boolean

  // ── Sidebar passthrough ─────────────────────────────────────────────────
  /** Session data forwarded to ModernSidebar (user name/email/role, impersonation) */
  session?: ModernSidebarProps['session']
  /** App name displayed in the sidebar header */
  systemName?: string
  /**
   * Full logo URL (expanded sidebar, rail top bar). Drawn up to the
   * `--shell-logo-height` CSS variable (default 44px) inside its slot. Use an
   * image trimmed to the artwork: transparent padding inside the file shrinks
   * the visible logo, and the library can't see it.
   */
  logoUrl?: string
  /** Compact logo URL (collapsed sidebar) */
  compactLogoUrl?: string
  /** Extra CSS classes for the sidebar logo */
  logoClassName?: string
  /** Logo height in pixels (sidebar layout; default: `--shell-logo-height`, 44px) */
  logoHeight?: number | string
  /** Logo max width (expanded sidebar) */
  logoMaxWidth?: number | string
  /** Logo height when the sidebar is collapsed (falls back to logoHeight) */
  compactLogoHeight?: number | string
  /** Logo max width when the sidebar is collapsed (falls back to logoMaxWidth) */
  compactLogoMaxWidth?: number | string
  /** Callback for sign-out action wired to the sidebar user menu */
  onSignOut?: () => void
  /** Callback to stop impersonation; forwarded to ModernSidebar */
  onStopImpersonation?: () => Promise<void>
  /**
   * OPT-IN: renders the `ImpersonationBanner` while `session.isImpersonating`
   * is true (where: `impersonationBannerPlacement`). Off by default so it
   * doesn't change the layout for existing shell users. The sidebar footer's
   * "back to original" item keeps working with or without the banner.
   */
  showImpersonationBanner?: boolean
  /**
   * Where the opt-in `ImpersonationBanner` renders. `'content'` (default):
   * inside the main column, above the header. `'top'`: full width above the
   * sidebar and the main column; the shell stays one screen tall, with the
   * sidebar and the column in the row below the banner.
   */
  impersonationBannerPlacement?: 'top' | 'content'
  /** Shows the language item in the user menu when >1 locale is configured. Default: true. */
  localeSwitcher?: boolean
  /** Profile route for the sidebar user menu's "Profile" item (disabled without it). */
  profileHref?: string
  /** Content at the bottom of the sidebar, below the user info (a version, a support link) */
  sidebarFooter?: React.ReactNode

  // ── Header ──────────────────────────────────────────────────────────────
  /**
   * Slot for header right-side actions (notifications, settings buttons, etc.).
   * Use `HeaderAction` for each: its label drops to the icon below `sm`, and
   * `priority='low'` ones move into a "⋯" menu while the bar does not fit.
   */
  headerActions?: React.ReactNode
  /**
   * Shows a light/dark `ThemeToggle` at the right end of the header, after
   * `headerActions`. It drives the next-themes provider mounted by
   * `AppProviders`. `'menu'` shows the Light / Dark / System menu instead
   * (`ThemeToggle mode='menu'`). Default: false.
   */
  themeToggle?: boolean | 'menu'

  // ── Command Palette ─────────────────────────────────────────────────────
  /**
   * Additional app-specific quick actions appended after the auto-generated
   * navigation items from menuConfig. Use this for logout, create-X shortcuts, etc.
   */
  commandActions?: CommandPaletteItem[]
  /** Search placeholder of the command palette. Default: localized "Type a command or search..." */
  commandPlaceholder?: I18nText
  /**
   * More of the command palette: `pinned` (ids or hrefs of the menu items in its
   * first group, "Pinned"; store them per user and pass them here) and `search`
   * (records from the server, before the screens). `navigation.onSearch`, the
   * app's own search, still replaces the whole palette.
   */
  commandPalette?: Pick<CommandPaletteProps, 'pinned' | 'search'>

  // ── Breadcrumb ──────────────────────────────────────────────────────────
  breadcrumbProps?: AdminShellBreadcrumbProps

  // ── Navigation layout (opt-in) ──────────────────────────────────────────
  /**
   * OPT-IN navigation layout. Without it the shell renders the sidebar layout
   * above, unchanged. `{ mode: 'rail', areas }`: an icon rail of areas, a
   * collapsible panel with the selected area's menu, a top bar (logo, search,
   * `headerActions`) and an optional footer; below `lg` they become a drawer.
   * In this mode the command palette lists the areas' items, `menuConfig`,
   * the breadcrumb, `session`, the user menu and `sidebarFooter` are not
   * rendered, and `can` filters the areas.
   */
  navigation?: AdminNavigation
}

// ─── Menu flattening ─────────────────────────────────────────────────────────

/**
 * Flatten a MenuItem tree into CommandPaletteItem[] for navigation.
 * Children get "<Group> > <Item>" labels; a group with its own `href` is an
 * item too. Each item carries the menu item's `shortcut` (display text, shown
 * as written) and searches its title, `description` and id.
 *
 * With an `area` (rail layout) the area is the item's group and the label is the
 * item's own title; the menu group is still searched.
 */
function flattenMenuToCommandItems(
  items: MenuItem[],
  resolveIcon: (
    icon: string | IconComponent | undefined
  ) => IconComponent | undefined,
  router: ReturnType<typeof useRouter>,
  // Resolves I18nText -> string. Passed in (never called via useText() here) so
  // this stays a plain, non-hook, recursable helper — same convention as
  // `generateBreadcrumbFromMenu`'s `t`/`text` params in navigation/Breadcrumb.tsx.
  text: ReturnType<typeof useText>,
  area?: string,
  parentTitle?: string
): CommandPaletteItem[] {
  const result: CommandPaletteItem[] = []
  const place = (title: string, parent?: string) => {
    const path = parent ? `${parent} > ${title}` : title
    return area ? { label: title, group: area, path } : { label: path, path: title }
  }

  for (const item of items) {
    // disabled entries are not navigable — keep them out of the palette
    if (item.type === 'separator' || item.isDisabled) continue

    if (item.type === 'single') {
      const single = item as SingleMenuItem
      const title = text(single.title) ?? ''
      const description = text(single.description) ?? ''
      const { path, ...labels } = place(title, parentTitle)
      result.push({
        id: single.id,
        ...labels,
        type: 'navigation',
        icon: resolveIcon(single.icon),
        href: single.href,
        shortcut: single.shortcut,
        badge: single.badge,
        badgeTone: single.badgeTone,
        keywords: [path, description, single.id].filter(Boolean),
        onSelect: () => router.push(single.href),
      })
    } else if (item.type === 'group') {
      const group = item as GroupMenuItem
      const title = text(group.title) ?? ''
      const description = text(group.description) ?? ''
      // If the group has its own href, add it as a navigable item
      if (group.href) {
        result.push({
          id: group.id,
          label: title,
          group: area,
          type: 'navigation',
          icon: resolveIcon(group.icon),
          href: group.href,
          shortcut: group.shortcut,
          badge: group.badge,
          badgeTone: group.badgeTone,
          keywords: [title, description, group.id].filter(Boolean),
          onSelect: () => router.push(group.href!),
        })
      }
      // Recurse into children
      result.push(
        ...flattenMenuToCommandItems(
          group.children,
          resolveIcon,
          router,
          text,
          area,
          title
        )
      )
    }
  }

  return result
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * AdminShell — canonical admin app shell for @telamonjs/ui
 *
 * Composes `ModernSidebar` + `CommandPalette` (Cmd+K) + `ResponsiveBreadcrumb`
 * + sticky header with optional action slot into a single, ready-to-use shell.
 *
 * Replaces hand-rolled `AdminLayout` + `CommandPaletteProvider` boilerplate in
 * consumer apps.
 *
 * @example
 * ```tsx
 * // app/admin/layout.tsx
 * 'use client'
 * import { AdminShell } from '@telamonjs/ui'
 * import { menuConfig } from '@/config/menu'
 *
 * export default function AdminLayout({ children }: { children: React.ReactNode }) {
 *   return (
 *     <AdminShell
 *       menuConfig={menuConfig}
 *       systemName="MyApp"
 *       logoUrl="/logo.png"
 *       onSignOut={() => signOut({ callbackUrl: '/sign-in' })}
 *     >
 *       {children}
 *     </AdminShell>
 *   )
 * }
 * ```
 */
export function AdminShell({
  children,
  className,
  contentClassName,
  innerClassName,
  afterContent,
  menuConfig,
  can,
  session,
  systemName,
  logoUrl,
  compactLogoUrl,
  logoClassName,
  logoHeight,
  logoMaxWidth,
  compactLogoHeight,
  compactLogoMaxWidth,
  onSignOut,
  onStopImpersonation,
  showImpersonationBanner = false,
  impersonationBannerPlacement = 'content',
  localeSwitcher = true,
  profileHref,
  sidebarFooter,
  headerActions,
  themeToggle = false,
  commandActions,
  commandPlaceholder,
  commandPalette,
  breadcrumbProps,
  navigation,
}: AdminShellProps) {
  const router = useRouter()
  const text = useText()

  // Own instance of the "back to original" state — the sidebar has its own
  // for the footer item; both call the same `onStopImpersonation`.
  const { isPending: isStoppingImpersonation, stop: stopImpersonation } =
    useStopImpersonation(onStopImpersonation, 'AdminShell')

  // ponytail: getIcon() is already an O(1) map lookup — a ref-based cache on
  // top of it added no measurable benefit and read/wrote a ref during render
  // (disallowed by react-compiler). Call it directly.
  const resolveIcon = useCallback(
    (icon: string | IconComponent | undefined): IconComponent | undefined => {
      if (!icon) return undefined
      if (typeof icon !== 'string') return icon
      return getIcon(icon)
    },
    []
  )

  // The Cmd/Ctrl+K listener lives here; the palette body (cmdk) loads on first open
  // and stays mounted afterwards so its exit animation and state are preserved.
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteMounted, setPaletteMounted] = useState(false)
  const onSearch = navigation?.onSearch
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        e.preventDefault()
        if (onSearch) return onSearch()
        setPaletteMounted(true)
        setPaletteOpen(prev => !prev)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onSearch])

  // What the user may navigate to; the breadcrumb keeps the full menu
  const providerCan = usePermissionChecker()
  const menuCan = can ?? providerCan
  const visibleMenu = useMemo(
    () => (menuCan ? filterMenuByPermission(menuConfig, menuCan) : menuConfig),
    [menuConfig, menuCan]
  )

  // Opt-in rail layout: its areas, filtered like the menu
  const areas = useMemo(
    () => navigation && visibleAreas(navigation.areas, menuCan),
    [navigation, menuCan]
  )

  // Flatten menu (or, in the rail layout, each area's items) into CommandPaletteItems
  const navigationItems = useMemo(
    () =>
      areas
        ? areas.flatMap(area =>
            flattenMenuToCommandItems(
              [...area.items, ...(area.configItems ?? [])],
              resolveIcon,
              router,
              text,
              text(area.title)
            )
          )
        : flattenMenuToCommandItems(visibleMenu, resolveIcon, router, text),
    [areas, visibleMenu, resolveIcon, router, text]
  )

  // Merge navigation items with app-provided command actions
  const allCommandItems = useMemo<CommandPaletteItem[]>(
    () => [...navigationItems, ...(commandActions ?? [])],
    [navigationItems, commandActions]
  )

  // Opt-in banner; `impersonationBannerPlacement` decides where it renders
  const banner = showImpersonationBanner && (
    <ImpersonationBanner
      isImpersonating={session?.isImpersonating}
      currentUserName={session?.user?.name}
      originalUserName={session?.originalUser?.name}
      onStop={onStopImpersonation ? () => void stopImpersonation() : undefined}
      isPending={isStoppingImpersonation}
    />
  )
  const bannerOnTop = impersonationBannerPlacement === 'top'

  // Global Cmd+K Command Palette — rendered outside the flex layout to avoid clipping
  const palette = paletteMounted && (
    <Suspense fallback={null}>
      <CommandPalette
        {...commandPalette}
        items={allCommandItems}
        placeholder={commandPlaceholder}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        enableShortcut={false}
        className='max-w-2xl'
      />
    </Suspense>
  )

  if (navigation && areas) {
    return (
      <RailShell
        navigation={navigation}
        areas={areas}
        className={className}
        contentClassName={contentClassName}
        innerClassName={innerClassName}
        afterContent={afterContent}
        systemName={systemName}
        logoUrl={logoUrl}
        compactLogoUrl={compactLogoUrl}
        logoClassName={logoClassName}
        headerActions={headerActions}
        themeToggle={themeToggle}
        banner={banner}
        bannerOnTop={bannerOnTop}
        palette={palette}
        onSearch={() => {
          setPaletteMounted(true)
          setPaletteOpen(true)
        }}
      >
        {children}
      </RailShell>
    )
  }

  const sidebarAndColumn = (
    <>
      {/* Sidebar — manages mobile drawer and desktop compact/expanded state internally */}
      <ModernSidebar
        menuConfig={visibleMenu}
        session={session}
        systemName={systemName}
        logoUrl={logoUrl}
        compactLogoUrl={compactLogoUrl}
        logoClassName={logoClassName}
        logoHeight={logoHeight}
        logoMaxWidth={logoMaxWidth}
        compactLogoHeight={compactLogoHeight}
        compactLogoMaxWidth={compactLogoMaxWidth}
        onSignOut={onSignOut}
        onStopImpersonation={onStopImpersonation}
        mobileTriggerPosition='top-left'
        showUserAvatar
        showUserRole
        localeSwitcher={localeSwitcher}
        profileHref={profileHref}
        footerContent={sidebarFooter}
      />

      {/* Main Column */}
      <div className='flex min-w-0 flex-1 flex-col overflow-hidden bg-muted/30'>
        {/* 'content' placement: above the header, outside the scrollable area */}
        {!bannerOnTop && banner}

        {/* Sticky Header */}
        <header className='sticky top-0 z-30 border-b border-border/60 bg-card/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/80'>
          <div className='flex h-16 items-center justify-between px-4 lg:px-6'>
            {/* Left: breadcrumb (offset right of the mobile sidebar trigger) */}
            <div className='flex min-w-0 flex-1 items-center pl-14 md:pl-0'>
              <ResponsiveBreadcrumb
                menuConfig={menuConfig}
                showActions={false}
                maxItems={4}
                entityName={breadcrumbProps?.entityName}
                customSegments={breadcrumbProps?.customSegments}
              />
            </div>

            {/* Right: header actions slot (+ opt-in theme toggle) */}
            {(headerActions || themeToggle) && (
              <HeaderActionsBar className='ml-2 sm:ml-4'>
                {headerActions}
                {themeToggle && <ThemeToggle mode={themeToggle === 'menu' ? 'menu' : 'toggle'} />}
              </HeaderActionsBar>
            )}
          </div>
        </header>

        {/* Scrollable content area */}
        <main
          className={cn(
            'custom-scrollbar smooth-scroll flex-1',
            'flex flex-col overflow-auto',
            contentClassName,
            className
          )}
        >
          <div
            className={cn(
              'max-w-full flex-1 min-h-0 flex flex-col',
              innerClassName
            )}
          >
            {children}
          </div>
        </main>

        {afterContent}
      </div>
    </>
  )

  return (
    // `relative`: absolutely positioned descendants (e.g. `sr-only` in tables)
    // need a positioned ancestor, or they escape the overflow and scroll the page
    <div
      className={cn(
        'relative flex h-screen overflow-hidden bg-background',
        bannerOnTop && 'flex-col'
      )}
    >
      {bannerOnTop ? (
        <>
          {banner}
          <div className='flex min-h-0 flex-1 overflow-hidden'>
            {sidebarAndColumn}
          </div>
        </>
      ) : (
        sidebarAndColumn
      )}

      {palette}
    </div>
  )
}
