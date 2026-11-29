import { PrismaPg } from '@prisma/adapter-pg'

// Prisma 7 connects through a driver adapter (node-postgres here)
export const prismaAdapter = () =>
  new PrismaPg({ connectionString: process.env.DATABASE_URL })
