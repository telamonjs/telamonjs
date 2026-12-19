'use client'

import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { useCallback } from 'react'

/**
 * The last query a `useUrlSync` asked for, and the `searchParams` snapshot it
 * saw then: until `searchParams` changes, that write is still in flight, and
 * the next write (from any component, in the same tick) builds on it instead
 * of on the stale snapshot, so two setters do not overwrite each other.
 * Module-level: every hook instance reads the same snapshot object.
 */
let pending: { from: URLSearchParams; query: string } | null = null

/**
 * Hook to sync state with URL query params
 * Useful for persistent pagination, filters, and sorting
 */
export function useUrlSync() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  // The query of the last write still in flight (see `pending` above)
  const base = useCallback(
    () => new URLSearchParams(pending?.from === searchParams ? pending.query : searchParams.toString()),
    [searchParams]
  )

  /**
   * Navigates to `params`, or does nothing when the query would not change.
   * A same-URL navigation still updates `searchParams`, which re-renders the
   * caller; an effect that writes the URL on render would then loop forever.
   * "Would not change" counts a request still in flight: a write back to the
   * current URL right after another write must still go out, or the earlier
   * one wins.
   */
  const navigate = useCallback(
    (params: URLSearchParams, options?: { replace?: boolean }) => {
      const query = params.toString()
      const current = pending?.from === searchParams ? pending.query : searchParams.toString()
      if (query === current) return
      pending = { from: searchParams, query }
      const newUrl = query ? `${pathname}?${query}` : pathname
      if (options?.replace) {
        router.replace(newUrl, { scroll: false })
      } else {
        router.push(newUrl, { scroll: false })
      }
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
   * @param options.replace - uses router.replace instead of push (does not
   * create a history entry — useful for dialog state).
   */
  const setParam = useCallback(
    (
      key: string,
      value: string | number | null | undefined,
      options?: { replace?: boolean }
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
   * @param options.replace - uses router.replace instead of push (does not
   * create a history entry). Useful for writing several keys in a single
   * navigation — e.g. the view→edit handoff that removes `?view` and sets
   * `?edit` in one go, with no stale intermediate snapshots.
   */
  const setParams = useCallback(
    (
      updates: Record<string, string | number | null | undefined>,
      options?: { replace?: boolean }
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
    (key: string) => {
      const params = base()
      params.delete(key)
      navigate(params)
    },
    [base, navigate]
  )

  /**
   * Remove all query params
   */
  const clearAllParams = useCallback(() => {
    navigate(new URLSearchParams())
  }, [navigate])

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
