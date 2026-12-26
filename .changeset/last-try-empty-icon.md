---
'@telamonjs/ui': minor
---

- **The default changes:** a `ListPage` that failed to load says when it last tried ("Last try at 14:32:05"), so that a click on "Try again" that fails again is seen to have tried. `QueryErrorState`, `DataTable` and `InfiniteList` show the same with `errorAt` (the query's `errorUpdatedAt`); without it they are as before.
- `EmptyState` takes `actionIcon`, the icon of its button: "+" as before when left out, `null` for none.

For the tests of an app: an empty `ListPage` shows two create buttons with the same name, the one of the toolbar and the one of the empty state (the second came in 1.75). Find the first by its test id, `toolbar-add-button`.
