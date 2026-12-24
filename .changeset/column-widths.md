---
'@telamonjs/ui': minor
---

Column widths in lists (`InfiniteList`, `DataTable`, `ListPage`): `size` fixes a column in px, and `meta: { grow: true }` makes one column take the width the others leave, down to 128 px or its `size`. Both cut a longer text with an ellipsis. `size` had no effect before: a column that already sets it now gets that width. The loading rows of `DataTable` also have a cell under every header, the checkbox and actions columns included.
