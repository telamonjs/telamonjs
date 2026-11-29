import type { SortField } from '../contract.js'
import { resolveSort, resolveSortPath } from '../sort.js'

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

/** Whitelist and fallbacks for {@link resolveOrderBy}. */
export interface ResolveOrderByOptions {
  /** Fields the client may sort by (data paths, `_count.<relation>`); anything else falls back. */
  sortableFields: readonly string[]
  /** Field used when the client sent none, or one outside `sortableFields`. Default: no ordering. */
  defaultSortBy?: string
  /**
   * Direction used when the client sent none or an invalid one, and for the
   * fallback field. Required: a helper default that differs from the
   * service's would flip the list.
   */
  defaultOrder: 'asc' | 'desc'
}

/**
 * The client's sort, checked against `sortableFields`, as a ready Prisma
 * `orderBy`: `resolveSort` + `buildPrismaOrderBy(Multi)` in one call.
 * `undefined` (no ordering) when nothing valid was sent and there is no
 * `defaultSortBy`. A field outside the list falls back to `defaultSortBy`
 * ordered by `defaultOrder`; a missing or invalid direction is `defaultOrder`.
 *
 * `TOrderBy` is the model's generated orderBy type. It is inferred from
 * `findMany({ orderBy })`, or pass it (`resolveOrderBy<Prisma.UserOrderByWithRelationInput>`);
 * the default, `PrismaOrderBy`, does not fit a generated type.
 *
 * ```ts
 * prisma.user.findMany({
 *   orderBy: resolveOrderBy(query, {
 *     sortableFields: ['name', 'createdAt', 'customer.name'],
 *     defaultSortBy: 'createdAt',
 *     defaultOrder: 'desc',
 *   }),
 * })
 *
 * // Assigned to a variable first, there is nothing to infer from: pass the type
 * const orderBy = resolveOrderBy<Prisma.UserOrderByWithRelationInput>(query, {
 *   sortableFields: ['name', 'createdAt'],
 *   defaultSortBy: 'name',
 *   defaultOrder: 'asc',
 * })
 * prisma.user.findMany({ orderBy })
 * ```
 */
export function resolveOrderBy<TOrderBy = PrismaOrderBy>(
  params: { sortBy?: string | SortField[] | null; sortOrder?: unknown },
  options: ResolveOrderByOptions
): TOrderBy | TOrderBy[] | undefined {
  const { sortableFields, defaultSortBy, defaultOrder } = options
  const sent = params.sortBy && params.sortBy.length > 0 ? params.sortBy : undefined
  const sortBy = sent ?? defaultSortBy
  if (!sortBy) return undefined
  // An empty default list makes an unlisted field resolve to "no ordering"
  const sort = resolveSort(sortBy, params.sortOrder, {
    defaultOrderBy: defaultSortBy ?? [],
    defaultOrderDirection: defaultOrder,
    sortableFields,
  })
  if (typeof sort.sortBy === 'string') {
    return buildPrismaOrderBy(sort.sortBy, sort.sortOrder, sortableFields) as TOrderBy
  }
  if (sort.sortBy.length === 0) return undefined
  return buildPrismaOrderByMulti(sort.sortBy as SortField[], sortableFields) as TOrderBy[]
}
