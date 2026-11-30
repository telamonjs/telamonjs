import { STATUS_CODES } from 'node:http'
import { Catch, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common'

/** Shape of Prisma's `PrismaClientKnownRequestError`, read without importing `@prisma/client`. */
export interface PrismaKnownRequestErrorLike {
  name: string
  message: string
  /** `P` + four digits, e.g. `P2002`. */
  code: string
  clientVersion?: string
  meta?: Record<string, unknown>
}

/** Shape of Prisma's `PrismaClientValidationError`. */
export interface PrismaValidationErrorLike {
  name: 'PrismaClientValidationError'
  message: string
}

/**
 * `true` for a `PrismaClientKnownRequestError` from any `@prisma/client` copy:
 * a `P####` code plus Prisma's `name` or `clientVersion`. A bare `code: 'P2002'`
 * on some other error does not count.
 */
export function isPrismaKnownRequestError(value: unknown): value is PrismaKnownRequestErrorLike {
  if (typeof value !== 'object' || value === null) return false
  const { code, name, clientVersion } = value as Record<string, unknown>
  return (
    typeof code === 'string' &&
    /^P\d{4}$/.test(code) &&
    (name === 'PrismaClientKnownRequestError' || typeof clientVersion === 'string')
  )
}

/** `true` for a `PrismaClientValidationError` from any `@prisma/client` copy. */
export function isPrismaValidationError(value: unknown): value is PrismaValidationErrorLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { name?: unknown }).name === 'PrismaClientValidationError'
  )
}

/**
 * Text of a response: a literal, or built from the fields Prisma reports
 * (`meta.target` for `P2002`, `meta.field_name` for `P2003`, or the constraint
 * of a driver adapter error; empty otherwise).
 */
export type PrismaErrorMessage =
  | string
  | ((fields: string[], error: PrismaKnownRequestErrorLike | PrismaValidationErrorLike) => string)

/** Overrides one case of the filter: the status, the text, or both. */
export interface PrismaErrorRule {
  /** HTTP status; `error` in the body follows it (`410` → `'Gone'`). */
  status?: number
  message?: PrismaErrorMessage
}

export interface PrismaExceptionFilterOptions {
  /**
   * Replaces the English default text, keyed by Prisma code (`P2002`, …),
   * `validation` (`PrismaClientValidationError`) or `default` (a code this
   * filter does not map, answered with 500). Shorthand for `rules` when only
   * the text changes.
   */
  messages?: Partial<Record<string, PrismaErrorMessage>>
  /**
   * Overrides the status and/or the text, keyed like `messages`. A field left
   * out keeps the default; `rules[key].message` wins over `messages[key]`. A
   * code the filter does not map gets this rule instead of the logged 500:
   *
   * ```ts
   * new PrismaExceptionFilter({ rules: { P2025: { status: 410 }, P2034: { status: 409, message: 'Try again' } } })
   * ```
   */
  rules?: Partial<Record<string, PrismaErrorRule>>
  /**
   * Where an unmapped error (the `default` case) is logged, as
   * `error(message, { error })` with the Prisma error. Default: Nest's
   * `Logger` ('PrismaExceptionFilter'), with the stack. Structural, so an
   * `ILogger` from `@telamonjs/logger` (or winston) fits without this package
   * importing it.
   */
  logger?: { error(message: string, ...meta: unknown[]): void }
}

/** Matches a Prisma error by shape: Nest picks a filter with `instanceof`, which calls this. */
class PrismaErrorShape {
  static [Symbol.hasInstance](value: unknown): boolean {
    return isPrismaKnownRequestError(value) || isPrismaValidationError(value)
  }
}

const CONNECTION = { status: 503, message: 'Database connection error' }
const RULES: Record<string, { status: number; message: PrismaErrorMessage }> = {
  P2002: {
    status: 409,
    message: (f) => (f.length ? `Duplicate record: ${f.join(', ')} already exists` : 'Duplicate record'),
  },
  P2003: { status: 400, message: (f) => `Invalid reference: ${f[0] ?? 'related record'} does not exist` },
  P2025: { status: 404, message: 'Record not found' },
  P2011: { status: 400, message: 'Invalid data: a required value is missing' },
  P2012: { status: 400, message: 'Invalid data: a required value is missing' },
  P2014: { status: 400, message: 'Cannot delete: the record is referenced by other records' },
  // Inconsistent column data: typically a malformed id/uuid in a `where`
  P2023: { status: 400, message: 'Invalid identifier or value' },
  P1000: CONNECTION,
  P1001: CONNECTION,
  P1002: CONNECTION,
  P1003: CONNECTION,
  validation: { status: 400, message: 'Invalid data' },
  default: { status: 500, message: 'Internal server error' },
}

interface AdapterCause {
  constraint?: { fields?: unknown; index?: unknown }
  table?: unknown
}

/**
 * The fields a Prisma error names: the unique `target` (P2002) or the foreign
 * key (P2003). Through a driver adapter (`@prisma/adapter-pg`) neither is set:
 * the constraint is in `driverAdapterError.cause`, as `fields` or as an
 * `index` like `tags_organizationId_name_key`, split into its columns when the
 * table is known.
 */
function fieldsOf(meta: Record<string, unknown> | undefined): string[] {
  const cause = (meta?.driverAdapterError as { cause?: AdapterCause } | undefined)?.cause
  const raw = meta?.target ?? meta?.field_name ?? cause?.constraint?.fields ?? cause?.constraint?.index
  if (Array.isArray(raw)) return raw.map(String)
  if (typeof raw !== 'string') return []
  const table = cause?.table
  // ponytail: Prisma's default name is <table>_<columns joined by _>_key; a snake_case column splits wrong
  if (raw === cause?.constraint?.index && typeof table === 'string' && raw.startsWith(`${table}_`) && raw.endsWith('_key')) {
    return raw.slice(table.length + 1, -'_key'.length).split('_')
  }
  return [raw]
}

interface ResponseLike {
  status(code: number): { json(body: unknown): unknown }
}

/**
 * Answers Prisma errors with an HTTP status instead of a 500. Catches only
 * Prisma's known-request and validation errors (matched by shape, so a second
 * `@prisma/client` copy works too); every other error still reaches your other
 * filters and Nest's default handling.
 *
 * | Prisma | HTTP |
 * | --- | --- |
 * | `P2002` unique | 409, `field` = first target field (or the driver adapter's constraint) |
 * | `P2003` foreign key | 400, `field` = constraint |
 * | `P2025` not found | 404 |
 * | `P2011`, `P2012`, `P2014`, validation error | 400 |
 * | `P2023` inconsistent column data (malformed id/uuid) | 400 |
 * | `P1000`–`P1003` connection | 503 |
 * | any other code | 500, logged |
 *
 * Body: `{ statusCode, message, error, field?, timestamp, path }`. Written with
 * Express's `res.status().json()`. Outside HTTP the error is rethrown.
 *
 * ```ts
 * app.useGlobalFilters(new PrismaExceptionFilter({ messages: { P2025: 'Nothing here' } }))
 * ```
 *
 * `rules` changes the status too (`{ P2025: { status: 410 } }`), and maps codes
 * the table leaves out.
 *
 * Subclass and override `catch` to change one case and call `super.catch` for the rest.
 */
@Catch(PrismaErrorShape)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('PrismaExceptionFilter')

  constructor(private readonly options: PrismaExceptionFilterOptions = {}) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception
    if (!isPrismaKnownRequestError(exception) && !isPrismaValidationError(exception)) throw exception

    const known = isPrismaKnownRequestError(exception)
    const custom = this.options.rules ?? {}
    const key = known
      ? exception.code in RULES || custom[exception.code] ? exception.code : 'default'
      : 'validation'
    if (known && key === 'default') {
      const message = `Unmapped Prisma error ${exception.code}: ${exception.message}`
      if (this.options.logger) this.options.logger.error(message, { error: exception })
      else this.logger.error(message, (exception as Error).stack)
    }

    const fields = known ? fieldsOf(exception.meta) : []
    // A code only `rules` maps starts from the `default` case
    const base = key in RULES ? RULES[key] : RULES.default
    const status = custom[key]?.status ?? base.status
    const text = custom[key]?.message ?? this.options.messages?.[key] ?? base.message
    const http = host.switchToHttp()
    http
      .getResponse<ResponseLike>()
      .status(status)
      .json({
        statusCode: status,
        message: typeof text === 'function' ? text(fields, exception) : text,
        error: STATUS_CODES[status],
        ...((key === 'P2002' || key === 'P2003') && fields.length > 0 && { field: fields[0] }),
        timestamp: new Date().toISOString(),
        path: http.getRequest<{ url?: string }>().url,
      })
  }
}
