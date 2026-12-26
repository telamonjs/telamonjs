---
'@telamonjs/ui': patch
---

The toolbar of a `ListPage`:

- With `toolbar.title`, a row that does not fit moves the counter, Export and Refresh into the "⋯" menu before the title is cut and before the `select` filters leave the row. Before, the title was cut with the counter still there.
- From 768 to 1023 px it is one row that collapses as it does on a desktop, instead of a grid of up to five lines. Controls of your own in `toolbarPrepend` and `toolbarContent` sit in that row too.
- It no longer stays collapsed on a wide screen after passing through a phone width (a small tablet that turns).
- `TabToolbar` has `actionsFirst`: with `collapse='auto'`, the page's actions leave the row before the `Secondary` controls.
- `TabToolbar.PeriodSelector` takes `icon={null}` to show no icon.
