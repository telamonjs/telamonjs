---
'@telamonjs/cli': minor
---

`generate module`: every generated list now opens a view dialog on a row click (and from an eye button), `readOnly` and `insertOnly` modules included, showing the record's fields read-only with edit and delete in its footer when the row allows them. The view, edit and create dialogs share a rich `headerConfig` built from the definition: the menu icon (or the parent's), the record's display field and a second column, the `list.status` value as a badge toned like its button. Two new optional definition keys: `color` (the header icon color, a ui `ColorPreset`) and `view: { stats }` (up to 4 fields as stat cards in the view header). Everything stays overridable in `config.custom.tsx`. Regenerate to pick it up.
