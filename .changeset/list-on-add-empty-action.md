---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`ListPage` needs less around the create button and for lists that only read:

- `list.onAdd` is what the create button does (toolbar and empty state) instead of opening `dialogs.create`: go to a page, open your own dialog. The button shows without `dialogs.create`; `permissions.create` still hides it.
- `list.emptyAction` replaces the create button of a list with no rows (`null` for nothing there). With a search or filter active, "Clear search and filters" stays.
- `ReadOnlyCrudConfig<T>` is the config of a list that only reads, without `form` and `mutations`. `ListPage` and `withScope` take it. `CrudConfig` still promises `mutations`, so code that reads `config.mutations.getForView` keeps compiling.
- `ListPageProps` is exported.
