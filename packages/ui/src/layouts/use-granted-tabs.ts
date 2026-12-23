import { useEffect } from 'react'
import { actionGranted } from '../components/data/action-access'
import { REPLACE_TAB } from '../hooks/useTabUrlSync'
import { hasGranted, usePermissionChecker } from '../providers/PermissionsProvider'
import type { TabItem } from './content-tabs'

/**
 * The tabs whose `permission` the `PermissionsProvider` grants (all of them outside one, as the
 * menu does), and whether a value (a URL, a default) names one it denies: that one must not open.
 */
export function useGrantedTabs<T extends TabItem>(all: T[]): {
  tabs: T[]
  isDenied: (value: string | null | undefined) => boolean
} {
  const can = usePermissionChecker()
  const granted = (tab: T) => actionGranted(tab.permission, undefined, undefined, can)
  return {
    tabs: all.filter(granted),
    isDenied: value => all.some(tab => tab.value === value && !granted(tab)),
  }
}

/**
 * A denied `value` read from the URL leaves the URL for the tab `shown` (`null`: the launcher).
 * Only when `onValueChange` is `useTabUrlSync`'s own `setTab`: any other owner keeps its value.
 */
export function useReplaceDeniedTab(
  denied: boolean,
  shown: string | null | undefined,
  onValueChange: (((value: string) => void) & { [REPLACE_TAB]?: (value: string | null) => void }) | undefined
): void {
  const can = usePermissionChecker()
  // No deps: `can` starts granting without a new identity. Repeating it is a no-op.
  useEffect(() => {
    if (denied && shown !== undefined && can && hasGranted(can)) onValueChange?.[REPLACE_TAB]?.(shown)
  })
}
