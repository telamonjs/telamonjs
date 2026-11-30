---
'@telamonjs/cli': minor
---

`generate module`: options for the generated integration spec and insert-only modules.

- `spec: { body?, change? }` in a definition: JS expression source. `body`, an object, is merged over the generated create body wherever the module's body is built (its own spec and the specs that create it as a parent or child); `change` replaces the PATCH body of its CRUD case.
- `insertOnly: true` in a definition: no update or delete in the service base, controller, REST client and web config. PATCH and DELETE answer 404 (no route); the spec asserts it and that the row survives, and removes the module's rows through Prisma after the suite.
- `specParentWhere(field, mod)` preset hook: properties added to the `where` with which the spec picks a row of a hand-written parent (e.g. `tenantId: api.tenantId,`). Presets compose.
- The spec's sample dates, decimals and coordinates vary per call, so a unique with them holds when a case adds a sibling. A regenerated spec changes accordingly.
- `own` also takes API files over, the generated spec included: `own: ['<name>.int.spec.ts']`.
- The warning that a hand-written model needs the other side of a relation is printed only when no schema file (nested folders included) nor shared-line target has that line.
