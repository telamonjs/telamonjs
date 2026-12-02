---
'@telamonjs/ui': minor
---

- New `CrudEditDialog`: the edit dialog a `CrudConfig` declares, standalone. It takes the config and wires it as `ListPage` does (form sections, validation, `dialogs.edit` title, header, size and locked fields, `mutations.getForEdit` and `mutations.update`), so a detail page that passes the module's final config follows every customization of it. `ListPage` now opens its edit dialog through it.
- Fix: `form.useTabs` is honored. It was declared and documented but never read; the edit and create dialogs now use `dialogs.edit.useTabs ?? form.useTabs` (and `dialogs.create.useTabs ?? form.useTabs`).
- Fix: `EditDialog` no longer renders a function `title` as a React child while the record loads (a deep link to `?edit=<id>` has no list row). It shows the loading text until the record is there, then calls the function, as `ViewDialog` already did.
