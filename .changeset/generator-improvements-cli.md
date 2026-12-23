---
'@telamonjs/cli': minor
---

Regenerate your modules after updating (`telamonjs generate module`). Output only changes for definitions the first item describes.

- **Fix: an `enum` used as `display` shows its label, not the code**, in dialog titles, the detail header, the delete confirmation, the drag label, and wherever another module shows it through a `ref` (column, subtitle, stats, detail fields, select and filter options). Such a module needs `@telamonjs/ui` 1.74.0 or later. Check texts of your own that worked around the code, such as a title in `config.custom.tsx`.
- **Fix: a generated tab pointed at your own component in `tabs.ts` keeps your import.** The run no longer adds the import of the generated component back, nor does `--check` ask for it. If you kept that unused import to satisfy `--check`, delete it.
- **`telamonjs lint`: the rule `actions-icon-tooltip` is gone.** `actionsConfig.standard.view/edit/delete` may be `true`, or an object with only what you change: `DataTableActions` has a default icon, tooltip and delete confirmation. A `custom` action still needs an `icon` and a `tooltip` or `label` of its own. Remove the rule's name from any script that filters the report.
- **Date range filters**: `list.filters` accepts `date` and `datetime` fields and `createdAt`. Each is a range of the Filters panel with shortcuts, sent as `<field>From` and `<field>To` (`createdFrom`, `createdTo`), both inclusive, in the list and in the status counts; a value that is not a date answers 400. They need `@telamonjs/ui` 1.74.0 or later. If you wrote such a filter by hand in `config.custom.tsx` and `listWhere`, you can delete it.
