import { describe, expect, it } from 'vitest'
import type { FieldValues, ResolverOptions } from 'react-hook-form'
import { z } from 'zod'
import type { FormField } from '../../../types/forms/admin-form'
import { formResolver } from './form-resolver'

const cents = z.coerce.number().transform(v => Math.round(v * 100))
const hidden = (name: string): FormField => ({ name, label: name, type: 'text', visibleWhen: () => false })
const shown = (name: string): FormField => ({ name, label: name, type: 'text' })
const t = ((key: string) => key) as unknown as Parameters<typeof formResolver>[2]
const options = { fields: {}, shouldUseNativeValidation: false } as ResolverOptions<FieldValues>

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
