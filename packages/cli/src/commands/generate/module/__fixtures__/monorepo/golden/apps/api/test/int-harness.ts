/**
 * Integration harness of the generated `*.int.spec.ts` (telamonjs generate
 * module). Created once and never rewritten: adapt it to the app (extra
 * middleware, tenant claims, a test database per worker).
 *
 * Run (needs a migrated database, DATABASE_URL in the root .env or the
 * environment; rows are created and deleted, use a test database):
 *
 *   TEST_INTEGRATION=1 pnpm --filter <api package> test -- --runInBand int.spec
 *
 * Without TEST_INTEGRATION=1 every integration suite is skipped, so the
 * app's `pnpm test` stays unit-only.
 */
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { ValidationPipe, type INestApplication } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { ThrottlerGuard } from '@nestjs/throttler'
import { encodeSessionToken } from '@telamonjs/auth'
import { PrismaExceptionFilter } from '@telamonjs/data/nest'
import { config } from 'dotenv'
import type { PrismaService } from '../src/common/prisma/prisma.service'

/** A request or response body. */
export type Body = Record<string, unknown>
/** A row as the API answers it (plain JSON). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>

export interface Api {
  /** The app's Prisma client, for fixtures the API cannot create. */
  prisma: PrismaService['client']
  /** A session token of a new active user holding `permissions`; `claims` are merged into it. */
  token(permissions: string[], claims?: Body): Promise<string>
  /** `path` is under the global prefix (`/communities` → `/v1/communities`). */
  request(method: string, path: string, options?: { token?: string; body?: unknown }): Promise<{ status: number; body: Row }>
  close(): Promise<void>
}

/** `describe` with TEST_INTEGRATION=1, `describe.skip` otherwise. */
export const describeIntegration = process.env.TEST_INTEGRATION === '1' ? describe : describe.skip

// the root .env, into the process.env Jest gives each test file (process.loadEnvFile
// writes the real environment, which Jest does not pass on); a variable already set wins
config({ path: resolve(__dirname, '../../../.env'), quiet: true })
process.env.NEXTAUTH_SECRET ||= 'integration-test-secret'
jest.setTimeout(30_000)

/** Boots AppModule as main.ts does (pipe, filter, prefix), on a random port. */
export async function startApi(): Promise<Api> {
  // the throttler would answer 429 halfway through a suite
  jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true)
  // loaded here, not at the top: a skipped suite never boots the app, and the
  // Prisma client is built after the env above (imports run before any statement)
  const { AppModule } = await import('../src/app.module')
  const { PrismaService } = await import('../src/common/prisma/prisma.service')
  const app: INestApplication = await NestFactory.create(AppModule, { logger: false })
  app.useGlobalFilters(new PrismaExceptionFilter())
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  app.setGlobalPrefix('v1')
  await app.listen(0)
  const base = `${(await app.getUrl()).replace('[::1]', 'localhost')}/v1`
  const prisma = app.get(PrismaService).client
  const users: string[] = []

  return {
    prisma,
    async token(permissions, claims = {}) {
      const user = await prisma.user.create({
        data: { email: `int-${randomUUID()}@example.test`, name: 'Integration test', password: '!' },
      })
      users.push(user.id)
      const role = { id: 'integration', name: 'Integration', code: 'integration' }
      return encodeSessionToken({ id: user.id, email: user.email, role, roles: [role], permissions, ...claims })
    },
    async request(method, path, { token, body } = {}) {
      const res = await fetch(`${base}${path}`, {
        method,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const text = await res.text()
      return { status: res.status, body: text ? JSON.parse(text) : {} }
    },
    async close() {
      try {
        await prisma.user.deleteMany({ where: { id: { in: users } } })
      } catch (error) {
        // a row your code wrote points at one of them; the reason is the last line of a Prisma message
        throw new Error(`${users.length} test user(s) still in the database: ${String(error).trim().split('\n').pop()}`)
      } finally {
        await app.close()
        // the shared package's client, not Nest's: left connected, Jest would not exit
        await prisma.$disconnect()
      }
    },
  }
}
