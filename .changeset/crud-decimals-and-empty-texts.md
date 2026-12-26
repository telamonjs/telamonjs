---
'@telamonjs/cli': patch
---

`generate crud`: a `Float` or `Decimal` column gets a `float` field, with the `scale` of its `@db.Decimal(p, s)`. Before, it was a `number` field, which takes no decimal separator: `12.5` could not be typed. An optional text left empty is saved as `null`, where the form (and the route) refused it: a record with an optional password, which opens empty on edit, could not be saved. An empty optional password keeps the one the record has. Generated code is yours: in a module you already have, change these fields by hand.
