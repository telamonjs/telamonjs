---
'@telamonjs/ui': patch
---

A click on the label above a field goes to the field, in every field type of `AdminForm`, `WizardForm` and `ZustandForm`: before, only `file` and an app's own field with the name as its `id` got it. It focuses and nothing more (a switch does not turn, a list does not open), and stays in its own form when the page has another one with the same field. The `time` and `fileupload` fields say their label to a screen reader (`TimePicker` and `FileUpload` take `aria-label`).
