'use client'

/**
 * SemanticCard - Semantic colored card for detail views
 *
 * Following the Rich Header pattern for Detail Dialogs:
 * - Blue: Identification/main data
 * - Green: Contact/communication
 * - Purple: Location/address
 * - Orange: Telemetry/metrics/status
 */

import { type ReactNode } from 'react'
import { cn } from '../../utils/cn'
import { useText } from '../../i18n/use-t'
import type { I18nText } from '../../i18n/msg'
import type { HeadingLevel } from '../../ui/heading-level'

export type CardColor = 'blue' | 'green' | 'purple' | 'orange'

// eslint-disable-next-line react-refresh/only-export-components -- color style map is the public config for SemanticCard's `color` prop, tightly coupled to this file
export const colorStyles: Record<
  CardColor,
  { border: string; bg: string; title: string; icon: string }
> = {
  blue: {
    border: 'border-blue-100 dark:border-blue-900/40',
    bg: 'bg-gradient-to-br from-blue-50 to-card dark:from-blue-950/30',
    title: 'text-blue-900 dark:text-blue-200',
    icon: 'text-blue-600 dark:text-blue-400',
  },
  green: {
    border: 'border-green-100 dark:border-green-900/40',
    bg: 'bg-gradient-to-br from-green-50 to-card dark:from-green-950/30',
    title: 'text-green-900 dark:text-green-200',
    icon: 'text-green-600 dark:text-green-400',
  },
  purple: {
    border: 'border-purple-100 dark:border-purple-900/40',
    bg: 'bg-gradient-to-br from-purple-50 to-card dark:from-purple-950/30',
    title: 'text-purple-900 dark:text-purple-200',
    icon: 'text-purple-600 dark:text-purple-400',
  },
  orange: {
    border: 'border-orange-100 dark:border-orange-900/40',
    bg: 'bg-gradient-to-br from-orange-50 to-card dark:from-orange-950/30',
    title: 'text-orange-900 dark:text-orange-200',
    icon: 'text-orange-600 dark:text-orange-400',
  },
}

export interface SemanticCardProps {
  title: I18nText
  icon: React.ComponentType<{ className?: string }>
  color: CardColor
  children: ReactNode
  /** A button or link at the right of the title's line (outside the heading). */
  action?: ReactNode
  className?: string
  /** Classes of the div around `children`, e.g. `min-h-0 flex-1 overflow-auto` for a body that scrolls. */
  bodyClassName?: string
  /** Semantic level of the title heading (default 3). Visual style is unchanged. */
  headingLevel?: HeadingLevel
}


export function SemanticCard({
  title,
  icon: Icon,
  color,
  children,
  action,
  className,
  bodyClassName,
  headingLevel = 3,
}: SemanticCardProps) {
  const Heading = `h${headingLevel}` as const
  const text = useText()
  const styles = colorStyles[color]
  const heading = (
    <Heading
      className={cn(
        'flex items-center gap-2 text-sm font-semibold',
        action ? 'min-w-0 flex-1 basis-32' : 'mb-3',
        styles.title
      )}
    >
      <Icon className={cn('h-4 w-4 shrink-0', styles.icon)} />
      {text(title)}
    </Heading>
  )

  return (
    <div
      className={cn(
        'rounded-xl border p-4 shadow-sm transition-shadow hover:shadow-md',
        styles.border,
        styles.bg,
        className
      )}
    >
      {action ? (
        <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
          {heading}
          <div className='flex shrink-0 items-center gap-1'>{action}</div>
        </div>
      ) : (
        heading
      )}
      <div className={cn('space-y-2.5', bodyClassName)}>{children}</div>
    </div>
  )
}

