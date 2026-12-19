'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

/**
 * The real link of a row that opens a page (`rowLinkProps`), visible to
 * screen readers only: the row itself is the pointer and keyboard target.
 */
export function RowLinkAnchor({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} tabIndex={-1} className='sr-only'>
      {label}
    </Link>
  )
}

/**
 * Navigation for `rowLinkProps`: the app router's `push`, or a full page load
 * outside one (a list rendered without the Next app router, e.g. in a test).
 *
 * @internal
 */
export function useRowNavigate(): (href: string) => void {
  let router: ReturnType<typeof useRouter> | null = null
  try {
    // ponytail: useRouter throws without the app router; the context read happens either way, so the hook order holds
    router = useRouter()
  } catch {
    router = null
  }
  return router ? href => router.push(href) : href => window.location.assign(href)
}
