/**
 * The wire contract between a TelamonJS `ListPage` and the endpoint behind it.
 *
 * @module data
 */

/** One column of a (possibly multi-column) sort. */
export interface SortField {
  field: string
  order: 'asc' | 'desc'
}

/** What a list sends to its `queryFn`, and so to the endpoint. */
export interface PaginationParams {
  page: number
  pageSize: number
  search?: string
  /** One field (with `sortOrder`) or several `SortField`s */
  sortBy?: string | SortField[]
  /** Used only when `sortBy` is a string */
  sortOrder?: 'asc' | 'desc'
  /**
   * App-defined filters (`clienteId`, `status`...). `any` on purpose: the values
   * are heterogeneous and go straight into the query layer's where clauses.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  filters?: Record<string, any>
}

/**
 * What a server helper takes: `PaginationParams` with `page` and `pageSize`
 * optional, since `sanitizePaginationParams` fills them. A raw query DTO fits
 * without `Partial<>`.
 */
export type PaginationInput = Omit<PaginationParams, 'page' | 'pageSize'> & {
  page?: number
  pageSize?: number
}

/** What the endpoint answers: one page plus the totals the list paginates with. */
export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

/** Builds a `PaginatedResponse`, deriving `totalPages`. */
export function createPaginatedResponse<T>(
  data: T[],
  total: number,
  page: number,
  pageSize: number
): PaginatedResponse<T> {
  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

/**
 * Clamps client-supplied paging: `page` ≥ 1, `1 ≤ pageSize ≤ maxPageSize`
 * (default 100), both floored; a missing `pageSize` is `defaultPageSize` (10).
 * Non-numeric or non-finite values (`?page=abc`) fall back to page 1 and the
 * default page size instead of reaching the query as `NaN`.
 */
export function sanitizePaginationParams(params: {
  /** A number, or the raw query-string value (`'3'`); `''`/`'0'`/`null` mean "not given". */
  page?: number | string | null
  pageSize?: number | string | null
  maxPageSize?: number
  defaultPageSize?: number
}): { page: number; pageSize: number } {
  const fallbackPageSize = params.defaultPageSize || 10
  const { maxPageSize = 100 } = params
  // Nest @Query values arrive as strings: empty or zero counts as absent
  const given = (value: number | string | null | undefined): number | undefined =>
    value === undefined || value === null || value === '' || Number(value) === 0
      ? undefined
      : Number(value)
  const finitePage = Math.floor(given(params.page) ?? 1)
  const finitePageSize = Math.floor(given(params.pageSize) ?? fallbackPageSize)

  return {
    page: Number.isFinite(finitePage) ? Math.max(1, finitePage) : 1,
    pageSize: Math.min(
      maxPageSize,
      Math.max(1, Number.isFinite(finitePageSize) ? finitePageSize : fallbackPageSize)
    ),
  }
}

/**
 * Prisma-style `{ skip, take }` for a page. Pure arithmetic: pass values that
 * are already sanitized, i.e. the output of `sanitizePaginationParams` (it
 * does not clamp again, so a custom `maxPageSize` survives). Returns only
 * `skip` and `take`, so it spreads straight into `findMany`:
 *
 * ```ts
 * const page = sanitizePaginationParams(query)
 * const [rows, total] = await Promise.all([
 *   prisma.user.findMany({ where, ...paginationArgs(page) }),
 *   prisma.user.count({ where }),
 * ])
 * return createPaginatedResponse(rows, total, page.page, page.pageSize)
 * ```
 */
export function paginationArgs(params: { page: number; pageSize: number }): {
  skip: number
  take: number
} {
  return { skip: (params.page - 1) * params.pageSize, take: params.pageSize }
}
