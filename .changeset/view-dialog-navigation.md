---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The view dialog walks the list: `dialogs.view.navigation: true` adds previous and next buttons beside the close button (and Alt+Up / Alt+Down), also in the portal view and on a phone. An infinite list loads its next page at the last loaded row, the URL follows with `replace` (Back leaves the dialog), and the portal keeps the open section and asks before leaving unsaved changes. Off by default. Standalone, `ViewDialog`, `ViewPortalDialog` and `CrudViewDialog` take `navigation={{ onPrevious, onNext, loading }}` (new type `ViewDialogNavigation`).

`useDialogData` has a `keepPrevious` option and returns `dataId`, and drops the answer of an id that is no longer the one asked for (it could replace the current record). `useUnsavedChangesGuard` gives the focus back to where it was when its question closes.
