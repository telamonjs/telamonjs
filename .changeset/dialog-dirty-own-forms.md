---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`useDialogDirty(dirty)`: a form of your own inside a library dialog (a section of `ViewPortalDialog`, `renderContent` of `ViewDialog`, a field of the create and edit dialogs) says that it holds unsaved changes, and the dialog asks "discard changes?" before they are lost: X, Esc, a click outside, "Close", "Edit", another section, previous and next, a link, Back, closing the tab.

- The dialog asks while any of the components that call it is dirty. One that says `false`, or leaves the screen, clears only its own mark.
- Pass `false` once saved. A `router.push` right after it does not ask.
- `ViewDialog` has the same guard as the other dialogs now. Without `useDialogDirty` in its content nothing changes.
- Outside a dialog it does nothing: there it is `useUnsavedChangesGuard({ page: true })`.
