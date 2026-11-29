---
'@telamonjs/cli': minor
---

Generated apps use Prisma 7 (7.10.1). The connection URL moves out of `schema.prisma`: the Prisma CLI reads `prisma.config.ts`, and the app connects through a driver adapter in `src/lib/prisma-adapter.ts` (`@prisma/adapter-pg` with `pg`, or `@prisma/adapter-mariadb` with `mariadb` for MySQL). The seed and `prisma.config.ts` load `.env` with `dotenv`, since Prisma 7 no longer does. In the monorepo, `packages/shared` gets the same client and its own `prisma.config.ts` reading the root `.env`, and a MySQL monorepo no longer ships the PostgreSQL migration. After a schema change, run `prisma generate`: `migrate dev` no longer does it. Existing apps are unaffected.
