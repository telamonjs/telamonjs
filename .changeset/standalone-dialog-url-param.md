---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`urlParam` on `ViewDialog`, `ViewPortalDialog`, `EditDialog`, `CreateDialog`, `CrudViewDialog` and `CrudEditDialog`: a dialog that your own page opens by the address (`?view=<id>`), outside a `ListPage`, names its query param, and the browser's Back asks before it closes the dialog with unsaved changes. Before, what was typed was lost without a question. It covers `useDialogDirty`, the section forms of the portal and the dialogs opened inside this one. The dialogs of a `ListPage` are as before.
