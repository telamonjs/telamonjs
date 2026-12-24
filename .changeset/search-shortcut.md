---
'@telamonjs/ui': minor
---

Default change in the rail layout of `AdminShell`: with `navigation.onSearch` set, Cmd/Ctrl+K runs it, as the search button already did, instead of opening the built-in command palette. An app that listened to the shortcut itself to open its search should drop that listener. Without `onSearch` the palette opens as before.

The search button names the shortcut of the system: ⌘K on a Mac, Ctrl+K elsewhere. The message `telamonjs.shell.search` now takes `{shortcut}`; an app's own text for it keeps working.
