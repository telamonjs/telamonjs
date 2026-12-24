// ============================================================================
// PROVIDERS
// ============================================================================
export { AppProviders } from '../providers/AppProviders'
export type { ProvidersConfig } from '../providers/AppProviders'
// The session's permission checker, once for every CrudConfig and the AdminShell menu
export { PermissionsProvider } from '../providers/PermissionsProvider'
export type { PermissionsProviderProps } from '../providers/PermissionsProvider'
// App-wide dialog defaults (header actions in every library dialog)
export { DialogDefaultsProvider } from '../providers/DialogDefaultsProvider'
export type {
  DialogDefaultsProviderProps,
  DialogHeaderActionsContext,
} from '../providers/DialogDefaultsProvider'
// App-wide AdminHeader defaults (an addon after every page header's title)
export { AdminHeaderDefaultsProvider } from '../providers/AdminHeaderDefaultsProvider'
export type {
  AdminHeaderDefaultsProviderProps,
  AdminHeaderTitleAddonContext,
} from '../providers/AdminHeaderDefaultsProvider'
// App-wide list defaults (row actions display, toolbar look)
export { ListDefaultsProvider } from '../providers/ListDefaultsProvider'
export type { ListDefaultsProviderProps } from '../providers/ListDefaultsProvider'
export {
  SystemConfigProvider,
  useSystemConfig,
} from '../providers/ConfigProvider'
// NOTE: ConfigProvider (alias of SystemConfigProvider) lives in deprecated-aliases.ts

// App Store Provider (Zustand)
export { AppStoreProvider } from '../providers/AppStoreProvider'
export type { AppStoreProviderProps } from '../providers/AppStoreProvider'

// React Query Provider
// NOTE: do NOT re-export symbols from '@tanstack/react-query' through the barrel —
// with optimizePackageImports the optimizer rewrites the re-export to the
// origin in the CONSUMER's context, creating a duplicate react-query instance
// in link mode (provider in one copy, internal hooks in the other →
// "No QueryClient set"). Consumers import directly from
// '@tanstack/react-query'.
export { QueryClientProvider } from '../providers/QueryClientProvider'
// i18n: msg/MessageRef, hooks, LocaleSwitcher, messages. Never re-exports next-intl itself.
// Named, not `export *`: each root name carries its own @deprecated (the home is
// '@telamonjs/ui/i18n'), and new i18n names land on the subpath only.
export {
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  TELAMONJS_LOCALES,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  DEFAULT_LOCALE,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  DEFAULT_TIME_ZONE,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  DEFAULT_CURRENCY,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  isTelamonjsLocale,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  type TelamonjsLocale,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  msg,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  isMessageRef,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  type MessageRef,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  type I18nText,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  TelamonjsI18nProvider,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  useTelamonjsI18n,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  type TelamonjsI18nConfig,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  useTelamonjsT,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  useText,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  useFormat,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  useTickingNow,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  useDateFnsLocale,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  setupZodLocale,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  Msg,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  telamonjsMessages,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  type TelamonjsMessages,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  LocaleSwitcher,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  type LocaleSwitcherProps,
  /** @deprecated Import from '@telamonjs/ui/i18n' instead. */
  setLocaleCookie,
} from '../i18n'

// Note: LayoutProvider (Context API version) was removed in
// Use AppStoreProvider + hooks (useLayout, useSidebar) instead

// ============================================================================
// ADDITIONAL PROVIDERS
// ============================================================================

export { QueryProvider } from '../providers/QueryProvider'

// ============================================================================
// AUTH RE-EXPORTS (next-auth/react)
// Re-export to guarantee consumers use the same module instance as the
// SessionProvider inside AppProviders, avoiding duplicated contexts
// when the package is installed via link: (symlink)
// ============================================================================
export { useSession, signIn, signOut, getSession } from 'next-auth/react'

// ============================================================================
// THEME
// ============================================================================
// Re-export of useTheme from next-themes (SAME instance as the ThemeProvider in
// AppProviders). Consumers must toggle the theme through here so next-themes
// remains the source of truth — avoids desync from touching the `dark` class
// directly and the duplicate-instance problem in link mode.
export { useTheme } from 'next-themes'
