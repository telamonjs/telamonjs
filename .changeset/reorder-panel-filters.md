---
'@telamonjs/ui': minor
---

`list.reorder` is now off while a filter of the Filters panel (`activeFilters`) hides rows, as it already was with a toolbar filter, so a partial order is no longer saved. The `within` filter stays allowed, named by its URL param or its API key, and `partial: true` still reorders under any filter. `disabled: false` no longer skips these checks. `ActiveFilterChip` has two new optional fields, filled by `useUrlFilters`: `apiKey`, and `isAll` for a filter's explicit "all", which hides no row.
