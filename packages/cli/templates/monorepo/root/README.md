# {{appName}}

Admin application generated with `@telamonjs/cli` (`telamonjs create --monorepo`).

## Structure

```
apps/web/         Next.js 15 + @telamonjs/ui — port {{appPort}}
apps/api/         NestJS API, prefix /v1 — port {{apiPort}}
apps/jobs/        BullMQ worker + scheduler (no port)
packages/shared/  Prisma schema + client, shared by web/api/jobs
```

`AGENTS.md` (root) and the guide in each package (`apps/web/AGENTS.md`, the
nested `CLAUDE.md` files) describe what belongs where.

## Getting started

```bash
pnpm install
cp .env.example .env  # fill NEXTAUTH_SECRET (openssl rand -base64 32)
docker compose up -d  # postgres + redis
pnpm db:migrate --name init  # creates the tables, as a versioned migration
pnpm db:seed          # permission catalog + admin role; on an empty database, admin@example.com / 12345
pnpm dev              # apps/web   — http://localhost:{{appPort}}
pnpm dev:api          # apps/api   — http://localhost:{{apiPort}}/v1
pnpm worker           # apps/jobs
```

Every later schema change is a migration too: `pnpm db:migrate --name add-orders`, committed with the
code; production applies them with `prisma migrate deploy` (`pnpm --filter {{scope}}/shared prisma:migrate:deploy`).
`pnpm db:push` is for a throwaway prototype only: it records no migration, and the next `db:migrate` asks to reset the database.

## Commands

```bash
pnpm build           # shared -> api -> web
pnpm type-check      # every package
pnpm test            # shared + api
pnpm lint:telamonjs  # CrudConfig/dialogs conventions (apps/web)
pnpm db:studio       # Prisma Studio
```

## Default credentials

- Email: `admin@example.com`
- Password: `12345` (`SEED_ADMIN_PASSWORD` in production)

Created by the seed on an empty database only; a re-run never touches existing accounts.
