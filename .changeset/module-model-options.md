---
'@telamonjs/cli': minor
---

`generate module` definitions cover richer models without preset workarounds:

- `server: { fields }`: Prisma columns only the server writes. They are in the model, omitted (`omit`) from every query of the service base, and absent from the DTOs, the form, the domain type and the API output; the owned service sets them in `beforeCreate` / `beforeUpdate`.
- `index`: non-unique `@@index`es of fields, server columns or timestamps.
- `unique[].where`: a partial unique (`@@unique([...], where: { status: "active" })`), which needs Prisma's `partialIndexes` preview feature; the run warns when the schema does not enable it. `unique` also accepts server columns.
- A `ref` to the module itself (a tree): a named, optional relation with its other side on the same model; an update cannot make a row its own parent.
- `parent` takes an array: a join module is a tab on each parent's detail page (`<name>ConfigFor<Field>`, `<Name>For<Field>Tab`, `tabFor.<field>` messages). The single-object form is unchanged.
- `display` can name a required `ref`: dialog titles, the detail header and the selects of a ref to the module show the parent's display.
- The service base has a `listWhere(query)` hook, ANDed with `scope()` and the filters, for a list query parameter of the app's own.

The normalized module presets read gains `server`, `index`, `parents` and `unique[].where`; `ResolvedRef` gains `displayField`.
