'use client'

import { useRouter } from 'next/navigation'

/**
 * Navigation for `rowLinkProps`: the app router's `push`, or a full page load
 * outside one (a list rendered without the Next app router, e.g. in a test).
 *
 * @internal
 */
export function useRowNavigate(): (href: string) => void {
  let router: ReturnType<typeof useRouter> | null = null
  try {
    // useRouter throws without the app router; its context read runs on every render either way,
    // so the hook order holds (the try is what the rule sees as conditional)
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter()
  } catch {
    router = null
  }
  return router ? href => router.push(href) : href => window.location.assign(href)
}
