'use client'

import { useEffect, useMemo } from 'react'
import { holdTabParam } from './leave-guard'
import { useUrlSync } from './useUrlSync'

/** The URL value of the no-tab stage when `allowNone` and `defaultTab` are both set. */
const NONE_TOKEN = 'all'

/**
 * Carried by `setTab`: writes the tab over the one in the URL (history replace), and nothing when
 * the URL names none. How a tab strip that received `setTab` as its `onValueChange` drops a
 * `?tab=` the user may not see. Internal: not exported from the barrel.
 */
export const REPLACE_TAB = Symbol('replaceTab')

export interface UseTabUrlSyncOptions {
  /**
   * Valid tab values, in order. The first entry is the fallback when the URL has
   * no (valid) tab param. Pass the values of the *visible* tabs so a stale/hidden
   * `?tab` falls back gracefully (e.g. `visibleDefs.map(d => d.value)`).
   */
  tabs: readonly string[]
  /** Override the fallback used when the URL has no valid tab. Default: `tabs[0]`. */
  defaultTab?: string
  /** Query param name. Default `'tab'`. */
  paramKey?: string
  /**
   * `'push'` (default) creates a browser history entry on tab change, so the Back
   * button returns to the previous tab. `'replace'` keeps the URL in sync without
   * a history entry.
   */
  history?: 'push' | 'replace'
}

/**
 * Same options, plus a "no tab active" stage (`null`, e.g. `ContentPortal`'s
 * grid launcher).
 *
 * Without `defaultTab`, a missing/invalid URL tab resolves to `null` and
 * `setTab(null)` removes the param. With `defaultTab`, a missing/invalid URL
 * tab resolves to `defaultTab` (or `null` when it is not in `tabs`), and the
 * no-tab stage is written as `?<paramKey>=all`, so `all` is reserved: never
 * use it as a tab value.
 */
export interface UseTabUrlSyncOptionsAllowNone extends UseTabUrlSyncOptions {
  allowNone: true
}

export interface UseTabUrlSyncResult {
  /** The active tab value (URL is the single source of truth). */
  activeTab: string | undefined
  /**
   * Set the active tab — writes `?<paramKey>=<value>`, merging other params.
   * No-op when the URL already has that value.
   */
  setTab: (value: string) => void
}

export interface UseTabUrlSyncNoneResult {
  /** The active tab value, or `null` when the URL has no valid tab. */
  activeTab: string | null
  /**
   * Set the active tab, or `null` for the no-tab stage: removes the param, or
   * writes `?<paramKey>=all` when a `defaultTab` is set.
   */
  setTab: (value: string | null) => void
}

/**
 * useTabUrlSync - URL-driven tab state with deep-link + history (shared)
 *
 * Encapsulates the "read `?tab` / write `?tab`" pattern that tab dashboards
 * (ShellPage + AdminTabs) hand-rolled with `URLSearchParams` + `router.replace`.
 * The URL is the single source of truth: deep-linking to `?tab=x` selects that
 * tab on load, and changing tabs is a `router.push` by default — so the browser
 * Back button returns to the previous tab. Other query params (`?view`, filters)
 * are preserved (merge), so it composes with the dialog deep-linking.
 *
 * @example
 * ```tsx
 * const { activeTab, setTab } = useTabUrlSync({ tabs: visibleDefs.map(d => d.value) })
 * <AdminTabs tabs={tabs} value={activeTab} onValueChange={setTab} />
 * ```
 *
 * With `allowNone: true`, a missing/invalid URL tab resolves to `null`
 * instead of falling back to `tabs[0]` — models a "grid launcher" stage
 * (e.g. `ContentPortal`) that has no tab selected yet, so a portal-driven
 * page doesn't need to drop to raw `useUrlSync`:
 * ```tsx
 * const { activeTab, setTab } = useTabUrlSync({ tabs: sectionValues, allowNone: true })
 * <ContentPortal tabs={tabs} value={activeTab} onValueChange={setTab} />
 * ```
 *
 * Add `defaultTab` to open on a section instead, the launcher still reachable
 * (`?tab=all`): `useTabUrlSync({ tabs, allowNone: true, defaultTab: 'data' })`.
 */
export function useTabUrlSync(
  options: UseTabUrlSyncOptionsAllowNone
): UseTabUrlSyncNoneResult
// eslint-disable-next-line no-redeclare -- TS overload signature, not a real redeclare (no @typescript-eslint/no-redeclare configured to tell them apart)
export function useTabUrlSync(
  options: UseTabUrlSyncOptions
): UseTabUrlSyncResult
// eslint-disable-next-line no-redeclare -- TS overload implementation, not a real redeclare
export function useTabUrlSync({
  tabs,
  defaultTab,
  paramKey = 'tab',
  history = 'push',
  allowNone,
}: UseTabUrlSyncOptions & {
  allowNone?: boolean
}): UseTabUrlSyncResult | UseTabUrlSyncNoneResult {
  const { getParam, setParam } = useUrlSync()
  useEffect(() => holdTabParam(paramKey), [paramKey])

  // allowNone + defaultTab: the no-tab stage needs its own URL value, since a
  // missing param now means the default tab
  const noneToken = allowNone && defaultTab !== undefined ? NONE_TOKEN : null
  const urlTab = getParam(paramKey)
  const isNone = noneToken !== null && urlTab === noneToken
  const isValid = urlTab !== null && !isNone && tabs.includes(urlTab)
  // the fallback for a missing/invalid tab; with allowNone, only a visible defaultTab
  const fallback = allowNone
    ? defaultTab !== undefined && tabs.includes(defaultTab)
      ? defaultTab
      : null
    : (defaultTab ?? tabs[0])
  const activeTab = isValid ? urlTab : isNone ? null : fallback

  const setTab = useMemo(
    () =>
      Object.assign(
        (value: string | null) => {
          const next = value ?? noneToken
          // Re-selecting the tab already in the URL is a no-op (no history entry,
          // no navigation that could race a dialog's ?view/?edit). An implicit
          // default (no param yet) still gets written.
          if (getParam(paramKey) === next) return
          setParam(paramKey, next, { replace: history === 'replace' })
        },
        {
          [REPLACE_TAB]: (value: string | null) => {
            if (getParam(paramKey) !== null) setParam(paramKey, value ?? noneToken, { replace: true })
          },
        }
      ),
    [getParam, setParam, paramKey, history, noneToken]
  )

  return { activeTab, setTab }
}
