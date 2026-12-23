import { actionGranted } from '../components/data/action-access'
import { usePermissionChecker } from '../providers/PermissionsProvider'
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
