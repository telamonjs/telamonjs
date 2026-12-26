import { describe, expect, it } from 'vitest'
import type { FieldValues, ResolverOptions } from 'react-hook-form'
import { z } from 'zod'
import type { FormField } from '../../../types/forms/admin-form'
import { formResolver } from './form-resolver'

const cents = z.coerce.number().transform(v => Math.round(v * 100))
const hidden = (name: string): FormField => ({ name, label: name, type: 'text', visibleWhen: () => false })
const shown = (name: string): FormField => ({ name, label: name, type: 'text' })
const t = ((key: string) => key) as unknown as Parameters<typeof formResolver>[2]
const isZod4 = '_zod' in z.string()
const options = { fields: {}, shouldUseNativeValidation: false } as ResolverOptions<FieldValues>

/** What only zod 4 has: these tests are typed by zod 3 and run on both. */
const on4 = (schema: z.ZodTypeAny) =>
  schema as unknown as Record<'overwrite' | 'prefault', (arg: unknown) => z.ZodTypeAny>

const run = (schema: z.ZodTypeAny, fields: FormField[], values: FieldValues) =>
  Promise.resolve(formResolver(schema, { fields }, t)!(values, undefined, options))

describe('formResolver: a hidden field that fails the schema', () => {
  const fields = [hidden('parentId'), shown('price')]
  const object = z.object({ parentId: z.string(), price: cents })

  it.each<[string, z.ZodTypeAny]>([
    ['an object', object],
    ['a rule between fields', object.superRefine(() => {})],
    ['two rules', object.refine(() => true).refine(() => true)],
    ['a strict object', object.extend({ kind: z.string() }).strict()],
    ['two objects together', z.object({ parentId: z.string() }).and(z.object({ price: cents }))],
    ['one shape per kind', z.discriminatedUnion('kind', [object.extend({ kind: z.literal('a') }), z.object({ kind: z.literal('b') })])],
    ['a pipe', object.pipe(z.object({ parentId: z.string(), price: z.number() }))],
    ['a branded object', object.brand('order')],
    ['an async rule', object.refine(async () => true)],
    ['a default of the whole object', object.default({ parentId: '', price: 1 } as never)],
    ['a nullable object', object.nullable()],
    ['a readonly object', object.readonly()],
    ['a value prepared before the object', z.preprocess(v => v, object)],
    ...(isZod4
      ? ([
          ['a prefault of the whole object', on4(object).prefault({ parentId: '', price: 1 })],
          ['a rule in an optional object', object.optional().refine(() => true)],
        ] as [string, z.ZodTypeAny][])
      : []),
  ])('%s: the visible fields still leave converted', async (_, schema) => {
    const result = await run(schema, fields, { kind: 'a', price: '1.50' })
    expect(result.errors).toEqual({})
    expect(result.values.price).toBe(150)
  })

  it('a rule between fields that complains of the hidden one only', async () => {
    const schema = object.superRefine((_, ctx) =>
      ctx.addIssue({ code: 'custom', path: ['parentId'], message: 'no' })
    )
    const result = await run(schema, fields, { parentId: 'p1', price: '1.50' })
    expect(result).toEqual({ errors: {}, values: { parentId: 'p1', price: 150 } })
  })

  it('a rule goes, what converts beside it stays', async () => {
    const complains = (schema: z.ZodTypeAny) =>
      schema.superRefine((_, ctx) => ctx.addIssue({ code: 'custom', path: ['parentId'], message: 'no' }))
    const double = (v: { price: number }) => ({ ...v, price: v.price * 2 })
    // Only zod 4 has `overwrite`, and it keeps it in the same list as the rules
    const schema = complains(isZod4 ? on4(object).overwrite(double) : object.transform(double))
    const result = await run(schema, fields, { price: '1.50' })
    expect(result.errors).toEqual({})
    expect(result.values).toEqual({ price: 300 })
  })

  it('the hidden field is the one that tells the shape', async () => {
    const schema = z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('a'), parentId: z.string(), price: cents }),
      z.object({ kind: z.literal('b') }),
    ])
    const result = await run(schema, [hidden('kind'), ...fields], { kind: 'a', price: '1.50' })
    expect(result).toEqual({ errors: {}, values: { kind: 'a', price: 150 } })
  })

  it('a transform of the whole object still runs', async () => {
    const schema = object.transform(v => ({ ...v, total: v.price * 2 }))
    const result = await run(schema, fields, { price: '1.50' })
    expect(result.values).toMatchObject({ price: 150, total: 300 })
  })

  it('a nested hidden field, in an optional object', async () => {
    const schema = z.object({ person: z.object({ code: z.string(), fee: cents }).optional() })
    const result = await run(schema, [hidden('person.code'), shown('person.fee')], { person: { fee: '2' } })
    expect(result.errors).toEqual({})
    expect(result.values).toEqual({ person: { fee: 200 } })
  })

  describe('a rule between fields runs all the same', () => {
    const dates = z.object({ parentId: z.string(), price: cents, start: z.string(), end: z.string() })
    const form = [hidden('parentId'), shown('price'), shown('start'), shown('end')]
    const typed = { price: '1.50', start: '2026-02-01', end: '2026-01-01' }
    // One per use: zod 4 takes the message out of the object it is given
    const late = () => ({ code: 'custom' as const, path: ['end'], message: 'The end is before the start' })

    it.each<[string, z.ZodTypeAny]>([
      ['refine', dates.refine(v => v.end >= v.start, late())],
      ['superRefine', dates.superRefine((v, ctx) => void (v.end >= v.start || ctx.addIssue(late())))],
      ['an async rule', dates.refine(async v => v.end >= v.start, late())],
      ['before a transform', dates.refine(v => v.end >= v.start, late()).transform(v => v)],
    ])('%s: it blocks, and says it on the visible field', async (_, schema) => {
      const blocked = await run(schema, form, typed)
      expect(blocked.errors).toMatchObject({ end: { message: 'The end is before the start' } })
      expect(blocked.values).toEqual({})
      const sent = await run(schema, form, { ...typed, end: '2026-03-01' })
      expect(sent.errors).toEqual({})
      expect(sent.values).toMatchObject({ price: 150, end: '2026-03-01' })
    })

    it.each<[string, z.ZodTypeAny]>([
      ['of the whole form, with no field', dates.refine(() => false, 'no')],
      ['of a field that is not in the form', dates.refine(() => false, { path: ['total'], message: 'no' })],
      // Zod 4 writes "Invalid input" in the place of an empty message, which can be read
      ...(isZod4
        ? []
        : ([
            [
              'without a message',
              dates.superRefine((_, ctx) => ctx.addIssue({ code: 'custom', path: ['end'], message: '' })),
            ],
          ] as [string, z.ZodTypeAny][])),
      ['that throws on the hidden field', dates.refine(v => v.parentId.length > 0, { path: ['end'], message: 'no' })],
    ])('a complaint %s never blocks: nobody would see it', async (_, schema) => {
      const result = await run(schema, form, typed)
      expect(result.errors).toEqual({})
      expect(result.values).toMatchObject({ price: 150 })
    })

    it('nor does one of a field that only the edit form has', async () => {
      const schema = dates.refine(() => false, { path: ['end'], message: 'no' })
      const result = await run(schema, [...form.slice(0, 3), { ...shown('end'), editOnly: true }], typed)
      expect(result.errors).toEqual({})
    })

    it('only what can be read is said', async () => {
      const schema = dates.superRefine((_, ctx) => {
        ctx.addIssue(late())
        ctx.addIssue({ code: 'custom', path: [], message: 'no' })
        ctx.addIssue({ code: 'custom', path: ['parentId'], message: 'no' })
      })
      expect(Object.keys((await run(schema, form, typed)).errors)).toEqual(['end'])
    })

    it('on a nested field', async () => {
      const schema = z
        .object({ parentId: z.string(), stay: z.object({ start: z.string(), end: z.string() }) })
        .refine(v => v.stay.end >= v.stay.start, { ...late(), path: ['stay', 'end'] })
      const result = await run(schema, [hidden('parentId'), shown('stay.start'), shown('stay.end')], { stay: typed })
      expect(result.errors).toMatchObject({ stay: { end: { message: 'The end is before the start' } } })
    })
  })

  it('a visible field that fails too still blocks', async () => {
    const result = await run(object, fields, { price: 'abc' })
    expect(Object.keys(result.errors)).toEqual(['price'])
  })

  it('a transform that counts on the hidden field does not stop the form', async () => {
    const schema = object.transform(v => ({ ...v, parentId: v.parentId.trim() }))
    const result = await run(schema, fields, { price: '1.50' })
    expect(result).toEqual({ errors: {}, values: { price: '1.50' } })
  })
})
