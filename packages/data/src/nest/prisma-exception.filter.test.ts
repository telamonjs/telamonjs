import 'reflect-metadata'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  Catch,
  Controller,
  Get,
  HttpException,
  Logger,
  NotFoundException,
  type ArgumentsHost,
  type ExceptionFilter,
  type INestApplication,
} from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import {
  PrismaClientKnownRequestError,
  PrismaClientValidationError,
} from '@prisma/client/runtime/client'
import {
  PrismaExceptionFilter,
  isPrismaKnownRequestError,
  isPrismaValidationError,
} from './prisma-exception.filter.js'

const known = (code: string, meta?: Record<string, unknown>): PrismaClientKnownRequestError =>
  new PrismaClientKnownRequestError(`prisma ${code}`, { code, clientVersion: '6.2.0', meta })

const validation = (): PrismaClientValidationError =>
  new PrismaClientValidationError('Argument `name` is missing.', { clientVersion: '6.2.0' })

/** Runs the filter against a fake HTTP host and returns what it sent. */
function run(
  filter: PrismaExceptionFilter,
  exception: unknown,
  req: { url?: string; method?: string } = { url: '/v1/things/1', method: 'POST' }
): { status: number; body: Record<string, unknown> } {
  const sent = { status: 0, body: {} as Record<string, unknown> }
  const response = {
    status(code: number) {
      sent.status = code
      return { json: (body: Record<string, unknown>) => (sent.body = body) }
    },
  }
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({ getResponse: () => response, getRequest: () => req }),
  } as unknown as ArgumentsHost
  filter.catch(exception, host)
  return sent
}

describe('PrismaExceptionFilter', () => {
  describe('Detection', () => {
    it('recognizes the real Prisma error classes by shape', () => {
      expect(isPrismaKnownRequestError(known('P2002'))).toBe(true)
      expect(isPrismaValidationError(validation())).toBe(true)
      expect(isPrismaKnownRequestError(validation())).toBe(false)
      expect(isPrismaValidationError(known('P2002'))).toBe(false)
    })

    it('accepts a copy from another @prisma/client instance (no instanceof)', () => {
      const copy = Object.assign(new Error('x'), {
        name: 'PrismaClientKnownRequestError',
        code: 'P2025',
        clientVersion: '5.22.0',
      })
      expect(isPrismaKnownRequestError(copy)).toBe(true)
    })

    it('rejects errors that only look like a P-code', () => {
      expect(isPrismaKnownRequestError(Object.assign(new Error('x'), { code: 'P2002' }))).toBe(false)
      expect(isPrismaKnownRequestError({ code: 'ENOENT', clientVersion: '6' })).toBe(false)
      expect(isPrismaKnownRequestError(null)).toBe(false)
      expect(isPrismaValidationError('PrismaClientValidationError')).toBe(false)
    })
  })

  describe('Mapping', () => {
    const filter = new PrismaExceptionFilter()

    it('P2002 → 409 naming the conflicting fields', () => {
      const { status, body } = run(filter, known('P2002', { target: ['email', 'tenantId'] }))
      expect(status).toBe(409)
      expect(body).toMatchObject({
        statusCode: 409,
        error: 'Conflict',
        message: 'Duplicate record: email, tenantId already exists',
        field: 'email',
        path: '/v1/things/1',
      })
      expect(typeof body.timestamp).toBe('string')
    })

    it('P2002 with a constraint name instead of a field list', () => {
      const { body } = run(filter, known('P2002', { target: 'User_email_key' }))
      expect(body).toMatchObject({ field: 'User_email_key' })
    })

    /** The `meta` of a driver adapter error (`@prisma/adapter-pg`): no `target`, the constraint in `driverAdapterError.cause`. */
    const adapterMeta = (cause: Record<string, unknown>) => ({
      modelName: 'Tag',
      driverAdapterError: Object.assign(new Error('UniqueConstraintViolation'), { name: 'DriverAdapterError', cause }),
    })

    it('P2002 from a driver adapter: the fields come from the constraint index', () => {
      const cause = { originalCode: '23505', kind: 'UniqueConstraintViolation', constraint: { index: 'tags_organizationId_name_key' }, table: 'tags' }
      const { status, body } = run(filter, known('P2002', adapterMeta(cause)))
      expect(status).toBe(409)
      expect(body).toMatchObject({ message: 'Duplicate record: organizationId, name already exists', field: 'organizationId' })
    })

    it('P2002 from a driver adapter: a field list, or the bare index without a table', () => {
      const fields = { kind: 'UniqueConstraintViolation', constraint: { fields: ['email'] } }
      expect(run(filter, known('P2002', adapterMeta(fields))).body).toMatchObject({ field: 'email' })
      const index = { kind: 'UniqueConstraintViolation', constraint: { index: 'tags_name_key' } }
      expect(run(filter, known('P2002', adapterMeta(index))).body).toMatchObject({ field: 'tags_name_key' })
    })

    it('P2003 from a driver adapter names the column', () => {
      const cause = { kind: 'ForeignKeyConstraintViolation', constraint: { fields: ['territoryId'] } }
      expect(run(filter, known('P2003', adapterMeta(cause))).body).toMatchObject({ field: 'territoryId' })
    })

    it('P2002 without target', () => {
      const { body } = run(filter, known('P2002'))
      expect(body.message).toBe('Duplicate record')
      expect(body).not.toHaveProperty('field')
    })

    it('P2003 → 400 naming the foreign key', () => {
      const { status, body } = run(filter, known('P2003', { field_name: 'Post_authorId_fkey (index)' }))
      expect(status).toBe(400)
      expect(body).toMatchObject({
        error: 'Bad Request',
        message: 'Invalid reference: Post_authorId_fkey (index) does not exist',
        field: 'Post_authorId_fkey (index)',
      })
    })

    it('P2023 (malformed id/uuid in a where) → 400 instead of 500', () => {
      const error = known('P2023', {
        message: 'Error creating UUID, invalid character: expected an optional prefix of `urn:uuid:` followed by [0-9a-fA-F-], found `x` at 1',
      })
      const { status, body } = run(filter, error)
      expect(status).toBe(400)
      expect(body).toMatchObject({ statusCode: 400, error: 'Bad Request', message: 'Invalid identifier or value' })
      expect(body).not.toHaveProperty('field')
    })

    it.each([
      ['P2025', 404, 'Not Found'],
      ['P2011', 400, 'Bad Request'],
      ['P2012', 400, 'Bad Request'],
      ['P2014', 400, 'Bad Request'],
      ['P1000', 503, 'Service Unavailable'],
      ['P1001', 503, 'Service Unavailable'],
      ['P1002', 503, 'Service Unavailable'],
      ['P1003', 503, 'Service Unavailable'],
    ])('%s → %i', (code, statusCode, error) => {
      const { status, body } = run(filter, known(code))
      expect(status).toBe(statusCode)
      expect(body).toMatchObject({ statusCode, error })
      expect(body.message).toEqual(expect.any(String))
    })

    it('PrismaClientValidationError → 400', () => {
      const { status, body } = run(filter, validation())
      expect(status).toBe(400)
      expect(body).toMatchObject({ statusCode: 400, error: 'Bad Request', message: 'Invalid data' })
    })

    it('an unmapped code → 500, logged', () => {
      const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
      const { status, body } = run(filter, known('P2034'))
      expect(status).toBe(500)
      expect(body).toMatchObject({ error: 'Internal Server Error', message: 'Internal server error' })
      expect(log).toHaveBeenCalledWith(expect.stringContaining('P2034'), expect.any(String))
      log.mockRestore()
    })
  })

  describe('Options', () => {
    it('overrides messages per code, with a string or a function of the fields', () => {
      const filter = new PrismaExceptionFilter({
        messages: {
          P2025: 'Nothing here',
          P2023: 'Bad id',
          P2002: (fields) => `Taken: ${fields.join(' + ')}`,
          validation: 'Bad input',
          default: 'Oops',
        },
      })
      expect(run(filter, known('P2025')).body.message).toBe('Nothing here')
      expect(run(filter, known('P2023')).body.message).toBe('Bad id')
      expect(run(filter, known('P2002', { target: ['a', 'b'] })).body.message).toBe('Taken: a + b')
      expect(run(filter, validation()).body.message).toBe('Bad input')
      vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
      expect(run(filter, known('P2034')).body.message).toBe('Oops')
      vi.restoreAllMocks()
      // Untouched codes keep the English default
      expect(run(filter, known('P2014')).body.message).toMatch(/^Cannot delete/)
    })

    it('passes the error to a message function', () => {
      const filter = new PrismaExceptionFilter({
        messages: { P2003: (_fields, error) => `code ${String((error as { code?: string }).code)}` },
      })
      expect(run(filter, known('P2003')).body.message).toBe('code P2003')
    })

    it('rules override the status and the text per code', () => {
      const filter = new PrismaExceptionFilter({
        rules: {
          P2025: { status: 410, message: 'Gone for good' },
          P2002: { status: 422 },
          P2003: { message: (fields) => `No ${fields[0]}` },
        },
      })
      expect(run(filter, known('P2025'))).toMatchObject({
        status: 410,
        body: { statusCode: 410, error: 'Gone', message: 'Gone for good' },
      })
      const duplicate = run(filter, known('P2002', { target: ['email'] }))
      expect(duplicate).toMatchObject({
        status: 422,
        body: { statusCode: 422, error: 'Unprocessable Entity', field: 'email' },
      })
      // A rule without a message keeps the default text
      expect(duplicate.body.message).toBe('Duplicate record: email already exists')
      expect(run(filter, known('P2003', { field_name: 'authorId' }))).toMatchObject({
        status: 400,
        body: { message: 'No authorId' },
      })
    })

    it('a rule maps a code the filter does not know, without logging it as unmapped', () => {
      const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
      const filter = new PrismaExceptionFilter({ rules: { P2034: { status: 409, message: 'Try again' } } })
      expect(run(filter, known('P2034'))).toMatchObject({
        status: 409,
        body: { statusCode: 409, error: 'Conflict', message: 'Try again' },
      })
      expect(log).not.toHaveBeenCalled()
      log.mockRestore()
    })

    it('rules[code].message wins over messages[code]; messages still apply to the rest', () => {
      const filter = new PrismaExceptionFilter({
        messages: { P2025: 'from messages', P2014: 'in use' },
        rules: { P2025: { status: 410, message: 'from rules' } },
      })
      expect(run(filter, known('P2025')).body.message).toBe('from rules')
      expect(run(filter, known('P2014')).body.message).toBe('in use')
    })

    it('logger replaces Nest Logger for unmapped errors', () => {
      const nest = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
      const logger = { error: vi.fn() }
      const filter = new PrismaExceptionFilter({ logger })
      expect(run(filter, known('P2034')).status).toBe(500)
      const error = known('P2034')
      run(filter, error)
      expect(logger.error).toHaveBeenLastCalledWith(expect.stringContaining('P2034'), { error })
      // Mapped codes are answers, not errors: never logged
      run(filter, known('P2025'))
      expect(logger.error).toHaveBeenCalledTimes(2)
      expect(nest).not.toHaveBeenCalled()
      nest.mockRestore()
    })

    it('rules cover validation and default too', () => {
      vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
      const filter = new PrismaExceptionFilter({
        rules: { validation: { status: 422 }, default: { status: 502, message: 'Upstream' } },
      })
      expect(run(filter, validation())).toMatchObject({ status: 422, body: { message: 'Invalid data' } })
      expect(run(filter, known('P2034'))).toMatchObject({
        status: 502,
        body: { error: 'Bad Gateway', message: 'Upstream' },
      })
      vi.restoreAllMocks()
    })
  })

  describe('Edge Cases', () => {
    it('rethrows outside HTTP (RPC, WebSocket, GraphQL)', () => {
      const filter = new PrismaExceptionFilter()
      const error = known('P2002')
      const host = { getType: () => 'rpc' } as unknown as ArgumentsHost
      expect(() => filter.catch(error, host)).toThrow(error)
    })

    it('subclasses can override one case and delegate the rest', () => {
      class DeleteAware extends PrismaExceptionFilter {
        catch(exception: unknown, host: ArgumentsHost): void {
          const req = host.switchToHttp().getRequest<{ method?: string }>()
          if (isPrismaKnownRequestError(exception) && exception.code === 'P2003' && req.method === 'DELETE') {
            host.switchToHttp().getResponse<{ status(c: number): { json(b: unknown): void } }>().status(409).json({ statusCode: 409 })
            return
          }
          super.catch(exception, host)
        }
      }
      const filter = new DeleteAware()
      expect(run(filter, known('P2003'), { url: '/x', method: 'DELETE' }).status).toBe(409)
      expect(run(filter, known('P2003'), { url: '/x', method: 'POST' }).status).toBe(400)
    })
  })

  describe('Nest wiring (global filter in a real app)', () => {
    let app: INestApplication

    /** The app's own catch-all filter: must still receive every non-Prisma error. */
    @Catch()
    class AppFallbackFilter implements ExceptionFilter {
      catch(exception: unknown, host: ArgumentsHost): void {
        const status = exception instanceof HttpException ? exception.getStatus() : 500
        host.switchToHttp().getResponse<{ status(c: number): { json(b: unknown): void } }>().status(status).json({ handledBy: 'app', status })
      }
    }

    @Controller('things')
    class ThingsController {
      @Get('duplicate')
      duplicate(): never {
        throw known('P2002', { target: ['slug'] })
      }
      @Get('invalid')
      invalid(): never {
        throw validation()
      }
      @Get('missing')
      missing(): never {
        throw new NotFoundException()
      }
      @Get('boom')
      boom(): never {
        throw new Error('boom')
      }
    }

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({ controllers: [ThingsController] }).compile()
      app = moduleRef.createNestApplication({ logger: false })
      // Registered AFTER the fallback, so Nest tries it first — it must only claim Prisma errors
      app.useGlobalFilters(new AppFallbackFilter(), new PrismaExceptionFilter())
      await app.init()
    })

    afterAll(async () => {
      await app.close()
    })

    it('answers Prisma errors', async () => {
      const res = await request(app.getHttpServer()).get('/things/duplicate')
      expect(res.status).toBe(409)
      expect(res.body).toMatchObject({ statusCode: 409, field: 'slug', path: '/things/duplicate' })
      expect((await request(app.getHttpServer()).get('/things/invalid')).status).toBe(400)
    })

    it('leaves every other error to the app filters', async () => {
      const missing = await request(app.getHttpServer()).get('/things/missing')
      expect(missing.body).toEqual({ handledBy: 'app', status: 404 })
      const boom = await request(app.getHttpServer()).get('/things/boom')
      expect(boom.body).toEqual({ handledBy: 'app', status: 500 })
    })
  })
})
