import { PrismaMariaDb } from '@prisma/adapter-mariadb'

// Prisma 7 connects through a driver adapter (the MariaDB driver speaks MySQL)
export const prismaAdapter = () =>
  new PrismaMariaDb(process.env.DATABASE_URL ?? '')
