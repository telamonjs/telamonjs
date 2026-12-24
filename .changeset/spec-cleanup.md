---
'@telamonjs/cli': minor
---

The integration spec of `generate module` leaves no rows behind. It deletes every row it created through Prisma, newest first; it used the DELETE route before and ignored the answer, so a service that refuses DELETE (a 409 of a business rule) or a foreign key left rows, and their parents, in the test database without a word.

A row that cannot be deleted no longer stops the others, and the suite now fails at the end with its module, id and reason. That can turn a green suite red: rows your own code creates and that point at the spec's rows are named there. Say how to delete them in the `spec.setup` slot, where `removers` is now in scope: `removers['invoices'] = async (id) => { ... }`.

If the app's Prisma client is extended for soft deletion, the rows are marked, not deleted: return the plain client as `prisma` in `apps/api/test/int-harness.ts` to really delete them.

Regenerate the modules (`pnpm telamonjs generate module`) to get it.
