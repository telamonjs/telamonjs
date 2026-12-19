---
'@telamonjs/ui': minor
---

Master-detail and empty-state gaps: `FlatTable` and `InfiniteList` take `isRowSelected(row)` to mark the open record's row (`aria-selected`, `data-state="selected"`, selected background); `list.emptyDescriptionReadOnly` is the empty-state text for users who can't create, while `emptyDescription` stays the one for users who can; a toolbar filter on its `defaultValue` no longer counts as filtered, so an empty list opened on it shows its own empty texts instead of "No results found"; `DetailCard` without `icon` renders no placeholder circle.
