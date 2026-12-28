import { zodResolver } from '@hookform/resolvers/zod'
import { get, set, type FieldValues, type Resolver } from 'react-hook-form'
import type { z } from 'zod'
import { dateLimitViolations, type DateLimitViolation } from '../../../field-system/date-limits'
import type { useTelamonjsT } from '../../../i18n/use-t'
import type { FormField } from '../../../types/forms/admin-form'
import { withComponent } from '../../../utils/logger'
import { errorPaths, getFieldError } from './helpers'
import { allFields, collectHiddenFieldNames, stripHiddenErrors, visibleFields, type FormShape } from './visibility'

const logger = withComponent('formResolver')

/**
 * The same schema, in which a hidden field never fails: one that does keeps what it had.
 * `rules`: also the rules between fields, which zod skips when a field failed.
 *
 * Reads the schema by its shape, zod 3's or zod 4's, and never by `instanceof`: it comes from the app's zod.
 */
function withoutHidden(schema: z.ZodTypeAny, hidden: readonly string[], rules: boolean): z.ZodTypeAny {
  const def = schema._def as unknown as Record<string, unknown>
  const relax = (inner: unknown) => withoutHidden(inner as z.ZodTypeAny, hidden, rules)
  const isZod4 = !def.typeName
  const rebuild = (over: Record<string, unknown>): z.ZodTypeAny => {
    const next: Record<string, unknown> = { ...def, ...over }
    if (!isZod4) return new (schema.constructor as new (def: unknown) => z.ZodTypeAny)(next)
    // Zod 4 keeps the rules on the schema itself, along with what converts it (`overwrite`)
    if (!rules)
      next.checks = (def.checks as { _zod: { def: { check: string } } }[] | undefined)?.filter(
        check => check._zod.def.check !== 'custom'
      )
    return (schema as unknown as { clone: (def: unknown) => z.ZodTypeAny }).clone(next)
  }

  switch (def.typeName ?? def.type) {
    case 'ZodObject':
    case 'object': {
      const shape = { ...(schema as unknown as { shape: Record<string, z.ZodTypeAny> }).shape }
      for (const key of Object.keys(shape)) {
        const inside = hidden.filter(name => name.startsWith(`${key}.`)).map(name => name.slice(key.length + 1))
        if (hidden.includes(key)) shape[key] = shape[key].catch((ctx: { input: unknown }) => ctx.input)
        else if (inside.length > 0) shape[key] = withoutHidden(shape[key], inside, rules)
      }
      return rebuild({ shape: isZod4 ? shape : () => shape })
    }
    case 'ZodEffects': {
      const inner = relax(def.schema)
      return (def.effect as { type: string }).type === 'refinement' && !rules ? inner : rebuild({ schema: inner })
    }
    case 'ZodOptional':
    case 'ZodNullable':
    case 'ZodDefault':
    case 'ZodReadonly':
    case 'optional':
    case 'nullable':
    case 'default':
    case 'prefault':
    case 'readonly':
      return rebuild({ innerType: relax(def.innerType) })
    case 'ZodBranded':
      return relax(def.type)
    case 'ZodIntersection':
    case 'intersection':
      return rebuild({ left: relax(def.left), right: relax(def.right) })
    case 'ZodPipeline':
    case 'pipe':
      return rebuild({ in: relax(def.in), out: relax(def.out) })
    case 'ZodDiscriminatedUnion':
      return rebuild({
        optionsMap: new Map([...(def.optionsMap as Map<unknown, unknown>)].map(([k, v]) => [k, relax(v)])),
      })
    case 'union':
      // The field that tells the shape stays as it is, hidden or not: without its value no option is found,
      // and relaxed it is the same `undefined` in all of them, which zod 4.5 refuses
      if (!def.discriminator) return schema
      return rebuild({
        options: (def.options as z.ZodTypeAny[]).map(option =>
          withoutHidden(option, hidden.filter(name => name !== def.discriminator), rules)
        ),
      })
    default:
      return schema
  }
}

/**
 * `zodResolver` of a schema of zod 3 or 4: it tells them apart by itself. The cast is its
 * `Zod3Type`, the one shape that `z.ZodType` can be given in both.
 */
export const resolverOf = (schema: z.ZodTypeAny) =>
  zodResolver(
    schema as unknown as { _output: FieldValues; _input: FieldValues; _def: { typeName: string } }
  ) as Resolver<FieldValues>

function limitMessage(v: DateLimitViolation, t: ReturnType<typeof useTelamonjsT>): string {
  if (v.kind === 'month') return t('validation.invalidMonth')
  const { kind, limit } = v
  if (typeof limit === 'string')
    return kind === 'max' ? t('validation.tooBigMonth', { max: limit }) : t('validation.tooSmallMonth', { min: limit })
  return kind === 'max' ? t('validation.tooBigDate', { max: limit }) : t('validation.tooSmallDate', { min: limit })
}

/**
 * What validates a form, `AdminForm`'s or a `WizardForm` step's: the consumer's
 * zod schema and the `minDate`/`maxDate` of its date fields (the calendar alone
 * only disables days, a typed value gets here), both without the fields hidden by
 * `visibleWhen`: these never block, even when the schema requires them.
 */
export function formResolver(
  validation: unknown,
  config: FormShape,
  t: ReturnType<typeof useTelamonjsT>
): Resolver<FieldValues> | undefined {
  const schema = validation as z.ZodTypeAny | undefined
  const resolver = schema && resolverOf(schema)
  const dateLimitFields = allFields(config).filter(f => f.minDate || f.maxDate || f.type === 'month')
  if (!resolver && dateLimitFields.length === 0) return undefined

  return async (values, context, options) => {
    const result = resolver
      ? await resolver(values, context, options)
      : { values, errors: {} }
    const errors = result.errors as Record<string, unknown>
    const hadErrors = Object.keys(errors).length > 0
    const hidden = collectHiddenFieldNames(config, values)
    const all = errorPaths(errors).length
    // Mutated in place: a fresh object from this same call, not RHF's committed state
    stripHiddenErrors(errors, hidden)
    // A rule of no field may count on the hidden one that failed: below, it does not block
    if (errorPaths(errors).length < all) delete errors['']

    for (const [name, v] of Object.entries(dateLimitViolations(dateLimitFields, values))) {
      if (hidden.has(name) || get(errors, name)) continue
      set(errors, name, { type: 'dateLimit', message: limitMessage(v, t) })
    }

    if (Object.keys(errors).length > 0) return { values: {}, errors: errors as never }
    if (!hadErrors || !schema) return result
    // Every error was of a hidden field, and zod stops at it: the rules between fields did not run.
    // They run now, and block only with a message that shows under a field of the screen.
    const names = [...hidden]
    try {
      const { errors: broken } = await resolverOf(withoutHidden(schema, names, true))(values, context, options)
      const said = {}
      for (const { name } of (config.sections ?? [{ fields: config.fields as FormField[] }]).flatMap(section =>
        visibleFields(section, values, undefined)
      ))
        if (getFieldError(broken, name)?.message) set(said, name, get(broken, name))
      if (Object.keys(said).length > 0) return { values: {}, errors: said }
    } catch {
      // A rule that counts on the hidden field
    }
    // Nor did zod convert anything: once more, or a price in cents would leave as it was typed.
    // The hidden fields themselves are stripped later, before they reach the consumer.
    try {
      const again = await resolverOf(withoutHidden(schema, names, false))(values, context, options)
      if (Object.keys(again.errors).length === 0) return again
      const left = stripHiddenErrors(again.errors as Record<string, unknown>, hidden)
      if (Object.keys(left).length > 0) return { values: {}, errors: left as never }
    } catch {
      // A transform of the whole object that counts on the hidden field
    }
    logger.warn('A hidden field fails the schema, and the values leave unconverted', { hidden: names })
    return { values, errors: {} }
  }
}
