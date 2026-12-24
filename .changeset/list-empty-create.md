---
'@telamonjs/ui': minor
---

An empty `ListPage` shows the create button under its texts, with the action, the text and the permission of the toolbar's button; `toolbar.showAdd: false` hides both. This is on by default in every list with `dialogs.create`; the paginated table's empty state, which already had an "Add item" button, now follows the same rules. `list.errorTitle` replaces the "Failed to load data" title of the error state (`errorTitle` in `InfiniteList` and `DataTable`).
