'use client'

/**
 * SemanticField - Consistent label/value display for detail views
 *
 * Used inside SemanticCard to display entity attributes.
 */

import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'
import { useText } from '../../i18n/use-t'
import type { I18nText } from '../../i18n/msg'
import { RecordLink } from '../base/RecordLink'

export interface SemanticFieldProps {
  label: I18nText
  /** A text or number, or any node (a badge, a formatted amount). Empty (`null`, `undefined`, `''`): "-". */
  value: ReactNode
  icon?: React.ComponentType<{ className?: string }>
  mono?: boolean
  /** Makes the value a `RecordLink` to this record (not when the value is empty). */
  href?: string
  /** Permission needed to follow `href` (checked like `RecordLink`): denied, the value stays plain text. */
  permission?: string
  className?: string
}

export function SemanticField({
  label,
  value,
  icon: Icon,
  mono,
  href,
  permission,
  className,
}: SemanticFieldProps) {
  const text = useText()
  const empty = value === null || value === undefined || value === '' || value === false
  const displayValue = empty ? '-' : value

  return (
    <div className={cn(className)}>
      <label className='flex items-center gap-1 text-xs font-medium text-muted-foreground'>
        {Icon && <Icon className='h-3 w-3' />}
        {text(label)}
      </label>
      {/* div, not p: a ReactNode value may hold block elements */}
      <div
        className={cn(
          'text-sm font-semibold text-foreground',
          mono && 'font-mono'
        )}
      >
        {href && !empty ? (
          <RecordLink href={href} permission={permission}>
            {displayValue}
          </RecordLink>
        ) : (
          displayValue
        )}
      </div>
    </div>
  )
}
