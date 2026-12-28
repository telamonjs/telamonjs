'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../utils'
import { renderIcon } from '../../utils/icon'
import { getColorClasses } from '../../utils/color-presets'
import { observeFit } from '../../utils/observe-fit'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { Badge } from '../../ui/badge'
import type { StatsGridProps, StatItem } from '../../types/dialog-header'

type Text = ReturnType<typeof useText>

/**
 * Resolve a value from StatItem (static or function; either may be a MessageRef)
 */
function resolveValue<T>(item: T, value: StatItem<T>['value'], text: Text): string | number {
  const result = typeof value === 'function' ? value(item) : value
  if (result === null || result === undefined) return '-'
  return typeof result === 'number' ? result : (text(result) ?? '-')
}

/**
 * Check if a stat should be hidden
 */
function isHidden<T>(
  item: T,
  hidden: boolean | ((item: T) => boolean) | undefined
): boolean {
  if (hidden === undefined) return false
  if (typeof hidden === 'function') return hidden(item)
  return hidden
}

/** Wraps the card in a Link when the stat has an `href` for this item */
function StatLink<T>({
  item,
  stat,
  className,
  children,
}: {
  item: T
  stat: StatItem<T>
  className: string
  children: ReactNode
}) {
  const href = typeof stat.href === 'function' ? stat.href(item) : stat.href
  if (!href) return <div className={className}>{children}</div>
  return (
    <Link
      href={href}
      className={cn(
        className,
        'block transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      )}
    >
      {children}
    </Link>
  )
}

/** The label over its value; the colon ("Type: Estimate") is for screen readers. Empty label: nothing. */
function StatLabel<T>({ stat, text, className }: { stat: StatItem<T>; text: Text; className: string }) {
  const label = text(stat.label)
  if (!label) return null
  return (
    <p className={className}>
      {label}
      <span className='sr-only'>: </span>
    </p>
  )
}

/**
 * Props of a line of stats that scrolls sideways when it does not fit: only then it is a stop of
 * the keyboard, with a name. `shown`: the line is on screen.
 */
function useScrollStop(shown: boolean) {
  const t = useTelamonjsT()
  const ref = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!shown || !el) return
    const measure = () => setScrolls(el.scrollWidth > el.clientWidth + 1)
    measure()
    return observeFit(el, measure)
  }, [shown])
  return {
    ref,
    ...(scrolls && { tabIndex: 0, role: 'group', 'aria-label': t('dialog.stats') }),
  }
}

// The ring goes outside: inset, the cards would cover it
const SCROLL_FOCUS = 'rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/**
 * StatsRow Component - Inline stats displayed on the right side of header
 *
 * Uses accent style: white bg, left border, gradient icon
 */
export function StatsRow<T>({ item, stats, className }: StatsGridProps<T> & { className?: string }) {
  const text = useText()
  const visibleItems = stats.items.filter(
    statItem => !isHidden(item, statItem.hidden)
  )

  const stop = useScrollStop(visibleItems.length > 0)

  if (visibleItems.length === 0) return null

  return (
    <div {...stop} data-slot='dialog-header-stats-row' className={cn('flex items-stretch gap-2 overflow-x-auto scrollbar-hide', SCROLL_FOCUS, className)}>
      {visibleItems.map((statItem, i) => (
        <StatCardInline key={i} item={item} stat={statItem} text={text} />
      ))}
    </div>
  )
}

/**
 * StatsStrip - the stats of a dialog header on a phone: a small label
 * over the value, no icon boxes. Up to 3 share the width in equal columns; more scroll
 * sideways with snap (never clipped).
 *
 * @internal
 */
export function StatsStrip<T>({ item, stats }: StatsGridProps<T>) {
  const text = useText()
  const visibleItems = stats.items.filter(s => !isHidden(item, s.hidden))
  const stop = useScrollStop(visibleItems.length > 0)
  if (visibleItems.length === 0) return null
  const fits = visibleItems.length <= 3
  const cols = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' }[visibleItems.length]

  return (
    <div
      {...stop}
      data-slot='dialog-header-stats'
      className={cn(
        'mt-3 gap-2',
        SCROLL_FOCUS,
        fits ? cn('grid', cols) : 'flex overflow-x-auto snap-x snap-mandatory scrollbar-hide'
      )}
    >
      {visibleItems.map((stat, i) => (
        <StatLink
          key={i}
          item={item}
          stat={stat}
          className={cn(
            // relative: holds the label's sr-only colon inside the strip's scroll
            'relative min-w-0 rounded-md border-l-[3px] bg-card px-2.5 py-1.5',
            getColorClasses(stat.color).accentBorder,
            !fits && 'snap-start shrink-0 min-w-[6.5rem]'
          )}
        >
          <StatLabel stat={stat} text={text} className='truncate text-[11px] text-muted-foreground' />
          <p className='truncate text-base font-bold leading-tight text-foreground'>
            {resolveValue(item, stat.value, text)}
          </p>
        </StatLink>
      ))}
    </div>
  )
}

/**
 * StatBadges - each visible stat as one compact badge ("Pets: 2": icon, label,
 * value), for a one-line page header (`DetailHeader`). Same `value`, `hidden`
 * and `href` resolution as the cards.
 */
export function StatBadges<T>({ item, stats }: StatsGridProps<T>) {
  const text = useText()
  return stats.items
    .filter(stat => !isHidden(item, stat.hidden))
    .map((stat, i) => {
      const label = text(stat.label)
      const value = resolveValue(item, stat.value, text)
      return (
        <StatLink key={i} item={item} stat={stat} className='min-w-0 max-w-full rounded-md'>
          <Badge variant='secondary' data-slot='detail-stat' className='max-w-full gap-1 font-normal'>
            {renderIcon(stat.icon, 'h-3 w-3 shrink-0 text-muted-foreground')}
            <span className='truncate' title={label ? `${label}: ${value}` : `${value}`}>
              {label && (
                <>
                  <span>
                    {label}
                    <span>:</span>
                  </span>{' '}
                </>
              )}
              <span className='font-semibold'>{value}</span>
            </span>
          </Badge>
        </StatLink>
      )
    })
}

/**
 * StatsGrid Component - Grid layout (for below-header usage)
 */
export function StatsGrid<T>({ item, stats }: StatsGridProps<T>) {
  const text = useText()
  const visibleItems = stats.items.filter(
    statItem => !isHidden(item, statItem.hidden)
  )

  if (visibleItems.length === 0) return null

  const columns =
    stats.columns || (Math.min(visibleItems.length, 4) as 2 | 3 | 4)

  const gridCols = {
    2: 'grid-cols-2',
    3: 'grid-cols-3',
    4: 'grid-cols-2 sm:grid-cols-4',
  }

  return (
    <div className={cn('grid gap-3 mt-4', gridCols[columns])}>
      {visibleItems.map((statItem, i) => (
        <StatCardGrid key={i} item={item} stat={statItem} text={text} />
      ))}
    </div>
  )
}

/**
 * Inline stat card for header row (accent style: white bg, left border, gradient icon)
 */
interface StatCardProps<T> {
  item: T
  stat: StatItem<T>
  text: Text
}

function StatCardInline<T>({ item, stat, text }: StatCardProps<T>) {
  const colors = getColorClasses(stat.color)
  const value = resolveValue(item, stat.value, text)
  // Only a long text gives way when the row (on a line of its own by then) is still too narrow
  const long = typeof value === 'string' && value.length > 16

  return (
    <StatLink
      item={item}
      stat={stat}
      className={cn(
        long ? 'min-w-44' : 'shrink-0',
        'relative bg-card rounded-lg border-l-[3px] overflow-hidden',
        'shadow-[0_1px_3px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.06)]',
        colors.accentBorder
      )}
    >
      <div className='flex items-center gap-2 p-3'>
        <div
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            'bg-gradient-to-br shadow-md',
            colors.iconGradient,
            colors.iconShadow
          )}
        >
          {renderIcon(stat.icon, 'h-4 w-4 text-white')}
        </div>

        <div className='min-w-0'>
          <StatLabel stat={stat} text={text} className='text-[10px] text-muted-foreground' />
          <p
            // the padding keeps the descenders that `truncate` would clip
            className={cn('text-lg font-bold leading-none text-foreground', long && 'truncate pb-1 -mb-1')}
            title={long ? value : undefined}
          >
            {value}
          </p>
        </div>
      </div>
    </StatLink>
  )
}

/**
 * Grid stat card (accent style: white bg, left border, gradient icon)
 */
function StatCardGrid<T>({ item, stat, text }: StatCardProps<T>) {
  const colors = getColorClasses(stat.color)
  const value = resolveValue(item, stat.value, text)

  return (
    <StatLink
      item={item}
      stat={stat}
      className={cn(
        'relative bg-card rounded-lg border-l-[3px]',
        'shadow-[0_1px_3px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.06)]',
        colors.accentBorder
      )}
    >
      <div className='flex items-center gap-3 p-3'>
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
            'bg-gradient-to-br shadow-md',
            colors.iconGradient,
            colors.iconShadow
          )}
        >
          {renderIcon(stat.icon, 'h-4 w-4 text-white')}
        </div>
        <div className='min-w-0 flex-1'>
          <StatLabel stat={stat} text={text} className='text-xs text-muted-foreground truncate' />
          <p className='text-sm font-semibold truncate text-foreground'>
            {value}
          </p>
        </div>
      </div>
    </StatLink>
  )
}

export default StatsGrid
