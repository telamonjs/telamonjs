---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`dialogs.create.renderContent: ({ close, created }) => <Flow />` puts content of the app in the create dialog, in place of the form: for a create that is a small flow of its own (find a person, then fill).

The frame, the title or rich header, `urlParam`, `maximizable`, `permissions.create` and the question about unsaved changes (with `useDialogDirty` inside) are the library's. There is no footer, and neither `form` nor `mutations.create` is needed, so a `ReadOnlyCrudConfig` takes it too. `await created()` closes the dialog and refreshes the list, without a message; `close()` is Cancel. `CreateDialog` has the same prop. New type: `CreateDialogContentApi`.

In types only: `dialogs.create.renderContent` had the signature of the view dialog, `(item) => ...`, and was never called.
