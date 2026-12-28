---
'@telamonjs/cli': minor
---

`generate module`: in the tab of a parent, the create dialog shows the name of that parent as its subtitle ("New task" / "Website redesign"), in place of the module's `description`. The tab reads the record the detail page has already loaded, with no request of its own, and the name is the parent's `display`: the label of an enum, a date in the app's language or the name a `ref` shows. Until the record arrives, and in the module's own list, the dialog is as before.

The factory in `config.tsx` takes the name as an optional second argument, `tasksConfigFor(projectId, name)`. An app that owns that `config.tsx` adds the argument to its factory before generating the tab again.
