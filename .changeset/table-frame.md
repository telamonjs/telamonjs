---
'@telamonjs/ui': minor
---

`frame={false}` takes the border, the rounded corners and the card background off a `DataTable`: it goes edge to edge, with only the lines between rows. For one list, `list.frame: false` in the config; for the whole app, `<ListDefaultsProvider frame={false}>`. The default does not change.
