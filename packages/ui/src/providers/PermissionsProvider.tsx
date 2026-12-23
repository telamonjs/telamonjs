'use client'

import { createContext, useContext, useMemo, type ReactNode } from 'react'

type PermissionChecker = (permission: string) => boolean

const PermissionsContext = createContext<PermissionChecker | undefined>(
  undefined
)

/** Checkers that granted something at least once. */
const grantedOnce = new WeakSet<PermissionChecker>()

/**
 * Whether `can` has granted anything yet. One that never did may still be waiting for the
 * session: enough to hide things, not to act on a denial (rewrite a URL).
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- reads the provider's checker, tied to it as usePermissionChecker below
export const hasGranted = (can: PermissionChecker): boolean => grantedOnce.has(can)

export interface PermissionsProviderProps {
  /**
   * The session's permission checker, for everything below: every
   * `CrudConfig.permissions` operation, every action `permission` and the
   * `AdminShell` menu. A checker the config (or the shell) declares itself —
   * `permissions.can`, `actionsConfig.can`, `actionsConfig.userPermissions`,
   * `AdminShell`'s `can` — wins over this one. Without it nothing changes.
   */
  can?: PermissionChecker
  children: ReactNode
}

/**
 * Gives `@telamonjs/ui` the permission checker once, instead of injecting it
 * into every CrudConfig. Place it where the session is readable (inside the
 * app's `SessionProvider`), around the `AdminShell`.
 *
 * @example
 * ```tsx
 * 'use client'
 * const can = useCallback((perm: string) => checker.can(session.user, perm), [session])
 * <PermissionsProvider can={can}>
 *   <AdminShell menuConfig={menuConfig}>{children}</AdminShell>
 * </PermissionsProvider>
 * ```
 */
export function PermissionsProvider({ can, children }: PermissionsProviderProps) {
  const checker = useMemo(() => {
    if (!can) return undefined
    const checked: PermissionChecker = permission => {
      const granted = can(permission)
      if (granted) grantedOnce.add(checked)
      return granted
    }
    return checked
  }, [can])
  return (
    <PermissionsContext.Provider value={checker}>
      {children}
    </PermissionsContext.Provider>
  )
}

/**
 * The `PermissionsProvider` checker, or `undefined` outside one.
 *
 * @internal
 */
// eslint-disable-next-line react-refresh/only-export-components -- provider + its reader hook, tied together on purpose (same as RecordRefreshContext)
export function usePermissionChecker(): PermissionChecker | undefined {
  return useContext(PermissionsContext)
}
