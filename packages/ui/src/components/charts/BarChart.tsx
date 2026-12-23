'use client'

import {
  ResponsiveContainer,
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { cn } from '../../utils'
import { AXIS_PROPS, GRID_STROKE, TOOLTIP_CONTENT_STYLE } from './chart-theme'
import { barChartHeight } from './bar-chart-height'
import type { ChartData } from './LineChart'

/**
 * BarChart props
 */
export interface BarChartProps {
  data: ChartData[]
  dataKeys: string[]
  colors?: string[]
  /**
   * Height in px. `'auto'` follows the number of bars in `vertical` layout, from a
   * minimum of 120; in `horizontal` layout it is the default. Default: 300
   */
  height?: number | 'auto'
  showGrid?: boolean
  showLegend?: boolean
  className?: string
  xAxisLabel?: string
  yAxisLabel?: string
  layout?: 'horizontal' | 'vertical'
  /**
   * Whether the value axis may show fractional ticks (recharts
   * `allowDecimals`). Pass `false` for counts. Default: `true`
   */
  allowDecimals?: boolean
  /**
   * Width in px of the category axis (the `name` labels) in `vertical`
   * layout — widen it for long labels. In `horizontal` layout the category
   * axis is the X axis and this is ignored. Default: recharts' 60
   */
  categoryAxisWidth?: number
  /** Widest a bar may get, in px: one or two bars do not fill the whole chart. */
  maxBarSize?: number
  /** Font size in px of the tick labels, on both axes. */
  tickFontSize?: number
}

// Round only the bar's end: the top in `horizontal` layout (vertical bars), the
// right in `vertical` layout (horizontal bars). Recharts order: TL, TR, BR, BL.
const BAR_RADIUS = {
  horizontal: [4, 4, 0, 0],
  vertical: [0, 4, 4, 0],
} satisfies Record<
  NonNullable<BarChartProps['layout']>,
  [number, number, number, number]
>

const DEFAULT_COLORS = [
  '#3b82f6', // blue
  '#10b981', // green
  '#f59e0b', // yellow
  '#ef4444', // red
  '#8b5cf6', // purple
  '#ec4899', // pink
]

/**
 * BarChart - Responsive bar chart
 *
 * @example
 * ```tsx
 * <BarChart
 *   data={[
 *     { name: 'Jan', vendas: 4000, lucro: 2400 },
 *     { name: 'Fev', vendas: 3000, lucro: 1398 }
 *   ]}
 *   dataKeys={['vendas', 'lucro']}
 *   colors={['#3b82f6', '#10b981']}
 * />
 * ```
 */
export function BarChart(props: BarChartProps) {
  const {
    data,
    dataKeys,
    colors = DEFAULT_COLORS,
    showGrid = true,
    showLegend = true,
    className,
    xAxisLabel,
    yAxisLabel,
    layout = 'horizontal',
    allowDecimals = true,
    categoryAxisWidth,
    maxBarSize,
    tickFontSize,
  } = props
  const axisProps =
    tickFontSize === undefined
      ? AXIS_PROPS
      : { ...AXIS_PROPS, tick: { ...AXIS_PROPS.tick, fontSize: tickFontSize } }
  return (
    <div className={cn('w-full', className)}>
      <ResponsiveContainer width='100%' height={barChartHeight(props)}>
        <RechartsBarChart
          data={data}
          layout={layout}
          margin={{
            top: 5,
            right: 30,
            left: 20,
            bottom: 5,
          }}
        >
          {showGrid && (
            <CartesianGrid strokeDasharray='3 3' stroke={GRID_STROKE} />
          )}
          {layout === 'horizontal' ? (
            <>
              <XAxis
                {...axisProps}
                dataKey='name'
                label={
                  xAxisLabel
                    ? {
                        value: xAxisLabel,
                        position: 'insideBottom',
                        offset: -5,
                      }
                    : undefined
                }
              />
              <YAxis
                {...axisProps}
                allowDecimals={allowDecimals}
                label={
                  yAxisLabel
                    ? { value: yAxisLabel, angle: -90, position: 'insideLeft' }
                    : undefined
                }
              />
            </>
          ) : (
            <>
              <XAxis
                {...axisProps}
                type='number'
                allowDecimals={allowDecimals}
                label={
                  xAxisLabel
                    ? {
                        value: xAxisLabel,
                        position: 'insideBottom',
                        offset: -5,
                      }
                    : undefined
                }
              />
              <YAxis
                {...axisProps}
                dataKey='name'
                type='category'
                width={categoryAxisWidth}
                label={
                  yAxisLabel
                    ? { value: yAxisLabel, angle: -90, position: 'insideLeft' }
                    : undefined
                }
              />
            </>
          )}
          <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
          {showLegend && <Legend />}
          {dataKeys.map((key, index) => (
            <Bar
              key={key}
              dataKey={key}
              fill={colors[index % colors.length]}
              radius={BAR_RADIUS[layout]}
              maxBarSize={maxBarSize}
            />
          ))}
        </RechartsBarChart>
      </ResponsiveContainer>
    </div>
  )
}
