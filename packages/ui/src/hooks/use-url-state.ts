'use client'

import { useCallback, useMemo } from 'react'
import { useUrlSync } from './useUrlSync'

export interface UseUrlStateOptions<T> {
  /** Reads the URL value. `null`/`undefined` (or a throw) means invalid: the default is used. */
  parse: (raw: string) => T | null | undefined
  /** Writes the value to the URL. Default: `String(value)`. */
  serialize?: (value: T) => string
  /** The value when the param is absent or invalid; never written to the URL. */
  default: T
  /** `'replace'` (default): no history entry per change. `'push'`: Back undoes it. */
  history?: 'replace' | 'push'
}

/**
 * One piece of page state kept in a URL query param, for toolbars outside a
 * `ListPage` (a map's layer, a feed's period): a reload or a shared link keeps
 * it. Several setters in the same tick compose instead of overwriting each other.
 *
 * ```ts
 * const [layer, setLayer] = useUrlState('layer', {
 *   parse: v => (['traffic', 'satellite'].includes(v) ? v : null),
 *   default: 'traffic',
 * })
 * ```
 */
export function useUrlState<T>(
  param: string,
  { parse, serialize = String, default: fallback, history = 'replace' }: UseUrlStateOptions<T>
): [T, (next: T | ((previous: T) => T)) => void] {
  const { getParam, setParam } = useUrlSync()
  const raw = getParam(param)
  const value = useMemo(() => {
    if (raw === null) return fallback
    try {
      return parse(raw) ?? fallback
    } catch {
      return fallback
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- parse/fallback are usually inline; the URL value drives it
  }, [raw])
  const setValue = useCallback(
    (next: T | ((previous: T) => T)) => {
      const resolved = typeof next === 'function' ? (next as (previous: T) => T)(value) : next
      const text = serialize(resolved)
      setParam(param, text === serialize(fallback) ? null : text, { replace: history === 'replace' })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- serialize/fallback are usually inline
    [param, value, setParam, history]
  )
  return [value, setValue]
}
