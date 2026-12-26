---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

**A list with `list.reorder` now looks like every other list by default**: the compact header (`uppercaseHeaders` honoured), rows as high as the others', zebra, no frame, a narrow column for the handle, and the header still while the rows scroll. It has the status bar, with the count, `footerContent` and, for who can reorder, "Drag the rows to reorder them", or the reason when dragging is off (a filter, a search, `disabled: '...'`).

- **On phones it is a table with handles**, not cards without them. `list.mobile: 'cards'` brings the cards back.
- **`list.frame: true`** (or `<ListDefaultsProvider frame>`) keeps the previous look: the frame, the taller rows, cards on phones and no status bar.
- **Its bulk actions work**: they appear over the rows when some are selected. Before, the list had the checkboxes and nowhere to run the actions.
- Loading, empty and failed states are those of an infinite list. When a refetch fails, the rows stay on screen.
- Lists without `reorder` do not change.

`generate module` accepts `list.footer` together with `list.reorder`, now that the list has a status bar.
