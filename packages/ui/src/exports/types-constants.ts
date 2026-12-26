// ============================================================================
// CONSTANTS & TYPES
// ============================================================================

export type { SystemConfig } from '../types/system-config'
export type { IconName } from '../utils/icon'

// Pagination Types
export type {
  PaginationParams,
  PaginatedResponse,
  SortField,
  ListQueryParams,
} from '../types/pagination'
export {
  /** @deprecated Import from '@telamonjs/ui/server': server code must not import the 'use client' root. */
  createPaginatedResponse,
  asQueryFn,
} from '../types/pagination'
export { arrayQueryFn } from '../data/array-query-fn'
export type { ArrayQueryFnOptions } from '../data/array-query-fn'

// Filter Types
export type { FilterOption, ColumnFilterConfig } from '../types/filters'

// CRUD Configuration Types
export type {
  ModuleMetadata,
  ListConfig,
  ListReorderConfig,
  ExportAllOptions,
  CrudColumnDef,
  FormConfig,
  QueryConfig,
  MutationConfig,
  MutationsConfig,
  DialogConfig,
  CreateDialogConfig,
  CreateDialogContentApi,
  EditDialogConfig,
  DialogsConfig,
  PagesConfig,
  CrudConfig,
  CrudConfigWithAnyForm,
  ReadOnlyCrudConfig,
  CrudPermissions,
  ToolbarFilterOption,
  ToolbarFilterConfig,
  ToolbarConfig,
  ListStatusBarConfig,
} from '../types/crud'

// Dialog Header Types
export type {
  ColorPreset,
  StatItem,
  HeaderBadgeConfig,
  HeaderStatsConfig,
  DialogHeaderConfig,
  DialogHeaderProps,
  StatsGridProps,
  StatusTone,
} from '../types/dialog-header'
export { STATUS_TONE_BADGE, STATUS_TONE_DOT } from '../utils/color-presets'

// Menu Types
export type {
  MenuItem,
  SingleMenuItem,
  GroupMenuItem,
  SeparatorMenuItem,
  MenuItemType,
  MenuVariant,
  IconComponent,
} from '../types/menu'

// ============================================================================
// SPACING & DENSITY
// ============================================================================

export type {
  Density,
  GapSize,
  DialogSize,
  DialogHeight,
  FieldLayout,
  CardFieldLayout,
} from '../utils/spacing'

// ============================================================================
// VERSION
// ============================================================================
export const version = '1.83.0'
