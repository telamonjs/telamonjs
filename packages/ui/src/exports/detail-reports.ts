// ============================================================================
// ADDITIONAL COMPONENTS
// ============================================================================
export { CardLink } from '../components/cards/CardLink'
export {
  ErrorBoundary,
  DefaultErrorFallback,
  withErrorBoundary,
} from '../components/utilities/ErrorBoundary'

// ============================================================================
// DETAIL PAGE COMPONENTS
// ============================================================================
// New Detail namespace
export {
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailLayout,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailCard,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailField,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailAvatar,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailStatsGrid,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailAlert,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailStatus,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailActions,
} from '../components/detail'

export type {
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailLayoutProps,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailLayoutMode,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailCardProps,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailFieldProps,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailAvatarProps,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  StatConfig,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailStatsGridProps,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailAlertProps,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  StatusConfig,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailStatusProps,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  ActionButton,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  DetailActionsProps,
} from '../components/detail'

// Detail: SemanticCard & SemanticField
// NOTE: ColoredCard/Field aliases live in deprecated-aliases.ts
export {
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  SemanticCard,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  colorStyles,
} from '../components/detail/SemanticCard'
export type {
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  SemanticCardProps,
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  CardColor,
} from '../components/detail/SemanticCard'
export {
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  SemanticField,
} from '../components/detail/SemanticField'
export type {
  /** @deprecated Import from '@telamonjs/ui/detail' instead. */
  SemanticFieldProps,
} from '../components/detail/SemanticField'

// ============================================================================
// REPORT COMPONENTS
// ============================================================================
export { ReportLayout } from '../components/reports/ReportLayout'
export type { ReportLayoutProps } from '../components/reports/ReportLayout'

// ============================================================================
// MIGRATED COMPONENTS: Cards
// ============================================================================
// Only QuickAction components exported here (StatCard/StatsGrid conflict with existing dashboard exports)
export {
  /** @deprecated Import from '@telamonjs/ui/cards' instead. */
  QuickActionCard,
  /** @deprecated Import from '@telamonjs/ui/cards' instead. */
  QuickActionGrid,
} from '../components/cards'
export type {
  /** @deprecated Import from '@telamonjs/ui/cards' instead. */
  QuickActionCardProps,
  /** @deprecated Import from '@telamonjs/ui/cards' instead. */
  QuickActionGridProps,
} from '../components/cards'
