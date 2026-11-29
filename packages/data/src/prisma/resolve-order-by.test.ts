import { describe, it, expect, expectTypeOf } from 'vitest'
import { resolveOrderBy, buildPrismaOrderBy, type PaginatedService } from './index.js'
import type { PaginationInput } from '../index.js'

/**
 * The shape `prisma generate` (Prisma 7.10) emits for a model's `orderBy`,
 * copied from the generated client of `apps/example` (`User`): all-optional
 * keys, `SortOrderInput` on nullable columns, `_count` on relations.
 */
type SortOrder = 'asc' | 'desc'
type SortOrderInput = { sort: SortOrder; nulls?: 'first' | 'last' }
type UserOrderByWithRelationInput = {
  id?: SortOrder
  name?: SortOrderInput | SortOrder
  createdAt?: SortOrder
  roles?: { _count?: SortOrder }
}
const findMany = (_args: { orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[] }): void =>
  undefined

const options = { sortableFields: ['name', 'createdAt', '_count.roles'], defaultOrder: 'asc' } as const

describe('resolveOrderBy', () => {
  describe('Rendering', () => {
    it('a listed field with its direction → Prisma orderBy', () => {
      expect(resolveOrderBy({ sortBy: 'name', sortOrder: 'desc' }, options)).toEqual({ name: 'desc' })
      expect(resolveOrderBy({ sortBy: '_count.roles', sortOrder: 'asc' }, options)).toEqual({ roles: { _count: 'asc' } })
    })

    it('a SortField list → one entry per listed field', () => {
      expect(
        resolveOrderBy(
          { sortBy: [{ field: 'name', order: 'desc' }, { field: 'secret', order: 'asc' }, { field: 'createdAt', order: 'asc' }] },
          options
        )
      ).toEqual([{ name: 'desc' }, { createdAt: 'asc' }])
    })
  })

  describe('Edge Cases', () => {
    it('missing or empty sortBy without defaultSortBy → undefined (no ordering)', () => {
      expect(resolveOrderBy({}, options)).toBeUndefined()
      expect(resolveOrderBy({ sortBy: '' }, options)).toBeUndefined()
      expect(resolveOrderBy({ sortBy: [] }, options)).toBeUndefined()
      expect(resolveOrderBy({ sortBy: 'secret', sortOrder: 'asc' }, options)).toBeUndefined()
    })

    it('missing sortBy → defaultSortBy, with the client direction when valid, else the caller default', () => {
      const withDefault = { ...options, defaultSortBy: 'createdAt' }
      expect(resolveOrderBy({}, withDefault)).toEqual({ createdAt: 'asc' })
      expect(resolveOrderBy({ sortOrder: 'desc' }, withDefault)).toEqual({ createdAt: 'desc' })
    })

    it('an unlisted field or bad direction falls back to the caller defaults, never to desc', () => {
      const withDefault = { ...options, defaultSortBy: 'createdAt' }
      expect(resolveOrderBy({ sortBy: 'password', sortOrder: 'desc' }, withDefault)).toEqual({ createdAt: 'asc' })
      expect(resolveOrderBy({ sortBy: 'name', sortOrder: 'DROP' }, withDefault)).toEqual({ name: 'asc' })
      expect(resolveOrderBy({ sortBy: [{ field: 'name' }] as never }, withDefault)).toEqual([{ name: 'asc' }])
    })

    it('decodes a TanStack id whose dotted form is listed', () => {
      expect(
        resolveOrderBy({ sortBy: 'customer_name', sortOrder: 'asc' }, { sortableFields: ['customer.name'], defaultOrder: 'desc' })
      ).toEqual({ customer: { name: 'asc' } })
    })
  })

  describe('Types', () => {
    it("fits a generated client's orderBy, inferred from the call site or given explicitly", () => {
      const query: PaginationInput = { sortBy: 'name', sortOrder: 'asc' }
      findMany({ orderBy: resolveOrderBy(query, options) })
      findMany({ orderBy: resolveOrderBy<UserOrderByWithRelationInput>(query, options) })
      // The untyped builders fit too: an all-optional generated type takes Record<string, unknown>
      findMany({ orderBy: buildPrismaOrderBy('name') })
      expectTypeOf(resolveOrderBy(query, options)).toEqualTypeOf<
        Record<string, unknown> | Record<string, unknown>[] | undefined
      >()
    })

    it('PaginationInput takes page and pageSize as optional', () => {
      expectTypeOf<PaginationInput>().toMatchTypeOf<{ page?: number; pageSize?: number }>()
      const input: PaginationInput = { search: 'x' }
      expect(input.page).toBeUndefined()
      // A service takes a query without page/pageSize: sanitizePaginationParams fills them
      expectTypeOf<PaginatedService['list']>().toBeCallableWith({ search: 'x' })
    })
  })
})
