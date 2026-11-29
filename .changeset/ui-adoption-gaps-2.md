---
'@telamonjs/ui': minor
---

Gaps reported by apps adopting `@telamonjs/ui`:

- `activeFilter(key, overrides)`: `labels: { all?, active?, inactive? }` (I18nText) for feminine/plural wording, `allValue` to keep a legacy "all" value such as `'todos'`, and `options` (an array that replaces the generated options, or a function that decorates them, e.g. with a `dot`).
- `AuditChangesViewer`: `fieldLabels` (a map or a function of the key) and a per-entry `label` carried in the diff (`{ field: { old, new, label } }`) name the fields; a renamed row keeps the raw key as its `title`.
- `ThemeToggle`: `mode='menu'` opens Light / Dark / System (`setTheme('system')`); `AdminShell` `themeToggle` also accepts `'menu'`.
- `DialogHeaderConfig.actions`: a node, or a function of the item (`null` in create), rendered at the right of the view/edit/create dialog header.
- `ContentTabs` / `AdminTabs` (default variant): the tab bar now exposes the ARIA tabs pattern (`tablist`/`tab`/`tabpanel`, `aria-selected`, `aria-controls`, roving tabindex) with Arrow/Home/End keys, so `getByRole('tab')` works.
- `useUrlFilters` panel (ListPage "Filters"): selectors open on click, not hover. `RichSelector`'s standalone default is unchanged.
- `CardLink`: theme tokens instead of a fixed blue gradient, plus `description`, `className` and `iconClassName`.
- `AvatarImage` with `loading='lazy'` renders a native lazy `<img>` over the fallback; Radix's eager `new Image()` preload is skipped. The default path is unchanged.
- `SignInForm` `initialError`: shown in the same alert before any attempt, cleared by the next submit.
- `ForgotPasswordForm`: `description` (helper text under the field) and `errorMessage(error)` to surface a safe backend message (e.g. a throttle); without it the generic error stays.
- `PermissionMatrix` `onRoleChange(roleId, grantedPermissionIds)`: for APIs that replace a role's set; calls are serialized per role (latest set wins), pending cells are marked and a failure rolls the role back. Exclusive with `onToggle` (`PermissionMatrixProps` is now a union type alias).
- Docs: calling `getIcon()` or another root helper from a Server Component, and the server-safe alternatives.
