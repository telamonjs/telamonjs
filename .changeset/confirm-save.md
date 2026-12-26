---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

A question before saving, only for some values: `dialogs.edit.confirmSave: (values, item) => ({ title, description, confirmText }) | null` and `dialogs.create.confirmSave: values => ...`.

It runs after the validation and before the request, with every submit button (`submitActions` too). Confirming saves; Cancel sends nothing and leaves the form as it was, with the focus back on the button. The question is a `ConfirmActionDialog`, so it follows the app's `confirmHeader`. `EditDialog` and `CreateDialog` have the same prop, and `AdminForm`, `EditForm` and `CreateForm` take `confirmSave: values => ...`. New types: `ConfirmSaveConfig` and `EditDialogConfig`.
