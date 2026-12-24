---
'@telamonjs/ui': minor
---

New `'radio'` field type: one of a few options, all in sight. The options come from `loadField`, as in `relationship`, with `dependsOn` too, and the form keeps the option's own value (a number stays a number). It works in every form (`AdminForm`, the dialogs of a `CrudConfig`, the steps of a `wizard` field), and `inputs` of `ConfirmActionDialog` and `confirmDialog` also take `type: 'radio'`, with `options`.
