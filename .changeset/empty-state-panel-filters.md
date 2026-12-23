---
'@telamonjs/ui': minor
---

An empty `ListPage` with an active filter of the Filters panel (`activeFilters`) now says "No results found" instead of inviting the user to add the first record. A filter on its default does not count, as with the toolbar filters: `useUrlFilters` marks those chips, and `ActiveFilterChip` has a new optional `isDefault` for the chips you build yourself.
