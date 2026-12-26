---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The title of a page that is only a list can sit in the list's own row, with no `AdminHeader` above it: `list.toolbar.title`, with `icon` and `titleAddon` (the app's own `titleAddon` of `AdminHeaderDefaultsProvider` applies too). It is the `h1`, or an `h2` in an `embedded` list, and does not show in a section, where the tab names the list. A long title ends in an ellipsis before any other control collapses, and below `lg` it has a line of its own.

`toolbarEnd` on `ListPage` puts a control of the app at the end of the row, after refresh, the "⋯" menu and the create button.
