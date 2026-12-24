import type { CSSProperties } from 'react'
import { STATUS_TONE_BADGE } from '../../../utils/color-presets'

/** Written out: Tailwind only generates the classes it finds in the source. */
const NAMED: Record<string, string> = {
  blue: STATUS_TONE_BADGE.info,
  green: STATUS_TONE_BADGE.success,
  red: STATUS_TONE_BADGE.danger,
  // eslint-disable-next-line no-restricted-syntax -- one color of a palette, with its dark variant
  gray: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100',
  orange: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-100',
  yellow: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100',
  purple: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-100',
}

/** Percentage of the color in the background and in the text; the rest is the theme's. */
export const TINT_SHARE = 20
export const TEXT_SHARE = 35

/** Colors of an event chip. A value that is not a color leaves the default ones. */
export function eventColor(color: string | undefined): { className: string; style?: CSSProperties } {
  const className = 'bg-primary/20 text-primary'
  if (!color) return { className }
  if (NAMED[color]) return { className: NAMED[color] }
  return {
    className,
    style: {
      backgroundColor: `color-mix(in srgb, ${color} ${TINT_SHARE}%, hsl(var(--background)))`,
      color: `color-mix(in srgb, ${color} ${TEXT_SHARE}%, hsl(var(--foreground)))`,
    },
  }
}
