// ──────────────────────────────────────────────────────────────────────────
// GLOBAL STATE (Auth + Config)
// ──────────────────────────────────────────────────────────────────────────

export type { Session, User, AppConfig } from '../stores/app-store'

// ──────────────────────────────────────────────────────────────────────────
// UI STATE (Sidebar + Menu) - Specialized Stores
// ──────────────────────────────────────────────────────────────────────────
// Re-export from stores (single import path)
export { useTableSorting, useTableState } from '../stores'

// ============================================================================
// HOOKS
// ============================================================================
// All hooks explicitly exported (no wildcards)

export { useUrlSync } from '../hooks/useUrlSync'
export type { UrlWriteOptions } from '../hooks/useUrlSync'
export { useUrlState } from '../hooks/use-url-state'
export type { UseUrlStateOptions } from '../hooks/use-url-state'
export { useTabUrlSync } from '../hooks/useTabUrlSync'
export type {
  UseTabUrlSyncOptions,
  UseTabUrlSyncResult,
} from '../hooks/useTabUrlSync'

export { useUrlFilters } from '../hooks/use-url-filters'
export type {
  UseUrlFiltersOptions,
  UseUrlFiltersResult,
  UrlFilterDef,
  UrlFilterOptionsDef,
  UrlFilterLocalOptionsDef,
  UrlFilterRemoteOptionsDef,
  UrlFilterDateRangeDef,
  UrlFilterDatePreset,
  UrlFilterPickerProps,
  UrlFilterTextDef,
  UrlFilterOption,
  UrlFilterLoadContext,
} from '../hooks/use-url-filters'

export { useCrudMutations } from '../hooks/useCrudMutations'

// ============================================================================
// ADDITIONAL HOOKS
// ============================================================================
export { useIsMobile } from '../hooks/use-mobile'
export { useReturnFocus } from '../utils/use-return-focus'

// ============================================================================
// FORM STORE (Zustand Forms)
// ============================================================================
export { useForm, useForms, useFormStore } from '../stores/form-store'

// Hooks
export { useHoverPopover } from '../hooks/use-hover-popover'
export { useDebounce } from '../hooks/use-debounce'

// Unsaved-changes guard
export { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard'
export type { UseUnsavedChangesGuardOptions } from '../hooks/useUnsavedChangesGuard'

/**
 * Reloads the record behind the nearest dialog that provides one (e.g.
 * ViewPortalDialog). Returns `null` outside such a dialog — call sites must
 * handle that case. Typical use: a nested 1:N list (CrudField/SubList) that
 * changes a counter shown in the parent dialog's header.
 */
export { useRecordRefresh } from '../contexts/RecordRefreshContext'

/** Says to the nearest dialog that a form of your own inside it holds unsaved changes. */
export { useDialogDirty } from '../hooks/useDialogDirty'
