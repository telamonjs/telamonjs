// ============================================================================
// DASHBOARD SYSTEM
// ============================================================================
// Dashboard Grid
export { DashboardGrid, generateDefaultLayout } from '../dashboard'
export type { DashboardGridProps, Widget } from '../dashboard'

// Dashboard Widgets
export { ChartWidget } from '../dashboard'
export type { ChartWidgetProps, ChartType, ChartDataPoint } from '../dashboard'

// The one StatCard (also on ./cards). The dashboard-widget and
// DashboardStatCard variants were removed in 8.0.
export {
  /** @deprecated Import from '@telamonjs/ui/cards' instead. */
  StatCard,
} from '../components/cards'
export type {
  /** @deprecated Import from '@telamonjs/ui/cards' instead. */
  StatCardProps,
} from '../components/cards'

// ============================================================================
// DASHBOARD COMPONENTS
// ============================================================================
// Container & Shell
export { DashboardShell } from '../dashboard/DashboardShell'
export { DashboardHeader } from '../dashboard/DashboardHeader'
export { DashboardFullscreen } from '../dashboard/DashboardFullscreen'

// Hooks
export { useAnimatedCounter } from '../dashboard/hooks/useAnimatedCounter'

// Types
export type {
  DashboardShellProps,
  DashboardHeaderProps,
  DashboardFullscreenProps,
  DashboardStatus,
} from '../types/dashboard'

// ============================================================================
// CHARTS
// ============================================================================
export {
  /** @deprecated Import from '@telamonjs/ui/charts', or use `LineChartLazy` to keep recharts out of the first load. */
  LineChart,
} from '../components/charts/LineChart'
export type {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  LineChartProps,
} from '../components/charts/LineChart'

export {
  /** @deprecated Import from '@telamonjs/ui/charts', or use `BarChartLazy` to keep recharts out of the first load. */
  BarChart,
} from '../components/charts/BarChart'
export type {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  BarChartProps,
} from '../components/charts/BarChart'

export {
  /** @deprecated Import from '@telamonjs/ui/charts', or use `PieChartLazy` to keep recharts out of the first load. */
  PieChart,
} from '../components/charts/PieChart'
export type {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  PieChartProps,
} from '../components/charts/PieChart'

export {
  /** @deprecated Import from '@telamonjs/ui/charts', or use `AreaChartLazy` to keep recharts out of the first load. */
  AreaChart,
} from '../components/charts/AreaChart'
export type {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  AreaChartProps,
} from '../components/charts/AreaChart'

// Lazy-loaded Charts (~80 KB savings via code splitting)
export {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  LineChartLazy,
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  BarChartLazy,
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  PieChartLazy,
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  AreaChartLazy,
} from '../components/charts/lazy'

// ============================================================================
// ADVANCED COMPONENTS
// ============================================================================
// Business Components
export {
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  Timeline,
} from '../components/business/Timeline'
export type {
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  TimelineItem,
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  TimelineProps,
} from '../components/business/Timeline'
export {
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  KanbanBoard,
} from '../components/business/KanbanBoard'
export type {
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  KanbanCard,
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  KanbanColumn,
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  KanbanBoardProps,
} from '../components/business/KanbanBoard'
export {
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  CalendarWithEvents,
} from '../components/business/CalendarWithEvents'
export type {
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  CalendarEvent,
  /** @deprecated Import from '@telamonjs/ui/business' instead. */
  CalendarWithEventsProps,
} from '../components/business/CalendarWithEvents'

// Charts Components (NOTE: Some already exported above - LineChart, BarChart, PieChart, AreaChart)
export {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  KPICard,
} from '../components/charts/KPICard'
export type {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  KPICardProps,
} from '../components/charts/KPICard'
export {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  ProgressTracker,
} from '../components/charts/ProgressTracker'
export type {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  ProgressStep,
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  ProgressTrackerProps,
} from '../components/charts/ProgressTracker'
export {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  ComparisonTable,
} from '../components/charts/ComparisonTable'
export type {
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  ComparisonColumn,
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  ComparisonRow,
  /** @deprecated Import from '@telamonjs/ui/charts' instead. */
  ComparisonTableProps,
} from '../components/charts/ComparisonTable'
