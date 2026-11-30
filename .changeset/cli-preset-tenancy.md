---
'@telamonjs/cli': minor
---

`generate module`: a preset can scope a multi-tenant app with official options, without replacing templates.

- `service.where` slot: properties of the new `scope()` hook of the generated service, ANDed into the `where` of list, read, update and delete.
- `model.unique(columns, mod)`: rewrites the columns of every unique (e.g. a tenant column first); the `@@unique` and the 409 mapping follow.
- `parentWhere(field, mod)`: properties added to the lookup of a ref's parent, now the protected `findParent()` hook. Create and update check every ref's parent (400 when the caller cannot see it), and a list filter answers 404 as before. `field.ref.meta` holds a generated parent's `meta`.
- `model.inverse(mod)`: the other side of a relation a preset adds to a hand-written model, inserted into that model. A ref to a hand-written parent takes the same path: its inverse line is inserted instead of reported.
- Unique violations answer their 409 message through `@prisma/adapter-pg`, which reports the constraint name instead of `meta.target`.
- The integration harness of a new app loads `.env` with dotenv (Jest does not see `process.loadEnvFile()`), imports `PrismaService` inside `startApi()` and disconnects the client in `close()`, so Jest exits. The harness is owned: an existing app applies the same three changes by hand.
