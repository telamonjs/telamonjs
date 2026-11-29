---
'@telamonjs/ui': minor
---

`DialogDefaultsProvider` sets app-wide dialog header actions (e.g. a help button) once:
`headerActions({ mode, title, item })` renders in every library dialog header — the
CrudConfig view/edit/create dialogs (with or without `headerConfig`), `ViewDialog`,
`EditDialog`, `CreateDialog`, `ViewPortalDialog` (`mode: 'portal'`) and any
`DialogHeaderContent`. A dialog's own actions replace the default: `headerConfig.actions`,
then the new `actions` prop of `ViewDialog` / `ViewPortalDialog`; `null` hides it.
