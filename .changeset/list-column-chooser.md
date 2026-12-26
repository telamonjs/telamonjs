---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`toolbar.showColumns`: a "Columns" button on infinite, embedded and reorderable lists, where the user hides columns, as the paginated table already had. A hidden column leaves the table, the cards of a phone and the exported file. In one list (`list.toolbar`) or in every one (`<ListDefaultsProvider toolbar={{ showColumns: true }}>`).

- The choice is kept per table (`tableId`) while the app is open, in the same place as the paginated table's.
- `enableHiding: false` keeps a column out of the chooser. The selection and the actions always show; `meta.exportOnly` columns are always exported.
