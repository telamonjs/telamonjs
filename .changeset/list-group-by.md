---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

A list shows its rows under headings: `list.groupBy: { key, label }` in a `CrudConfig`, `groupBy` in `InfiniteList`. A heading comes whenever `key` changes from one row to the next (by week, by client); `label` gets the key and the loaded rows of the group and answers a text, a `msg()` or a node. It works with infinite scroll, selection, `expand`, the fixed actions column and the mobile cards.

The order comes from the server: the list neither sorts nor gathers the rows. The paginated table and a list with `reorder` ignore it, with a warning in development. New type: `RowGroupConfig`.
