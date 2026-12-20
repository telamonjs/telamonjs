'use client'

/* eslint-disable react-refresh/only-export-components -- internal helpers shared by DialogHeaderContent and DetailHeader, plus the one badge they both render */

import type { ReactNode } from 'react'
import type { useText } from '../../i18n/use-t'
import { isMessageRef, type I18nText } from '../../i18n/msg'
import { Badge } from '../../ui/badge'
import { StatusBadge } from '../base/StatusBadge'
import type { DialogHeaderConfig, HeaderBadgeConfig } from '../../types/dialog-header'

type Text = ReturnType<typeof useText>

/**
 * Resolve an I18nText/function value from config. `text` is passed in (never
 * called via useText() here) so this stays a plain, non-hook helper. The
 * function form may itself return a MessageRef, so its result goes through `text()` too.
 */
export function resolveString<T>(
  item: T | null,
  value: I18nText | ((item: T) => I18nText | null | undefined) | undefined,
  text: Text
): string {
  if (!value) return ''
  if (typeof value === 'function') {
    if (!item) return ''
    return text(value(item) ?? undefined) ?? ''
  }
  return text(value) ?? ''
}

/**
 * Resolve `subtitle`: I18nText/MessageRef is translated, any other ReactNode is
 * rendered as is; the function form receives the item (and may return either).
 */
export function resolveSubtitle<T>(
  item: T | null,
  value: DialogHeaderConfig<T>['subtitle'],
  text: Text
): ReactNode {
  const v = typeof value === 'function' ? (item ? value(item) : null) : value
  if (v == null || v === false || v === '') return null
  return isMessageRef(v) ? text(v) : (v as ReactNode)
}

/** Get a nested value from an object using dot notation */
function getNestedValue(obj: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce(
      (current, key) => (current as Record<string, unknown> | undefined)?.[key],
      obj
    )
}

/**
 * The header badge of a record: a toned `StatusBadge` (the list's status
 * column) when `tones`/`getTone` is set, else a `Badge` of its variant.
 */
export function HeaderBadge<T>({
  item,
  badge,
  text,
  className,
}: {
  item: T
  badge: HeaderBadgeConfig<T>
  text: Text
  className?: string
}) {
  const { field, variants, tones, getTone, labels, getVariant, getLabel } = badge
  const fieldKey = String(getNestedValue(item, field))
  const label = getLabel ? text(getLabel(item)) : text(labels?.[fieldKey]) || fieldKey

  // Toned: the StatusBadge of a list's status column, neutral without a tone
  if (tones || getTone) {
    const tone = getTone ? getTone(item) : (tones?.[fieldKey] ?? 'neutral')
    return <StatusBadge tone={tone} label={label} className={className} />
  }

  const variant = getVariant ? getVariant(item) : variants?.[fieldKey] || 'secondary'
  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  )
}

/**
 * A default dialog header's title with its actions at the right (`null`,
 * `undefined` or `false` actions: the title alone).
 */
export function withHeaderActions(titleNode: ReactNode, actions: ReactNode) {
  if (actions == null || actions === false) return titleNode
  return (
    <div className='flex items-start justify-between gap-4'>
      {titleNode}
      {/* mr-6 clears the close button */}
      <div data-slot='dialog-header-actions' className='mr-6 flex flex-shrink-0 items-center gap-1'>
        {actions}
      </div>
    </div>
  )
}
