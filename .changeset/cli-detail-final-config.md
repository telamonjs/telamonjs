---
'@telamonjs/cli': patch
---

`generate module`: the detail page follows `config.custom.tsx`.

- `[id]/page.tsx` reads the list's final config (the one `customize()` returns): its header is `dialogs.view.headerConfig` (else the base `header`), its record comes from `mutations.getForView` (else the client's `getById`), and Edit opens `CrudEditDialog` with the config, so the edit dialog's sections, `useTabs`, header, size, `getForEdit` and `update` match the list's. A dialog customized once shows the same on the list and on the detail page. The data tab reads the same record query.
- The detail header's Edit is the primary button, with the `Pencil` icon.
- The data tab gets the padding of the other tab contents (`p-4 lg:p-6`) instead of touching the edges.
- The view dialog's "Open record" button carries the `ArrowRight` icon of the row action; the template app's icon registry gains `ArrowRight` (an app scaffolded before this release resolves it to a circle until it adds `ArrowRight` to `src/lib/icons.ts`).

Regenerated detail pages import `CrudEditDialog`, so they need the `@telamonjs/ui` release that adds it.
