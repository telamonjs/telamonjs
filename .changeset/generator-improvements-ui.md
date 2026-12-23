---
'@telamonjs/ui': minor
---

- The title function of a dialog (`dialogs.view.title`, `dialogs.edit.title`) and `list.reorder.getLabel` may return a `msg()`, as the header's title already could. The `load` of a `useUrlFilters` options filter may return items whose `label` is a `msg()`.
- `BarChart` (and `BarChartLazy`) take `height='auto'`: with `layout='vertical'` the height follows the number of bars, from a minimum of 120px. The default stays 300.
- A `?tab=` that names a tab the user may not see is replaced in the URL by the tab shown (the launcher, in a portal), without a history entry and keeping the other params. It covers `ContentTabs`, `AdminTabs`, `ContentPortal` and `AdminPortal` with a `permission` on the tab and `onValueChange={setTab}` straight from `useTabUrlSync`; a wrapped callback keeps the old behavior. While the `PermissionsProvider`'s checker denies everything (the session is loading) the link is left alone.
