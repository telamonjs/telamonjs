---
'@telamonjs/ui': minor
---

`AdminShell` closes gaps that kept apps on their own layout:

- The root container is `relative`, so absolutely positioned descendants (`sr-only` labels in
  tables) stay inside its overflow instead of scrolling the page outside the shell.
- `impersonationBannerPlacement?: 'top' | 'content'` (default `'content'`): `'top'` renders the
  impersonation banner full width above the sidebar and the main column. The desktop
  `ModernSidebar` caps its height at its container, so its footer stays visible below the banner.
- Command palette: a menu group with its own `href` carries its `shortcut` and is searchable by
  its id, like a leaf item.
- `afterContent?: ReactNode` renders after `<main>`, inside the main column (a peek panel or
  drawer host); `innerClassName?: string` styles the div inside `<main>` that wraps `children`.
- Documented: `can={() => true}` shows a menu the server already filtered as given, without
  filtering it again through the `PermissionsProvider`.
