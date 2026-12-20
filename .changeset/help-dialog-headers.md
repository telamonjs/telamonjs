---
'@telamonjs/ui': minor
---

Help per dialog, a wider help drawer and articles that open as a page:

- `helpKey?: string` on `ViewDialog`, `ViewPortalDialog`, `EditDialog`, `CreateDialog`, `DialogFrame`, `SplitDialogFrame`, the CrudConfig `dialogs.view|edit|create` entries and `DialogHeaderConfig` (the dialog's prop wins). It reaches `DialogDefaultsProvider` `headerActions` as `ctx.helpKey`, so an app-wide help button knows the dialog's topic.
- `DialogFrame` and `SplitDialogFrame` render header actions in their default header: their own `actions?: ReactNode`, else the `DialogDefaultsProvider` default, asked with the new `mode: 'frame'`. `renderHeader` still owns the whole header.
- `HelpDrawer` `size?: 'md' | 'lg' | 'xl'` (448, 576 or 672 px from `sm` up; default `'md'`, unchanged).
- `HelpArticle.href?: string` shows an "Open as page" icon link next to the title.
- `HelpArticle.content?: ReactNode`, a free-form body after the summary (not numbered, not muted); `steps` is now optional.
- `HelpDrawer` opened over a modal dialog returns focus to where it was in the dialog when it closes (it fell to `<body>`).
