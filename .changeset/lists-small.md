---
'@telamonjs/ui': minor
---

Lists, small ones:

- `list.onExport` also gets `visibleColumns`, the ids of the columns on the screen, in order: `onExport: ({ params, visibleColumns }, format) => …`.
- `confirmDialog` of a bulk action takes `icon`, `iconColor` and `subtitle`, as the one of a row action does.
- `SelectGroup` and `SelectLabel` are exported by the root.
- **The default changes**: the export of `DataTable` leaves out the columns hidden in its column chooser, as the one of `ListPage` does.
- **The default changes**: a text typed in the "Filters" panel is applied when the panel is closed with Esc or a click outside. Without `toolbar.filtersMenu` it was lost.
- **The default changes**: `DataTable enableRowSelection` selects. Without `enableSelection`, its checkboxes did nothing.
- **The default changes**: a destructive action is red in the "⋯" menu of a row and of the bulk bar, the delete of the list included.
