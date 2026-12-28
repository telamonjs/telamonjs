---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

Options for the look of a list's toolbar, also in `<ListDefaultsProvider toolbar>`:

- `toolbar.filterIcon: false`: no funnel on the `select` filters, before their label (`filterIcon` on `TabToolbar.FilterSelect` and `TabToolbar.FilterButtons`).
- `toolbar.filterSeparators: false`: no thin line between the filters.
- `showAll: 'start'` on a status filter: "All" is the first button. `true` keeps it last.

`AuditChangesViewer` takes `emptyValue`, what `null` and an empty text read as.

Fixes: the description of `EmptyState` is up to 24rem wide (it was 200 px, four lines for a sentence), and a value cut in a `SelectTrigger` starts at the left instead of being centred, and no longer shrinks the arrow.
