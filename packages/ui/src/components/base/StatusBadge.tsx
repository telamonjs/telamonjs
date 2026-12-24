'use client'

import { Badge } from '../../ui/badge'
import { cn } from '../../utils'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { ReactNode } from 'react'
import type { I18nText } from '../../i18n/msg'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import type { StatusTone } from '../../types/dialog-header'
import { STATUS_TONE_BADGE } from '../../utils/color-presets'

type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'success'
  | 'warning'
type BadgeType = 'new' | 'beta' | 'custom' | 'status' | 'trend'

// Valid Badge component variants (from ui/badge.tsx)
type ValidBadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'

export interface StatusBadgeProps {
  type?: BadgeType
  /** Display text: a literal or a `msg()` ref. */
  label?: I18nText
  /**
   * The whole text behind a short `label` (`'Pend.'` → `'Pending approval'`): the tooltip, and
   * what a screen reader reads instead of the label.
   */
  fullLabel?: I18nText
  variant?: BadgeVariant
  value?: number // For trend badges
  className?: string
  icon?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /**
   * Status tone: colors the badge with the hue of `STATUS_TONE_DOT[tone]`
   * (a list's status button dot). Wins over `variant`.
   */
  tone?: StatusTone
}

const BADGE_TYPE_CONFIG: Record<BadgeType, { variant: BadgeVariant }> = {
  new: { variant: 'secondary' },
  beta: { variant: 'outline' },
  custom: { variant: 'secondary' },
  status: { variant: 'default' },
  trend: { variant: 'secondary' },
}

const SIZE_CLASSES = {
  sm: 'px-1 py-0 text-xs',
  md: 'px-2 py-1 text-sm',
  lg: 'px-3 py-1.5 text-base',
}

/**
 * Maps StatusBadge custom variants to valid Badge component variants
 */
function mapToValidBadgeVariant(variant: BadgeVariant): ValidBadgeVariant {
  switch (variant) {
    case 'success':
      return 'default' // Will use green color via className
    case 'warning':
      return 'outline' // Will use yellow/orange color via className
    default:
      return variant as ValidBadgeVariant
  }
}

/**
 * Returns additional className for custom variants
 */
function getVariantColorClass(variant: BadgeVariant): string {
  switch (variant) {
    case 'success':
      return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900 dark:text-green-100 dark:border-green-800'
    case 'warning':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900 dark:text-yellow-100 dark:border-yellow-800'
    default:
      return ''
  }
}

/**
 * StatusBadge - Unified status badge component.
 *
 * Consolidates badge patterns across:
 * - ModernSidebar (isNew, isBeta, badge)
 * - KPICard (trend badges)
 * - DetailStatus (status badges)
 * - FinancialSummaryCard
 * - DashboardWidget
 *
 * Supports:
 * - Simple badges (Novo, Beta)
 * - Status badges (Active, Inactive, etc)
 * - Trend badges (with icons and values)
 * - Custom badges
 *
 * @example
 * ```tsx
 * // New badge
 * <StatusBadge type="new" />
 *
 * // Beta badge
 * <StatusBadge type="beta" />
 *
 * // Status badge
 * <StatusBadge type="status" label="Active" variant="success" />
 *
 * // Trend badge
 * <StatusBadge type="trend" value={15.5} />
 *
 * // Custom badge
 * <StatusBadge type="custom" label="Custom" variant="outline" />
 * ```
 */
export function StatusBadge({
  type = 'custom',
  label,
  fullLabel,
  variant,
  value,
  className,
  icon,
  size = 'sm',
  tone,
}: StatusBadgeProps) {
  const t = useTelamonjsT()
  const text = useText()
  const config = BADGE_TYPE_CONFIG[type]
  const badgeVariant = variant || config.variant
  // 'Beta' is a product-status term, not translated pt-BR copy — left as-is.
  const defaultLabel =
    type === 'new' ? t('common.create') : type === 'beta' ? 'Beta' : ''
  const badgeLabel = text(label) || defaultLabel

  const full = text(fullLabel)
  const named = (content: ReactNode) =>
    full ? (
      <>
        <span aria-hidden='true' className='contents'>
          {content}
        </span>
        <span className='sr-only'>{full}</span>
      </>
    ) : (
      content
    )

  // Trend Badge
  if (type === 'trend' && value !== undefined) {
    const isPositive = value > 0
    const isNeutral = value === 0

    const trendColor = isNeutral
      ? 'text-muted-foreground'
      : isPositive
        ? 'text-green-600 dark:text-green-400'
        : 'text-red-600 dark:text-red-400'

    const TrendIcon = isNeutral ? Minus : isPositive ? ArrowUp : ArrowDown

    return (
      <Badge
        variant={mapToValidBadgeVariant(badgeVariant)}
        title={full}
        className={cn(
          full && 'relative', // holds the sr-only text
          'flex items-center gap-1',
          SIZE_CLASSES[size],
          trendColor,
          getVariantColorClass(badgeVariant),
          className
        )}
      >
        {named(
          <>
            <TrendIcon className='h-3 w-3' />
            <span className='font-semibold'>{Math.abs(value)}%</span>
          </>
        )}
      </Badge>
    )
  }

  // Simple/Status Badge (a tone replaces the variant's colors)
  return (
    <Badge
      variant={tone ? 'outline' : mapToValidBadgeVariant(badgeVariant)}
      title={full}
      className={cn(
        full && 'relative',
        SIZE_CLASSES[size],
        tone ? STATUS_TONE_BADGE[tone] : getVariantColorClass(badgeVariant),
        className
      )}
    >
      {named(
        <>
          {icon && <span className='mr-1'>{icon}</span>}
          {badgeLabel}
        </>
      )}
    </Badge>
  )
}
