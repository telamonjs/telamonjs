---
'@telamonjs/cli': minor
---

`generate module` takes more field types: `datetime` (`DateTime @db.Timestamptz(3)`, an ISO 8601 string with an offset on the wire, a date-time field in the form), `money` (integer cents in an `Int`, edited as currency in units, shown in the field's `currency` or the app's), `json` (`Json`, `unknown` on the wire, edited as JSON text, no list column by default) and `enum` with `multiple: true` (`String[]`, a multiselect, the labels joined in the list, filtered with `has`). `int`, `decimal` and `money` take `min` and `max`: DTO `@Min`/`@Max`, the form's schema, the domain limits and integration spec values inside the range. A `json` field or a multiple enum cannot be the `display`, part of a `unique` or the list's sort. Preset field kinds can build on `money`, `datetime` and `json` and set `min`, `max` and `currency`.
