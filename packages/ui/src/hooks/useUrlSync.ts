'use client'

import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { useCallback, useLayoutEffect } from 'react'
import { isLeaving, nextFollowsHistory, trackLeaving, writeAddress } from './address'
import { leave } from './leave-guard'

export interface UrlWriteOptions {
  /** No history entry of its own (Back does not undo it). Default: `false`. */
  replace?: boolean
  /**
   * Writes the address without a navigation: at once, with no request, and `useSearchParams` follows.
   * A Server Component that reads the param from `searchParams` renders again only on the next load,
   * so leave it out for a param the server reads. Default: `false` (the router).
   */
  shallow?: boolean
}

/**
 * Writes whose `searchParams` have not arrived yet, oldest first (`router`: a
 * navigation, so the address has not changed either). The next write (from any component) builds on the last one instead of
 * on the stale snapshot, so two writes, or a write and a tab change, do not
 * undo each other. Module-level: every hook instance reads the same URL.
 */
let inFlight: { query: string; push: boolean; router: boolean }[] = []

/** The last committed snapshot, and the address bar at that moment */
let landed: {
  query: string
  pathname: string
  locationPathname: string
  locationSearch: string
} | null = null

/** Mounted hooks: with none left, a navigation that never landed is forgotten */
let instances = 0
let stopTracking = () => {}

/** Compared by content: Next hands each component its own `searchParams` object */
function land(query: string, pathname: string) {
  if (landed?.query === query && landed.pathname === pathname) return
  landed = {
    query,
    pathname,
    locationPathname: window.location.pathname,
    locationSearch: window.location.search,
  }
  // One of ours: the later ones are still coming. Anything else (Back, a link)
  // replaced them all.
  const at = inFlight.map(w => w.query).lastIndexOf(query)
  inFlight = at < 0 ? [] : inFlight.slice(at + 1)
}

/** The query the URL has, or is about to have */
function currentQuery(searchParams: URLSearchParams): string {
  // `window.history.pushState` and Back move the address bar before the
  // snapshot, and Next drops the navigation that was in flight
  if (landed && landed.locationSearch !== window.location.search) {
    landed.locationSearch = window.location.search
    const query = new URLSearchParams(window.location.search).toString()
    inFlight = [{ query, push: false, router: false }]
  }
  return inFlight.at(-1)?.query ?? landed?.query ?? searchParams.toString()
}

/**
 * Hook to sync state with URL query params
 * Useful for persistent pagination, filters, and sorting
 */
export function useUrlSync() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  // Layout effects: they run before any effect of the page that writes the URL
  useLayoutEffect(() => {
    if (instances++ === 0) {
      landed = null
      stopTracking = trackLeaving()
    }
    return () => {
      if (--instances > 0) return
      inFlight = []
      stopTracking()
    }
  }, [])
  useLayoutEffect(() => land(searchParams.toString(), pathname), [searchParams, pathname])

  const base = useCallback(() => new URLSearchParams(currentQuery(searchParams)), [searchParams])

  /**
   * Navigates to `params`, or does nothing when the query would not change.
   * A same-URL navigation still updates `searchParams`, which re-renders the
   * caller; an effect that writes the URL on render would then loop forever.
   * "Would not change" counts a request still in flight: a write back to the
   * current URL right after another write must still go out, or the earlier
   * one wins.
   *
   * A late call (a timer, an awaited handler) from a page the user already
   * left does nothing: it would bring them back.
   */
  const navigate = useCallback(
    (params: URLSearchParams, options?: UrlWriteOptions) => {
      if (
        landed &&
        (landed.pathname !== pathname || landed.locationPathname !== window.location.pathname)
      )
        return
      const query = params.toString()
      if (query === currentQuery(searchParams)) return
      const url = new URL(window.location.href)
      url.search = query
      leave(url, () => {
        // On the way to another page the router would cancel that: only the address is written, and
        // what was in flight is off already
        const quiet = !!options?.replace && isLeaving()
        // Next drops a navigation in flight when the address changes, by the router
        // or not: this write already carries its params, so it goes the same way.
        const shallow =
          quiet ||
          (options?.shallow &&
            nextFollowsHistory() &&
            !inFlight.some(w => w.router))
        // If that one was a push (a tab), this one has to add its history entry, or Back skips it.
        const push = !options?.replace || (!quiet && inFlight.some(w => w.push))
        // Back to the committed URL: nothing will land, only what was in flight is off
        inFlight =
          query === (landed?.query ?? searchParams.toString())
            ? []
            : [...inFlight, { query, push: push && !shallow, router: !shallow }]
        if (shallow) {
          writeAddress(url, { push })
          if (landed) landed.locationSearch = window.location.search
          return
        }
        const newUrl = query ? `${pathname}?${query}` : pathname
        if (!push) {
          router.replace(newUrl, { scroll: false })
        } else {
          router.push(newUrl, { scroll: false })
        }
      })
    },
    [searchParams, pathname, router]
  )

  /**
   * Get the value of a query param
   */
  const getParam = useCallback(
    (key: string): string | null => {
      return searchParams.get(key)
    },
    [searchParams]
  )

  /**
   * Get the numeric value of a query param
   */
  const getNumberParam = useCallback(
    (key: string, defaultValue?: number): number | undefined => {
      const value = searchParams.get(key)
      if (!value) return defaultValue
      const parsed = parseInt(value, 10)
      return isNaN(parsed) ? defaultValue : parsed
    },
    [searchParams]
  )

  /**
   * Check whether a query param exists
   */
  const hasParam = useCallback(
    (key: string): boolean => {
      return searchParams.has(key)
    },
    [searchParams]
  )

  /**
   * Update a single query param
   *
   * @param options.replace - no history entry (useful for dialog state).
   * @param options.shallow - no navigation, see {@link UrlWriteOptions}.
   */
  const setParam = useCallback(
    (
      key: string,
      value: string | number | null | undefined,
      options?: UrlWriteOptions
    ) => {
      const params = base()

      if (value === null || value === undefined || value === '') {
        params.delete(key)
      } else {
        params.set(key, String(value))
      }

      navigate(params, options)
    },
    [base, navigate]
  )

  /**
   * Update multiple query params at once (atomic mutation).
   *
   * Useful for writing several keys in one go — e.g. the view→edit handoff that
   * removes `?view` and sets `?edit`, with no stale intermediate snapshots.
   *
   * @param options.replace - no history entry.
   * @param options.shallow - no navigation, see {@link UrlWriteOptions}.
   */
  const setParams = useCallback(
    (
      updates: Record<string, string | number | null | undefined>,
      options?: UrlWriteOptions
    ) => {
      const params = base()

      Object.entries(updates).forEach(([key, value]) => {
        if (value === null || value === undefined || value === '') {
          params.delete(key)
        } else {
          params.set(key, String(value))
        }
      })

      navigate(params, options)
    },
    [base, navigate]
  )

  /**
   * Remove a query param
   */
  const clearParam = useCallback(
    (key: string, options?: UrlWriteOptions) => {
      const params = base()
      params.delete(key)
      navigate(params, options)
    },
    [base, navigate]
  )

  /**
   * Remove all query params
   */
  // The first signature keeps `onClick={clearAllParams}` valid
  const clearAllParams: { (): void; (options?: UrlWriteOptions): void } = useCallback(
    (options?: UrlWriteOptions) => navigate(new URLSearchParams(), options),
    [navigate]
  )

  /**
   * Get all query params as an object
   */
  const getAllParams = useCallback((): Record<string, string> => {
    const params: Record<string, string> = {}
    searchParams.forEach((value, key) => {
      params[key] = value
    })
    return params
  }, [searchParams])

  return {
    getParam,
    getNumberParam,
    hasParam,
    setParam,
    setParams,
    clearParam,
    clearAllParams,
    getAllParams,
  }
}
