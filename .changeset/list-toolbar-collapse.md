---
'@telamonjs/ui': minor
---

A `ListPage` toolbar no longer hides Refresh, Add or Export off the right edge on a desktop width where the row does not fit (a side panel open): its `select` filters move into the Filters panel (the badge counts the ones in use) while search, status buttons and actions stay. `list.toolbar.collapse: false` keeps the old sideways scroll. `TabToolbar` adds `onCollapsedChange`, and finds `TabToolbar.Secondary` inside fragments.
