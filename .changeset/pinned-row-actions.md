---
'@telamonjs/ui': minor
---

The row actions stay in view when a list is wider than its box. In `ListPage`, `InfiniteList` and `DataTable` (reorderable lists included), the column built from the row actions is pinned to the right edge while the table scrolls sideways, with a thin line on its left while other columns are hidden behind it. Before, the buttons and the "⋯" menu could be past the right edge with nothing to show they existed.

- A table that fits looks the same as before, and so do the cards on phones.
- The column is not pinned when it takes more than half of the width, such as several inline buttons on a phone: the other columns could not be read.
- A column of your own with the id `actions` is not pinned.
