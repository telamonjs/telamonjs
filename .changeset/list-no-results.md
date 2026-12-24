---
'@telamonjs/ui': minor
---

A `ListPage` with no results now names the search term ("No results for “acme”") and offers "Clear search and filters", in the infinite list, the cards and the paginated table. It empties the search, returns the toolbar filters to their `defaultValue` and calls `onClearFilters` for the Filters panel. `InfiniteList` and `DataTable` take `emptyAction`, a button under the empty-state texts.
