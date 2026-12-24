---
'@telamonjs/cli': patch
---

A new monorepo app starts with a versioned migration: the quick start (the final message of `create --monorepo`, the README, the guides) says `db:migrate --name init` instead of `db:push`. After `db:push` no migration was recorded, and the first `db:migrate` of a module reported drift and offered to reset the database. `db:push` stays for throwaway prototypes.

`db:migrate`, in the monorepo and in the single app, now runs `prisma generate` first: Prisma 7's `migrate dev` no longer refreshes the client, so a new module failed `type-check` until `db:generate`.

An existing app does not change. To get the second part, set `"prisma:migrate": "prisma generate && prisma migrate dev"` in `packages/shared/package.json` (a single app: `db:migrate`, in its `package.json`). An app that started with `db:push` needs a baseline first: see "First migration" in the `telamonjs-module` skill.
