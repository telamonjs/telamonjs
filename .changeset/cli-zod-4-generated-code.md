---
'@telamonjs/cli': minor
---

What `generate crud`, `generate module` and `add admin` write works on zod 3 and on zod 4, with no change in the generated code: its type check and its schemas now run on both. One route of `add admin parameters` was wrong on zod 4 and is fixed: a `PATCH` that names one field no longer puts the type and the visibility of the parameter back to their defaults (zod 4 fills the `.default()` of a `.partial()` schema). An app that already has the module and moves to zod 4 changes `src/app/api/parameters/[id]/route.ts` by hand, see the zod 4 guide.
