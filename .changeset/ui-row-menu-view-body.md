---
'@telamonjs/ui': minor
---

- `DetailCard` gets `layout` (the label/value arrangement of every field) and `hideEmpty` (leaves out the fields valued `null`, `undefined` or `''`; `false` and `0` stay). `DetailField`'s `layout` gets `'vertical'`: the label above the value.
- `DialogHeaderContent` accepts an entity interface as is (no `Record<string, unknown>` constraint), so a detail page can render its record with the dialogs' header.
- New library message `telamonjs.common.openRecord` ("Open record").
- Fix: `DataTableActions` no longer shows the "..." trigger when every menu action of the row is hidden by `visible` (it opened an empty menu).
- Fix: `EditDialog` no longer passes `id` in the values of `onSubmitValues`, inside or outside `ListPage`: a whitelisted PATCH body refused it. The record's id now comes as the second argument, `onSubmitValues(values, { id })`. A standalone `EditDialog` that read `values.id` must read it from that argument (or from its own `id` prop).
