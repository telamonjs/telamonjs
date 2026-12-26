---
'@telamonjs/cli': minor
---

`generate module`: `spec.remove` in a definition says how a row of the module is deleted after the generated specs, in every spec that creates one (its own, its parents' and its children's), instead of a `removers` entry written module by module in a preset. It is one expression with `api`, `id` and `tokens` in scope: `spec: { remove: 'api.prisma.invoice.deleteMany({ where: { id } })' }`.

With it, the module's own spec no longer calls DELETE as the writer: the service decides what DELETE answers, so that case and "refuses to delete a row that has ..." become one `it.todo` for the owned `<name>.spec.ts`. Use it when your service refuses DELETE. An entry set in the `spec.setup` slot of a preset still works and wins over `spec.remove`. Definitions without it generate the same files.
