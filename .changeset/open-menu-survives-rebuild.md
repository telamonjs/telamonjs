---
'@telamonjs/ui': patch
---

An open "⋯" menu no longer closes by itself. The row menu of `ListPage`, `DataTable`, `InfiniteList` and `SubList`, and the confirmation opened from it, stay open when the config is rebuilt (a query that arrives, a count that refreshes). The selection checkboxes and the sort buttons of `SubList` keep the focus too. In `DetailHeader`, the open menu of a `HeaderAction` stays when late stats or badges make the row too narrow: the action moves to "More actions" after the menu closes.
