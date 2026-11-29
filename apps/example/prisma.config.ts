import 'dotenv/config'
import { defineConfig } from 'prisma/config'

// The Prisma CLI's settings (Prisma 7 no longer reads them from schema.prisma or
// package.json, nor loads .env on its own). The URL is only needed by commands
// that connect (migrate, db seed, studio): `prisma generate` runs without it,
// as in the Docker build. The app itself connects through src/lib/prisma-adapter.ts.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
})
