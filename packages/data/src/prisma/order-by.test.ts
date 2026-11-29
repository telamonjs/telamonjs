/**
 * prisma-helpers Test Suite
 *
 * Prisma query helpers.
 */

import { describe, it, expect, expectTypeOf } from 'vitest'
import { buildPrismaOrderBy, buildPrismaOrderByMulti, type PrismaOrderBy } from './order-by.js'
import type { SortField } from '../contract.js'

describe('prisma-helpers', () => {
  describe('buildPrismaOrderBy', () => {
    it('builds simple orderBy for top-level field', () => {
      const result = buildPrismaOrderBy('createdAt', 'desc')

      expect(result).toEqual({ createdAt: 'desc' })
    })

    it('builds nested orderBy for dot notation', () => {
      const result = buildPrismaOrderBy('categoria.nome', 'asc')

      expect(result).toEqual({ categoria: { nome: 'asc' } })
    })

    it('converts underscores to dots (TanStack Table format)', () => {
      const result = buildPrismaOrderBy('categoria_nome', 'asc')

      expect(result).toEqual({ categoria: { nome: 'asc' } })
    })

    it('handles deeply nested paths', () => {
      const result = buildPrismaOrderBy('categoria.unidade.nome', 'asc')

      expect(result).toEqual({
        categoria: {
          unidade: {
            nome: 'asc',
          },
        },
      })
    })

    it('defaults to desc order', () => {
      const result = buildPrismaOrderBy('createdAt')

      expect(result).toEqual({ createdAt: 'desc' })
    })

    it('takes a dotted path verbatim, underscores included', () => {
      // A dot means the client sent a data path (`list.sortParam: 'path'`),
      // never a TanStack column id, so its underscores are part of the names
      expect(buildPrismaOrderBy('order_item.created_at', 'asc')).toEqual({
        order_item: { created_at: 'asc' },
      })
    })

    it('orders by a relation count', () => {
      expect(buildPrismaOrderBy('_count.items', 'asc')).toEqual({
        items: { _count: 'asc' },
      })
      expect(buildPrismaOrderBy('customer._count.orders', 'desc')).toEqual({
        customer: { orders: { _count: 'desc' } },
      })
    })

    it('decodes the TanStack id of a relation count', () => {
      expect(buildPrismaOrderBy('_count_items', 'asc')).toEqual({
        items: { _count: 'asc' },
      })
      expect(buildPrismaOrderBy('customer__count_orders', 'desc')).toEqual({
        customer: { orders: { _count: 'desc' } },
      })
    })

    it('keeps a leading underscore as part of the name', () => {
      expect(buildPrismaOrderBy('_id', 'asc')).toEqual({ _id: 'asc' })
    })

    describe('with sortableFields', () => {
      it('keeps a listed snake_case field intact', () => {
        expect(buildPrismaOrderBy('created_at', 'asc', ['created_at'])).toEqual(
          { created_at: 'asc' }
        )
      })

      it('decodes a TanStack id whose dotted form is listed', () => {
        expect(
          buildPrismaOrderBy('customer_name', 'asc', ['customer.name'])
        ).toEqual({ customer: { name: 'asc' } })
      })

      it('keeps an unlisted underscored value intact instead of guessing', () => {
        expect(buildPrismaOrderBy('created_at', 'asc', ['name'])).toEqual({
          created_at: 'asc',
        })
      })
    })

    it('still decodes underscores without sortableFields (legacy ids)', () => {
      // Ambiguous on purpose: list snake_case fields in sortableFields
      expect(buildPrismaOrderBy('created_at', 'asc')).toEqual({
        created: { at: 'asc' },
      })
    })
  })

  describe('buildPrismaOrderByMulti', () => {
    it('builds array of orderBy for multiple fields', () => {
      const sorting: SortField[] = [
        { field: 'categoria.nome', order: 'asc' },
        { field: 'vigenciaInicio', order: 'desc' },
      ]

      const result = buildPrismaOrderByMulti(sorting)

      expect(result).toEqual([
        { categoria: { nome: 'asc' } },
        { vigenciaInicio: 'desc' },
      ])
    })

    it('handles empty array', () => {
      const result = buildPrismaOrderByMulti([])

      expect(result).toEqual([])
    })

    it('converts underscores to dots', () => {
      const sorting: SortField[] = [
        { field: 'categoria_nome', order: 'asc' },
        { field: 'user_email', order: 'desc' },
      ]

      const result = buildPrismaOrderByMulti(sorting)

      expect(result).toEqual([
        { categoria: { nome: 'asc' } },
        { user: { email: 'desc' } },
      ])
    })

    it('handles deeply nested fields', () => {
      const sorting: SortField[] = [
        { field: 'categoria.unidade.nome', order: 'asc' },
      ]

      const result = buildPrismaOrderByMulti(sorting)

      expect(result).toEqual([
        {
          categoria: {
            unidade: {
              nome: 'asc',
            },
          },
        },
      ])
    })

    it('resolves each field against sortableFields', () => {
      const sorting: SortField[] = [
        { field: 'created_at', order: 'desc' },
        { field: 'customer_name', order: 'asc' },
        { field: '_count.items', order: 'desc' },
      ]

      expect(
        buildPrismaOrderByMulti(sorting, ['created_at', 'customer.name'])
      ).toEqual([
        { created_at: 'desc' },
        { customer: { name: 'asc' } },
        { items: { _count: 'desc' } },
      ])
    })

    it('handles mixed simple and nested fields', () => {
      const sorting: SortField[] = [
        { field: 'createdAt', order: 'desc' },
        { field: 'categoria.nome', order: 'asc' },
        { field: 'status', order: 'asc' },
      ]

      const result = buildPrismaOrderByMulti(sorting)

      expect(result).toEqual([
        { createdAt: 'desc' },
        { categoria: { nome: 'asc' } },
        { status: 'asc' },
      ])
    })
  })

  describe('missing sort and defaults', () => {
    it('a missing or empty sortBy means no ordering, instead of a TypeError', () => {
      expect(buildPrismaOrderBy(undefined)).toBeUndefined()
      expect(buildPrismaOrderBy(null)).toBeUndefined()
      expect(buildPrismaOrderBy('')).toBeUndefined()
      expect(buildPrismaOrderBy(undefined, 'asc')).toBeUndefined()
    })

    it('keeps the old return type for a string sortBy (overload)', () => {
      expectTypeOf(buildPrismaOrderBy('name')).toEqualTypeOf<PrismaOrderBy>()
      const optional: string | undefined = undefined
      expectTypeOf(buildPrismaOrderBy(optional)).toEqualTypeOf<PrismaOrderBy | undefined>()
    })

    it('falls back to defaultSortBy when given', () => {
      expect(buildPrismaOrderBy(undefined, undefined, undefined, { defaultSortBy: 'name' })).toEqual({
        name: 'desc',
      })
      expect(buildPrismaOrderBy('', 'asc', undefined, { defaultSortBy: 'customer_name' })).toEqual({
        customer: { name: 'asc' },
      })
    })

    it('defaultOrder replaces desc only when sortOrder is missing', () => {
      expect(buildPrismaOrderBy('name', undefined, undefined, { defaultOrder: 'asc' })).toEqual({ name: 'asc' })
      expect(buildPrismaOrderBy('name', 'desc', undefined, { defaultOrder: 'asc' })).toEqual({ name: 'desc' })
      expect(buildPrismaOrderBy('name')).toEqual({ name: 'desc' })
    })

    it('Multi: a missing list is no ordering; an empty one takes the default', () => {
      expect(buildPrismaOrderByMulti(undefined)).toEqual([])
      expect(buildPrismaOrderByMulti(null)).toEqual([])
      expect(buildPrismaOrderByMulti([], undefined, { defaultSortBy: 'name', defaultOrder: 'asc' })).toEqual([
        { name: 'asc' },
      ])
      expect(buildPrismaOrderByMulti(undefined, undefined, { defaultSortBy: 'name' })).toEqual([{ name: 'desc' }])
    })

    it('Multi: an entry without order takes defaultOrder; one without field is dropped', () => {
      const sent = [{ field: 'name' }, { field: '', order: 'asc' }] as unknown as SortField[]
      expect(buildPrismaOrderByMulti(sent, undefined, { defaultOrder: 'asc' })).toEqual([{ name: 'asc' }])
      expect(buildPrismaOrderByMulti(sent)).toEqual([{ name: 'desc' }])
    })
  })
})
