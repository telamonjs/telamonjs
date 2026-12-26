'use client'

/* eslint-disable react-refresh/only-export-components -- internal helpers shared by DialogHeaderContent and DetailHeader, plus the one badge they both render */

import { cn } from '../../utils'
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

function badgeLabel<T>(item: T, { field, labels, getLabel }: HeaderBadgeConfig<T>, text: Text): string {
  const fieldKey = String(getNestedValue(item, field))
  return (getLabel ? text(getLabel(item)) : text(labels?.[fieldKey]) || fieldKey) ?? ''
}

/** `config.badges`: the ones with something to show, three at most (`[]` without any) */
export function headerBadges<T>(item: T | null, badges: HeaderBadgeConfig<T>[] | undefined, text: Text): ReactNode[] {
  if (!item || !badges) return []
  return badges
    .filter(badge =>
      badge.getLabel || badge.labels?.[String(getNestedValue(item, badge.field))]
        ? badgeLabel(item, badge, text) !== ''
        : (getNestedValue(item, badge.field) ?? '') !== ''
    )
    .slice(0, 3)
    .map((badge, i) => <HeaderBadge key={i} item={item} badge={badge} text={text} />)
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
  const { field, variants, tones, getTone, getVariant } = badge
  const fieldKey = String(getNestedValue(item, field))
  const label = badgeLabel(item, badge, text)

  // Toned: the StatusBadge of a list's status column, neutral without a tone
  if (tones || getTone) {
    const tone = getTone ? getTone(item) : (tones?.[fieldKey] ?? 'neutral')
    return <StatusBadge tone={tone} label={label} className={cn(className, badge.className)} />
  }

  const variant = getVariant ? getVariant(item) : variants?.[fieldKey] || 'secondary'
  return (
    <Badge variant={variant} className={cn(className, badge.className)}>
      {label}
    </Badge>
  )
}

/**
 * The actions on a phone: each button's touch area is 44px high and takes half the gap at each side, so
 * the area of a 32px icon button is 44x44 and two neighbours meet without overlapping.
 */
const ACTIONS_TOUCH =
  "max-md:gap-3 max-md:[&>:is(button,a)]:relative max-md:[&>:is(button,a)]:after:absolute max-md:[&>:is(button,a)]:after:-inset-x-1.5 max-md:[&>:is(button,a)]:after:top-1/2 max-md:[&>:is(button,a)]:after:h-11 max-md:[&>:is(button,a)]:after:-translate-y-1/2 max-md:[&>:is(button,a)]:after:content-['']"

/**
 * The box of a dialog header's actions: as tall as the close button's icon and centered on it,
 * whatever the height of the controls inside. The close button does not follow the header's
 * padding (its center is 24px from the top, 28px in a full-screen sheet), so each header
 * offsets the box to that line.
 */
export const HEADER_ACTIONS = `flex h-4 flex-shrink-0 items-center gap-1 self-start ${ACTIONS_TOUCH}`

/** On a phone, beside the previous/next buttons there is no room for the title: a line of their own. */
export const HEADER_ACTIONS_BELOW = `mt-2 flex flex-wrap items-center gap-1 ${ACTIONS_TOUCH}`

/** Header under the dialog's own `p-6`, header with `py-4`, and full-screen sheet with `pt-4 pr-12`. */
const ACTIONS_OFFSET = { dialog: '-mt-2 mr-4', bar: 'mr-4', sheet: 'mr-2 mt-1' } as const

/**
 * A default dialog header's title with its actions at the right (`null`,
 * `undefined` or `false` actions: the title alone).
 */
export function withHeaderActions(
  titleNode: ReactNode,
  actions: ReactNode,
  header: keyof typeof ACTIONS_OFFSET | 'below' = 'dialog'
) {
  if (actions == null || actions === false) return titleNode
  if (header === 'below')
    return (
      <>
        {titleNode}
        <div data-slot='dialog-header-actions' className={HEADER_ACTIONS_BELOW}>
          {actions}
        </div>
      </>
    )
  return (
    <div className='flex items-start justify-between gap-4'>
      {titleNode}
      <div data-slot='dialog-header-actions' className={cn(HEADER_ACTIONS, ACTIONS_OFFSET[header])}>
        {actions}
      </div>
    </div>
  )
}
