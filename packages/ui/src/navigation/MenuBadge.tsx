import { cn } from '../utils'
import { STATUS_TONE_BADGE } from '../utils/color-presets'
import type { BaseMenuItem } from '../types/menu'

/**
 * A menu item's `badge` at the end of its row: the rail layout's panel and the command palette.
 * @internal
 */
export function MenuBadge({ badge, badgeTone = 'neutral' }: { badge: string; badgeTone?: BaseMenuItem['badgeTone'] | 'neutral' }) {
  return (
    <span
      data-tone={badgeTone}
      className={cn('ml-auto shrink-0 rounded-full border px-1.5 text-xs font-medium leading-5', STATUS_TONE_BADGE[badgeTone])}
    >
      {badge}
    </span>
  )
}
