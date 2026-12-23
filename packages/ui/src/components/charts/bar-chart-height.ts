import type { BarChartProps } from './BarChart'

/** What `height` means when it is a number of px, or was not given. */
const DEFAULT_HEIGHT = 300
/** Below this the axis and one bar have no room. */
const MIN_AUTO_HEIGHT = 120

/**
 * `BarChart`'s height in px. `'auto'` in a `vertical` layout: 24px (or
 * `maxBarSize`) per bar, 16px between rows, plus the axis and the legend. In a
 * `horizontal` layout more bars take width, not height: the default. Apart from
 * `BarChart` so `BarChartLazy` sizes its skeleton without loading recharts.
 */
export function barChartHeight({
  height = DEFAULT_HEIGHT,
  layout,
  data,
  dataKeys,
  maxBarSize = 24,
  showLegend = true,
}: BarChartProps): number {
  if (height !== 'auto') return height
  if (layout !== 'vertical') return DEFAULT_HEIGHT
  const rows = data.length * (dataKeys.length * maxBarSize + 16)
  return Math.max(MIN_AUTO_HEIGHT, rows + 40 + (showLegend ? 24 : 0))
}
