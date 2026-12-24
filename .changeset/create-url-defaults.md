---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

A link opens the create dialog already filled: `dialogs.create.urlDefaults: ['type', 'client']` lets `?create=1&type=visit&client=7` fill those fields, and only those. The values are converted by the type of each field (an invalid one, or an option that does not exist, is ignored), win over `defaultValues`, and leave the address with `create` when the dialog closes. Without `urlDefaults` the address fills nothing.
