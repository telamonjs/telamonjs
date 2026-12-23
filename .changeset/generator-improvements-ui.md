---
'@telamonjs/ui': minor
---

- The title function of a dialog (`dialogs.view.title`, `dialogs.edit.title`) and `list.reorder.getLabel` may return a `msg()`, as the header's title already could. The `load` of a `useUrlFilters` options filter may return items whose `label` is a `msg()`.
- `BarChart` (and `BarChartLazy`) take `height='auto'`: with `layout='vertical'` the height follows the number of bars, from a minimum of 120px. The default stays 300.
