---
'@telamonjs/cli': minor
---

`generate module` output, cleaner by default (regenerate to get it):

- Row actions: one inline action at most. A module with `detail` keeps the "Open record" arrow inline and moves view, edit and delete to the row's "..." menu; the view dialog's header offers "Open record" too. Without `detail`, every row action is in the menu. A row click still opens the view; `config.custom.tsx` can set `actionsConfig.display: { mode: 'inline' }` for the old buttons.
- The view dialog's body and the hub's data tab show labels above values, and leave out empty fields and the fields the header already shows (display, subtitle, status, stats).
- The detail hub's header is the dialogs' header (title, subtitle, status badge with `statusTones`, stats), with an Edit button for users with the write permission that opens the list's edit dialog on the page and refetches the record. `config.tsx` now exports `header`.
- New definition key `label.new`: the create dialog's title (`'New order'`), written to every locale as `<name>.new`; without it the title stays `label.one`.
- The generated `counter` message has an `=0` branch in the plural form (pt-BR read "0 item"); the app templates' counters too.

The generated code needs `@telamonjs/ui` features of this release (`DetailCard` `layout`/`hideEmpty`, `telamonjs.common.openRecord`, `EditDialog` values without `id`): the template's ui pin is bumped by `pnpm version-packages`; an existing app upgrades `@telamonjs/ui` before regenerating.
