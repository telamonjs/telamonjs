---
'@telamonjs/ui': minor
---

The arrow of a row that opens in place (`expand`) is named by the record: "Details: Order 42", no longer "Details: Open Order 42". New `expand.rowLabel` sets that name; without it the arrow uses the title of the view dialog (also when the list has its own `onRowClick` or `rowHref`), then the `actionsConfig.rowLabelKey` field, then `name`, `title`, `label` or `description`. The `rowLabel` of `InfiniteList` and `DataTable` names only the row.
