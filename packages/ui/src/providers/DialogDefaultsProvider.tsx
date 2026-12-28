'use client'

import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { HeaderStatsConfig } from '../types/dialog-header'

/** What a dialog header knows when it asks for the default header actions. */
export interface DialogHeaderActionsContext {
  /** The dialog asking: a view, edit or create dialog, a `ViewPortalDialog`, or a `DialogFrame`/`SplitDialogFrame` */
  mode: 'view' | 'edit' | 'create' | 'portal' | 'frame'
  /** The title the header shows (`''` while a function title waits for its record) */
  title: string
  /** The record, `null` in a create dialog, a frame, and while the record loads */
  item: unknown
  /**
   * The dialog's `helpKey` (the prop, else `DialogHeaderConfig.helpKey`): an
   * app-defined id of the help topic for this dialog. `undefined` when not set.
   */
  helpKey?: string
}

type HeaderActionsDefault = (ctx: DialogHeaderActionsContext) => ReactNode

export interface DialogDefaultsProviderProps {
  /**
   * Extra controls at the right of every library dialog header (e.g. a help
   * button): the CrudConfig view/edit/create dialogs, `ViewDialog`,
   * `EditDialog`, `CreateDialog`, `ViewPortalDialog`, `DialogFrame`,
   * `SplitDialogFrame` and any `DialogHeaderContent`. A dialog's own `actions` (`DialogHeaderConfig.actions`,
   * the `ViewDialog`/`ViewPortalDialog` prop) replaces this default (see `headerActionsMode`); `null` hides it.
   */
  headerActions?: HeaderActionsDefault
  /**
   * What a dialog's own `actions` do to `headerActions`: `'replace'` it (default), or
   * `'append'`: the dialog's own controls, then the default ones. `actions: null` hides
   * the default either way. A nested provider without it keeps the outer provider's mode.
   */
  headerActionsMode?: 'replace' | 'append'
  /**
   * `false`: the forms of the library (create, edit, a section of the portal view, a form on a
   * page) show Cancel and the submit button without their icons. A dialog's own `buttonIcons`
   * wins; a nested provider without it keeps the outer one's.
   * @default true
   */
  buttonIcons?: boolean
  /**
   * `'tinted'`: every confirmation (`ConfirmActionDialog`, `confirmDialog` of the actions, the
   * library's own) opens with a tinted header, its icon by `variant` and a trash can for the
   * library's deletions. A confirmation's own `icon` wins, and `icon: null` keeps it plain. A
   * nested provider without it keeps the outer one's.
   * @default 'plain'
   */
  confirmHeader?: 'plain' | 'tinted'
  /**
   * `true`: every `boolean` field of the library's forms shows as a bordered row, label and
   * description at the left, switch at the right. A field's own `boxed` wins; a nested provider
   * without it keeps the outer one's.
   * @default false
   */
  boxedSwitches?: boolean
  /**
   * `'plain'`: the icon of every rich dialog header without its filled circle. A header's own
   * `iconStyle` wins; a nested provider without it keeps the outer one's.
   * @default 'circle'
   */
  headerIconStyle?: 'circle' | 'plain'
  /**
   * `'below'`: the stats of every rich dialog header on a line under the title; `'chips'`: small
   * badges under the subtitle. A header's own `stats.position` wins; a nested provider without it
   * keeps the outer one's.
   * @default 'beside'
   */
  headerStatsPosition?: NonNullable<HeaderStatsConfig['position']>
  /**
   * "Close" in the footer of every view dialog (`ViewDialog`, `ViewPortalDialog`). `true`: always,
   * even with nothing to edit or delete, on a phone too; `'desktop'`: the same, but on a phone only
   * the close button of the header; `false`: on a desktop, beside Edit and Delete, and no footer
   * without them. A dialog's own `footerClose` wins; a nested provider without it keeps the outer one's.
   * @default false
   */
  footerClose?: boolean | 'desktop'
  /**
   * `'underline'`: the tabs of every form of the library with `useTabs` (create, edit, `AdminForm` on
   * a page) with a line under the active one, as in `ContentTabs`. A form's own `tabsVariant` wins; a
   * nested provider without it keeps the outer one's.
   * @default 'default'
   */
  formTabsVariant?: 'default' | 'underline'
  /**
   * `false`: the footer of those forms with only Cancel and the submit button, without Previous,
   * Next and the dots. A form's own `tabsNavigation` wins; a nested provider without it keeps the
   * outer one's.
   * @default true
   */
  formTabsNavigation?: boolean
  children: ReactNode
}

interface FormTabs {
  variant: 'default' | 'underline'
  navigation: boolean
}

interface HeaderLook {
  iconStyle: 'circle' | 'plain'
  statsPosition: NonNullable<HeaderStatsConfig['position']>
}

interface DialogDefaults {
  headerActions?: HeaderActionsDefault
  mode: 'replace' | 'append'
  buttonIcons: boolean
  confirmHeader: 'plain' | 'tinted'
  boxedSwitches: boolean
  headerLook: HeaderLook
  footerClose: boolean | 'desktop'
  formTabs: FormTabs
}

const DialogDefaultsContext = createContext<DialogDefaults>({
  mode: 'replace',
  buttonIcons: true,
  confirmHeader: 'plain',
  boxedSwitches: false,
  headerLook: { iconStyle: 'circle', statsPosition: 'beside' },
  footerClose: false,
  formTabs: { variant: 'default', navigation: true },
})

/**
 * App-wide defaults for the library dialogs. Without it nothing changes.
 * Nest another one around a page to change the default there (e.g. a help
 * topic per module).
 *
 * @example
 * ```tsx
 * 'use client'
 * <DialogDefaultsProvider headerActions={({ helpKey }) => helpKey && <HelpButton topic={helpKey} />}>
 *   <AdminShell menuConfig={menuConfig}>{children}</AdminShell>
 * </DialogDefaultsProvider>
 * ```
 */
export function DialogDefaultsProvider({
  headerActions,
  headerActionsMode,
  buttonIcons,
  confirmHeader,
  boxedSwitches,
  headerIconStyle,
  headerStatsPosition,
  footerClose,
  formTabsVariant,
  formTabsNavigation,
  children,
}: DialogDefaultsProviderProps) {
  const outer = useContext(DialogDefaultsContext)
  const mode = headerActionsMode ?? outer.mode
  const icons = buttonIcons ?? outer.buttonIcons
  const confirm = confirmHeader ?? outer.confirmHeader
  const boxed = boxedSwitches ?? outer.boxedSwitches
  const iconStyle = headerIconStyle ?? outer.headerLook.iconStyle
  const statsPosition = headerStatsPosition ?? outer.headerLook.statsPosition
  const close = footerClose ?? outer.footerClose
  const tabsVariant = formTabsVariant ?? outer.formTabs.variant
  const tabsNavigation = formTabsNavigation ?? outer.formTabs.navigation
  const value = useMemo(
    () => ({
      headerActions,
      mode,
      buttonIcons: icons,
      confirmHeader: confirm,
      boxedSwitches: boxed,
      headerLook: { iconStyle, statsPosition },
      footerClose: close,
      formTabs: { variant: tabsVariant, navigation: tabsNavigation },
    }),
    [headerActions, mode, icons, confirm, boxed, iconStyle, statsPosition, close, tabsVariant, tabsNavigation]
  )
  return (
    <DialogDefaultsContext.Provider value={value}>
      {children}
    </DialogDefaultsContext.Provider>
  )
}

/**
 * Whether the buttons of a form show their icons: its own `buttonIcons`, else the app's.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useHeaderActionsResolver
export function useButtonIcons(own: boolean | undefined): boolean {
  const { buttonIcons } = useContext(DialogDefaultsContext)
  return own ?? buttonIcons
}

/**
 * Whether the app gives every confirmation the tinted header.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useHeaderActionsResolver
export function useTintedConfirm(): boolean {
  return useContext(DialogDefaultsContext).confirmHeader === 'tinted'
}

/**
 * Whether the app shows every `boolean` field in a box.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useHeaderActionsResolver
export function useBoxedSwitches(): boolean {
  return useContext(DialogDefaultsContext).boxedSwitches
}

/**
 * Whether the footer of a view dialog always has "Close": its own `footerClose`, else the app's.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useHeaderActionsResolver
export function useFooterClose(own: boolean | 'desktop' | undefined): boolean | 'desktop' {
  const { footerClose } = useContext(DialogDefaultsContext)
  return own ?? footerClose
}

/**
 * How the app shows the tabs of a form.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useHeaderActionsResolver
export function useFormTabs(): FormTabs {
  return useContext(DialogDefaultsContext).formTabs
}

/**
 * How the app shows the rich dialog headers.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useHeaderActionsResolver
export function useHeaderLook(): HeaderLook {
  return useContext(DialogDefaultsContext).headerLook
}

/** A dialog's own header actions, same shape as `DialogHeaderConfig.actions`. */
export type HeaderActionsOverride<T> = ReactNode | ((item: T | null) => ReactNode)

const RESOLVED = Symbol('resolved header actions')

/**
 * Marks header actions that already went through the resolver, for a dialog that renders
 * another one (`ViewPortalDialog` over `ViewDialog`): the inner one takes them as they are.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- same as useHeaderActionsResolver
export const resolvedHeaderActions = <T,>(render: (item: T | null) => ReactNode) =>
  Object.assign(render, { [RESOLVED]: true })

const rendersNothing = (node: ReactNode) => node == null || typeof node === 'boolean' || node === ''

/**
 * Returns `resolve(override, ctx)`: the dialog's own `actions` when set
 * (`null` included), else the `DialogDefaultsProvider` default; both under
 * `headerActionsMode='append'`.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- provider + its reader hook, tied together on purpose (same as PermissionsProvider)
export function useHeaderActionsResolver() {
  const { headerActions: fallback, mode } = useContext(DialogDefaultsContext)
  return <T,>(
    override: HeaderActionsOverride<T> | undefined,
    ctx: DialogHeaderActionsContext
  ): ReactNode => {
    if (override === undefined) return fallback?.(ctx)
    const own = typeof override === 'function' ? override(ctx.item as T | null) : override
    if (mode === 'replace' || override === null) return own
    if (typeof override === 'function' && RESOLVED in override) return own
    const extra = fallback?.(ctx)
    if (rendersNothing(extra)) return own
    if (rendersNothing(own)) return extra
    return <>{own}{extra}</>
  }
}
