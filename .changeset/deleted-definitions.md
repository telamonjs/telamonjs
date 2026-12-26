---
'@telamonjs/cli': minor
---

`generate module` and `--check` name what a deleted definition left in the app, by file: its generated files, its Prisma model and the other side of its relations, and its lines in `app.module.ts`, the permission catalog, the menu and the parents' `tabs.ts`. A permission is named only when no other definition nor file of the API uses it.

Nothing is removed and the exit code does not change. If you kept the generated files of a definition you deleted on purpose, take their two header lines out and they are no longer named.
