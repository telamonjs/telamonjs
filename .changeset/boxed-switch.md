---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`boxed: true` on a `boolean` field shows a bordered row: label and description at the left, switch at the right, and a click anywhere on it toggles. `<DialogDefaultsProvider boxedSwitches>` does it in every form of the app; a field's own `boxed` wins. Without either nothing changes.

Fixed on the way: the description of a `boolean` field is read by a screen reader and toggles the switch when clicked, and a `msg()` in it works in `WizardForm` and `ZustandForm`.
