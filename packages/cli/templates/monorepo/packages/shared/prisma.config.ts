import { config } from 'dotenv'
import { defineConfig } from 'prisma/config'

// The monorepo's .env sits at the root; the db:* scripts run here
// (pnpm --filter), and Prisma 7 doesn't load .env on its own
config({ path: '../../.env' })

// The Prisma CLI's settings. The URL is only needed by commands that connect
// (migrate, db seed, studio): `prisma generate` runs without it. The apps
// connect through src/lib/prisma-adapter.ts.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx --env-file=../../.env prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
})
