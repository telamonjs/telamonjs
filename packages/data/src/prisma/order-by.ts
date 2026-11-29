import type { SortField } from '../contract.js'
import { resolveSortPath } from '../sort.js'

/** A Prisma `orderBy` entry: nested objects ending in the direction. */
export type PrismaOrderBy = Record<string, unknown>

function toPrismaOrderBy(path: string, order: 'asc' | 'desc'): PrismaOrderBy {
  const keys = path.split('.')
  // Prisma orders by a relation count as `{ items: { _count: 'asc' } }`
  const i = keys.indexOf('_count')
  if (i >= 0 && i === keys.length - 2) {
    keys[i] = keys[i + 1]
    keys[i + 1] = '_count'
  }
  return keys.reduceRight<unknown>((acc, key) => ({ [key]: acc }), order) as PrismaOrderBy
}

/** Fallbacks for a sort the client left out. */
export interface PrismaOrderByDefaults {
  /** Used when `sortBy` is missing or empty (a Multi list, when empty). Default: no ordering. */
  defaultSortBy?: string
  /** Used when the direction is missing. Default: `'desc'`. */
  defaultOrder?: 'asc' | 'desc'
}

/**
 * Converts a client `sortBy` to Prisma `orderBy`.
 *
 * Accepts the column's data path (`customer.name`, sent with
 * `list.sortParam: 'path'`) and the legacy TanStack column id (`customer_name`,
 * the default wire format). `_count.<relation>` orders by a relation count.
 * Pass the endpoint's `sortableFields` so a listed snake_case field
 * (`created_at`) is not mistaken for a legacy id.
 *
 * A missing `sortOrder` is `defaults.defaultOrder`, else `'desc'`. A missing
 * or empty `sortBy` (an optional DTO field) is `defaults.defaultSortBy`, else
 * `undefined`: no ordering, which Prisma's `orderBy` accepts.
 *
 * @example
 * buildPrismaOrderBy('customer.name', 'asc')   // { customer: { name: 'asc' } }
 * buildPrismaOrderBy('customer_name', 'asc')   // { customer: { name: 'asc' } }
 * buildPrismaOrderBy('_count.items', 'desc')   // { items: { _count: 'desc' } }
 * buildPrismaOrderBy('created_at', 'asc', ['created_at']) // { created_at: 'asc' }
 * buildPrismaOrderBy(undefined)                // undefined
 * buildPrismaOrderBy(query.sortBy, query.sortOrder, fields, { defaultSortBy: 'name', defaultOrder: 'asc' })
 */
export function buildPrismaOrderBy(
  sortBy: string,
  sortOrder?: 'asc' | 'desc',
  sortableFields?: readonly string[],
  defaults?: PrismaOrderByDefaults
): PrismaOrderBy
// eslint-disable-next-line no-redeclare -- overload (the base rule does not know TS overloads)
export function buildPrismaOrderBy(
  sortBy: string | null | undefined,
  sortOrder?: 'asc' | 'desc',
  sortableFields?: readonly string[],
  defaults?: PrismaOrderByDefaults
): PrismaOrderBy | undefined
// eslint-disable-next-line no-redeclare -- overload implementation
export function buildPrismaOrderBy(
  sortBy: string | null | undefined,
  sortOrder?: 'asc' | 'desc',
  sortableFields?: readonly string[],
  defaults?: PrismaOrderByDefaults
): PrismaOrderBy | undefined {
  // ponytail: an empty string typed as `string` still matches the first
  // overload; its `undefined` is documented above rather than typed
  const field = sortBy || defaults?.defaultSortBy
  if (!field) return undefined
  const order = sortOrder ?? defaults?.defaultOrder ?? 'desc'
  return toPrismaOrderBy(resolveSortPath(field, sortableFields), order)
}

/**
 * Multi-column version of {@link buildPrismaOrderBy}: one Prisma `orderBy`
 * entry per `SortField`, same field rules. A missing list is `[]` (no
 * ordering); an empty one is `[defaultSortBy]` when given. An entry without
 * `order` takes `defaultOrder` (else `'desc'`); one without `field` is dropped.
 *
 * @example
 * buildPrismaOrderByMulti([
 *   { field: 'category.name', order: 'asc' },
 *   { field: 'startsAt', order: 'desc' },
 * ])
 * // [{ category: { name: 'asc' } }, { startsAt: 'desc' }]
 */
export function buildPrismaOrderByMulti(
  sorting: SortField[] | null | undefined,
  sortableFields?: readonly string[],
  defaults?: PrismaOrderByDefaults
): PrismaOrderBy[] {
  const order = defaults?.defaultOrder ?? 'desc'
  const entries = (sorting ?? []).filter(sort => sort?.field)
  if (entries.length === 0) {
    return defaults?.defaultSortBy
      ? [toPrismaOrderBy(resolveSortPath(defaults.defaultSortBy, sortableFields), order)]
      : []
  }
  return entries.map(sort =>
    toPrismaOrderBy(resolveSortPath(sort.field, sortableFields), sort.order ?? order)
  )
}
