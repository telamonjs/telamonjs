'use client'

import Link from 'next/link'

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
