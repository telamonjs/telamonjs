---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The create dialog can have more submit buttons: `dialogs.create.submitActions: [{ label, values, onSuccess, permission, keepOpen }]`, before the main one. `values` go over the form's before validation ("Publish"), `onSuccess` gets the created record ("Save and open"), `keepOpen` starts a new form with the default values ("Save and new"). One submit at a time, the spinner is on the pressed button, and Enter still uses the main one. `CreateDialog` takes `submitActions` too. New types: `DialogSubmitAction`, `CreateDialogConfig` (the type of `dialogs.create`).
