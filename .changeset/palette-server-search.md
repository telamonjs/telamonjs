---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The command palette can search records on the server. `search: { load, minLength? }` on `CommandPalette`, or `commandPalette={{ search }}` on `AdminShell`: `load(query, signal)` returns items that show before the screens, in their groups and in the order received, while the screens stay filtered as before. The request waits 250 ms after the last key, the previous one is aborted, and a late answer is never shown; a line under the list says when it is searching or could not search, with the screens still usable. With `navigation.onSearch` the app's own search still replaces the palette.

`description` on an item is a second, muted text. The palette now opens near the top of the screen instead of the center, so it stays in place when the number of items changes. A palette without `search` still needs no `QueryClientProvider`.
