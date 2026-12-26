import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { TelamonjsLocale } from './locales'
import { setupZodLocale } from './zod-locale'

const schema = z.object({
  name: z.string().min(3),
  email: z.string().email(),
  age: z.number().max(120),
  tags: z.array(z.string()).min(1),
  custom: z.string().min(1, { message: 'Custom wins' }),
})

const issues = (locale: TelamonjsLocale) => {
  setupZodLocale(locale)
  const r = schema.safeParse({
    name: 'ab',
    email: 'x',
    age: 130,
    tags: [],
    custom: '',
  })
  return Object.fromEntries(
    (r.success ? [] : r.error.issues).map(i => [i.path.join('.'), i.message])
  )
}

afterEach(() => setupZodLocale('pt-BR'))

describe('setupZodLocale', () => {
  it('translates common issues (pt-BR)', () => {
    expect(issues('pt-BR')).toEqual({
      name: 'Mínimo de 3 caracteres',
      email: 'E-mail inválido',
      age: 'Deve ser menor ou igual a 120',
      tags: 'Selecione ao menos 1 item',
      custom: 'Custom wins',
    })
  })

  it('translates common issues (en)', () => {
    expect(issues('en')).toMatchObject({
      name: 'At least 3 characters',
      email: 'Invalid email',
      tags: 'Select at least 1 item',
    })
  })

  it.each<[string, z.ZodTypeAny, unknown, string]>([
    ['missing string', z.string(), undefined, 'This field is required'],
    ['null number', z.number(), null, 'This field is required'],
    ['empty string', z.string().min(1), '', 'This field is required'],
    ['missing option', z.enum(['a', 'b']), undefined, 'This field is required'],
    ['unknown option', z.enum(['a', 'b']), 'c', 'Invalid option'],
    ['unknown native option', z.nativeEnum({ A: 'a' } as const), 'c', 'Invalid option'],
    ['wrong type', z.number(), 'x', 'Invalid value'],
    ['not a number', z.coerce.number(), 'x', 'Invalid value'],
    ['not whole', z.number().int(), 1.5, 'Invalid value'],
    ['missing date', z.date(), undefined, 'This field is required'],
    ['invalid date', z.coerce.date(), 'x', 'Invalid date'],
    ['early date', z.date().min(new Date(2026, 0, 15)), new Date(2025, 0, 1), 'Date must be on or after 1/15/26'],
    ['late date', z.date().max(new Date(2026, 0, 15)), new Date(2027, 0, 1), 'Date must be on or before 1/15/26'],
    ['long string', z.string().max(2), 'abc', 'At most 2 characters'],
    ['fixed length', z.string().length(2), 'a', 'At least 2 characters'],
    ['small number', z.number().min(5), 1, 'Must be at least 5'],
    ['big list', z.array(z.string()).max(1), ['a', 'b'], 'Select at most 1 item'],
    ['url', z.string().url(), 'x', 'Invalid URL'],
    ['uuid', z.string().uuid(), 'x', 'Invalid identifier'],
    ['pattern', z.string().regex(/^a/), 'x', 'Invalid value'],
    // Zod 4 only takes the whole numbers that a number can hold exactly
    ...('_zod' in z.string()
      ? ([['whole, but too big', z.number().int(), 1e300, 'Must be at most 9,007,199,254,740,991']] as [
          string,
          z.ZodTypeAny,
          unknown,
          string,
        ][])
      : []),
    ['rule without a message', z.string().refine(() => false), 'x', 'Invalid input'],
  ])('%s', (_, schema, value, message) => {
    setupZodLocale('en')
    const r = schema.safeParse(value)
    expect(r.success ? '' : r.error.issues[0].message).toBe(message)
  })

  it('what has no message here keeps the one of zod', () => {
    setupZodLocale('en')
    const r = z.number().multipleOf(2).safeParse(3)
    expect(r.success ? '' : r.error.issues[0].message).toMatch(/multiple of 2/)
  })

  it('reports required for undefined values', () => {
    setupZodLocale('es')
    const r = z.object({ a: z.string() }).safeParse({})
    expect(r.success ? '' : r.error.issues[0].message).toBe('Campo obligatorio')
  })
})

describe('custom issues with params.i18n', () => {
  it('translates refinements tagged with an i18n key', () => {
    setupZodLocale('en')
    const schema = z
      .string()
      .refine(() => false, { params: { i18n: 'invalidEmail' } })
    const r = schema.safeParse('x')
    expect(r.success ? '' : r.error.issues[0].message).toBe('Invalid email')
  })

  it('a key with a dot is absolute: resolved against the app messages passed to setupZodLocale', () => {
    setupZodLocale('en', {
      forms: { validation: { placa: 'Invalid plate {value}' } },
    })
    const schema = z
      .string()
      .refine(() => false, {
        params: { i18n: 'forms.validation.placa', values: { value: 'X' } },
      })
    const r = schema.safeParse('x')
    expect(r.success ? '' : r.error.issues[0].message).toBe('Invalid plate X')
  })

  it('absolute keys also reach library messages outside telamonjs.validation', () => {
    setupZodLocale('en')
    const schema = z
      .string()
      .refine(() => false, { params: { i18n: 'telamonjs.common.required' } })
    const r = schema.safeParse('x')
    expect(r.success ? '' : r.error.issues[0].message).toBe('required')
  })
})
