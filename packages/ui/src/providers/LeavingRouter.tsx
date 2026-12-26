'use client'

import { useContext, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import { appUrl, setLeaving, trackLeaving } from '../hooks/address'
import { leave, watchBack } from '../hooks/leave-guard'

/**
 * The `useRouter()` of everything below also tells the library when it goes to another page: a form
 * with unsaved changes may ask first (`leave`), and a late write of the address must not cancel that
 * navigation. The context, not the router itself: Next 16 copies the methods into each
 * `useRouter()`, so a patched one would be missed. Outside the App Router (tests, Storybook) it does
 * nothing.
 * @internal
 */
export function LeavingRouter({ children }: { children: ReactNode }) {
  const router = useContext(AppRouterContext)
  // From the first load, so that it comes before Next's own listener
  useEffect(watchBack, [])
  useEffect(trackLeaving, [])
  // The page arrived. The context and not `usePathname`, which may suspend the whole app on the server
  const pathname = useContext(PathnameContext)
  useLayoutEffect(() => setLeaving(), [pathname])
  const value = useMemo(() => {
    if (!router) return null
    const go =
      (method: 'push' | 'replace'): typeof router.push =>
      (href, options) => {
        const to = appUrl(href)
        leave(to, () => {
          setLeaving(to.pathname)
          router[method](href, options)
        })
      }
    return { ...router, push: go('push'), replace: go('replace') }
  }, [router])
  return <AppRouterContext.Provider value={value}>{children}</AppRouterContext.Provider>
}
