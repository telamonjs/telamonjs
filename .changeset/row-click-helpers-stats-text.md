---
'@telamonjs/ui': minor
---

- `list.onRowClick` receives `{ setParams }` (from `useUrlSync`) as its second argument, so a config can open its own URL param without a hook: `(row, { setParams }) => setParams({ order: row.id })`.
- `TabToolbar.StatsPills`: `value` takes a text (`'2 h 08 min'`), shown as is, and a pill takes a `title` tooltip. Numbers are still formatted for the locale.
