---
'@telamonjs/ui': minor
---

Admin screens fit a phone (below 768px) out of the box; desktop is unchanged.

- Dialogs fill the screen: create, edit and view (including the ListPage row-click view dialog), `DialogFrame` and `SplitDialogFrame`. The header with the title and a 40px close button never scrolls, the footer stays at the bottom, and the iOS safe areas are respected, so the title no longer hides under Safari's toolbar. `forceDesktopMode` still keeps a centered dialog.
- A `headerConfig` header shows the record (title, subtitle, badge) first and its stats as a compact strip that fits the width.
- Dialog footers fit one row: the view dialog shows a trash icon (labelled with the full delete text) and a full-width Edit, without Close; create/edit forms drop Cancel and the submit button takes the row. The header close button closes.
- The ListPage toolbar is two rows: search plus a Filters button (with the active count) that opens a sheet with every non-status filter, then the status buttons, icon-only Export and Refresh, and the create button with its label.
- `AdminHeader` is one line: no description, no fullscreen toggle.
- Mobile cards (`list.mobile: 'cards'`) are more compact, and a column with the new `meta.mobile: 'badge'` shows its status in the card's top row.
