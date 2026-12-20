'use client'

import { createContext, useContext, type ReactNode } from 'react'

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
   * the `ViewDialog`/`ViewPortalDialog` prop) replaces this default; `null` hides it.
   */
  headerActions?: HeaderActionsDefault
  children: ReactNode
}

const DialogDefaultsContext = createContext<HeaderActionsDefault | undefined>(undefined)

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
export function DialogDefaultsProvider({ headerActions, children }: DialogDefaultsProviderProps) {
  return (
    <DialogDefaultsContext.Provider value={headerActions}>
      {children}
    </DialogDefaultsContext.Provider>
  )
}

/** A dialog's own header actions, same shape as `DialogHeaderConfig.actions`. */
export type HeaderActionsOverride<T> = ReactNode | ((item: T | null) => ReactNode)

/**
 * Returns `resolve(override, ctx)`: the dialog's own `actions` when set
 * (`null` included), else the `DialogDefaultsProvider` default.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- provider + its reader hook, tied together on purpose (same as PermissionsProvider)
export function useHeaderActionsResolver() {
  const fallback = useContext(DialogDefaultsContext)
  return <T,>(
    override: HeaderActionsOverride<T> | undefined,
    ctx: DialogHeaderActionsContext
  ): ReactNode => {
    if (override === undefined) return fallback?.(ctx)
    return typeof override === 'function' ? override(ctx.item as T | null) : override
  }
}
