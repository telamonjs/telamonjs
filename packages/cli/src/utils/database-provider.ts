import path from 'path'
import fs from 'fs-extra'

export type DatabaseProvider = 'postgresql' | 'mysql'

/**
 * Template values for the Prisma 7 driver adapter and its database driver. The
 * driver is a direct dependency too: Next.js keeps it out of the server bundle
 * only when it resolves from the app itself, and pnpm doesn't hoist it.
 */
export const prismaDriverData = (provider: DatabaseProvider): Record<string, string> =>
  provider === 'mysql'
    ? { prismaAdapterPackage: '@prisma/adapter-mariadb', prismaDriverPackage: 'mariadb', prismaDriverVersion: '3.5.4' }
    : { prismaAdapterPackage: '@prisma/adapter-pg', prismaDriverPackage: 'pg', prismaDriverVersion: '8.23.1' }

/**
 * Provider-specific files under a root that holds the template's `prisma/` and
 * `src/lib/prisma-adapter*.ts` (the single app, or the monorepo's packages/shared).
 * The template ships the PostgreSQL adapter and migration; a MySQL app gets the
 * MariaDB adapter and starts without migrations, since `prisma migrate` refuses
 * PostgreSQL SQL on MySQL (P3019): its first `db:migrate` creates them.
 */
export async function applyDatabaseProvider(root: string, provider: DatabaseProvider): Promise<void> {
  const lib = path.join(root, 'src/lib')
  const mysqlAdapter = path.join(lib, 'prisma-adapter.mysql.ts')
  if (provider === 'mysql') {
    await fs.move(mysqlAdapter, path.join(lib, 'prisma-adapter.ts'), { overwrite: true })
    await fs.remove(path.join(root, 'prisma/migrations'))
  } else {
    await fs.remove(mysqlAdapter)
  }
}
