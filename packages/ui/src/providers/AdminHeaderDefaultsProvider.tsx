'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { I18nText } from '../i18n/msg'

/** What an `AdminHeader` knows when it asks for the default title addon. */
export interface AdminHeaderTitleAddonContext {
  /** The header's title, resolved to text */
  title: string
  /** The header's `density` */
  density: 'default' | 'compact'
  /**
   * True for a header that is not the page's own: inside a section
   * (`SectionProvider`, an `AdminTabs`/`AdminPortal` tab) or in the `header`
   * of an `embedded` `ListPage`. Only asked with `includeNested`.
   */
  nested: boolean
}

type TitleAddonDefault = (ctx: AdminHeaderTitleAddonContext) => ReactNode

export interface AdminHeaderDefaultsProviderProps {
  /**
   * Rendered right after the title of every page-level `AdminHeader` (and
   * `DetailHeader`), before its `badges`: e.g. a "pin this page" control. A
   * header's own `titleAddon` replaces it; `titleAddon={null}` hides it there.
   */
  titleAddon?: TitleAddonDefault
  /**
   * The `eyebrow` of every page-level `AdminHeader` (and `DetailHeader`): the area the
   * page sits in, e.g. read from the route. A header's own `eyebrow` replaces it;
   * `eyebrow={null}` hides it there. A nested header never repeats it.
   */
  eyebrow?: I18nText | null
  /**
   * Also ask `titleAddon` for nested headers (`ctx.nested` is then `true`). Default
   * `false`: a page never shows the addon twice.
   */
  includeNested?: boolean
  children: ReactNode
}

interface AdminHeaderDefaults {
  titleAddon?: TitleAddonDefault
  eyebrow?: I18nText | null
  includeNested: boolean
}

const AdminHeaderDefaultsContext = createContext<AdminHeaderDefaults>({ includeNested: false })

/**
 * App-wide defaults for `AdminHeader`. Without it nothing changes. Nest
 * another one around a page to change the default there.
 *
 * @example
 * ```tsx
 * 'use client'
 * <AdminHeaderDefaultsProvider titleAddon={({ title }) => <PinPageButton label={title} />}>
 *   <AdminShell menuConfig={menuConfig}>{children}</AdminShell>
 * </AdminHeaderDefaultsProvider>
 * ```
 */
export function AdminHeaderDefaultsProvider({
  titleAddon,
  eyebrow,
  includeNested = false,
  children,
}: AdminHeaderDefaultsProviderProps) {
  return (
    <AdminHeaderDefaultsContext.Provider value={{ titleAddon, eyebrow, includeNested }}>
      {children}
    </AdminHeaderDefaultsContext.Provider>
  )
}

/**
 * The title addon a header shows: its own `titleAddon` when set (`null`
 * included), else the provider default (page-level headers only, unless
 * `includeNested`).
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- provider + its reader hook, tied together on purpose (same as DialogDefaultsProvider)
export function useTitleAddon(
  own: ReactNode | undefined,
  ctx: AdminHeaderTitleAddonContext
): ReactNode {
  const { titleAddon, includeNested } = useContext(AdminHeaderDefaultsContext)
  if (own !== undefined) return own
  if (ctx.nested && !includeNested) return null
  return titleAddon?.(ctx) ?? null
}

/**
 * The eyebrow a header shows: its own when set (`null` included), else the
 * provider default (page-level headers only).
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useTitleAddon
export function useEyebrow(own: I18nText | null | undefined, nested: boolean): I18nText | null | undefined {
  const { eyebrow } = useContext(AdminHeaderDefaultsContext)
  if (own !== undefined) return own
  return nested ? null : eyebrow
}
