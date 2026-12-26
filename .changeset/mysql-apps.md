---
'@telamonjs/cli': patch
---

Apps on MySQL:

- The search of the users and roles lists works in new apps, and so does the one of `add admin audit`, `add admin parameters`, `generate crud` and `generate module`. The queries asked for `mode: 'insensitive'`, which the Prisma client of MySQL refuses at run time (`Unknown argument mode`) even when the types pass. They no longer do; the default collation of MySQL already ignores the case. **In an app on MySQL you already have**, remove `mode: 'insensitive'` from the `where` of `api/usuarios` and `api/roles` (or `modules/usuarios` and `modules/roles`), and run `generate module` again.
- `add admin invitations` stops before writing any file: its model keeps the roles in a `String[]` column, which Prisma does not have on MySQL.
- `generate module` stops the same way, naming the fields, for an enum with `multiple`, a list column in `server.fields` and a `unique.where`. A `datetime` is a plain `DateTime` there, without `@db.Timestamptz(3)`.

On PostgreSQL nothing changes.
