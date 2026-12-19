'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { usePermissionChecker } from '../../providers/PermissionsProvider'
import { actionGranted } from '../data/action-access'
import { cn } from '../../utils/cn'

export interface RecordLinkProps {
  /** Where the record opens, e.g. `/admin/orders/${order.id}` */
  href: string
  /**
   * Permission needed to open it, checked with `PermissionsProvider`'s checker.
   * Denied: the text renders without the link. Without a provider the link is kept.
   */
  permission?: string
  children: ReactNode
  className?: string
}

/**
 * A text link to a record (a name in a cell, an invoice number in prose), where
 * `<Button asChild><Link/></Button>` does not fit. Accepted by the `no-raw-link` lint rule.
 * Clicking it inside a clickable row opens the link, not the row.
 */
export function RecordLink({ href, permission, children, className }: RecordLinkProps) {
  const providerCan = usePermissionChecker()
  if (!actionGranted(permission, undefined, undefined, providerCan)) {
    return <span className={className}>{children}</span>
  }
  return (
    <Link
      href={href}
      className={cn(
        'text-primary hover:underline focus-visible:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
        className
      )}
    >
      {children}
    </Link>
  )
}
