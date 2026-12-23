---
'@telamonjs/ui': minor
---

Rows that open in place: `expand` in `InfiniteList`, `DataTable` and `list.expand` of a `CrudConfig`. An arrow column opens the row and `expand.render` shows what goes under it, mounted only while the row is open, so a `useQuery` inside loads on demand. A click on the rest of the row keeps doing what it did.

- `layout: 'content'` (default) is one block across the visible width of the table; `layout: 'rows'` returns the new `SubRow`s, aligned to the table's columns.
- `mode: 'single'` keeps one row open; `expandedIds` and `onExpandedChange` control the open rows, from the URL for example; `canExpand` leaves out the rows with nothing to show.
- On mobile cards the same content opens inside the card.
- `DataTable`: `enableExpandableRows` and `expandableRowContent` keep working and are deprecated in favor of `expand`. Their arrow is now always the first column (after the checkbox; it used to come after the first data column in a table without selection), has a translated name and `aria-expanded`, and also works in the cards view.
- On a list with `reorder`, `expand` is ignored with a development warning.
