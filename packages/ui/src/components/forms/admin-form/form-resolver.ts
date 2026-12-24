import { zodResolver } from '@hookform/resolvers/zod'
import type { FieldValues, Resolver } from 'react-hook-form'
import type { z } from 'zod'
import { dateLimitViolations } from '../../../field-system/date-limits'
import type { useTelamonjsT } from '../../../i18n/use-t'
import type { FormField, FormSection } from '../../../types/forms/admin-form'
import { collectHiddenFieldNames, stripHiddenErrors } from './visibility'

/**
 * What validates a form, `AdminForm`'s or a `WizardForm` step's: the consumer's
 * zod schema and the `minDate`/`maxDate` of its date fields (the calendar alone
 * only disables days, a typed value gets here), both without the fields hidden by
 * `visibleWhen`: these never block, even when the schema requires them.
 */
export function formResolver(
  validation: unknown,
  config: { fields?: readonly FormField[]; sections?: readonly FormSection[] },
  t: ReturnType<typeof useTelamonjsT>
): Resolver<FieldValues> | undefined {
  // zodResolver v5 expects `_def.typeName` (Zod3Type), which every concrete
  // zod 3 schema carries at runtime but the base `z.ZodType` type does not declare.
  const resolver = validation
    ? (zodResolver(
        validation as z.ZodType & { _def: { typeName: string } }
      ) as Resolver<FieldValues>)
    : undefined
  const dateLimitFields = (
    config.sections
      ? config.sections.flatMap(s => (s.fields as (FormField | FormField[])[]).flat())
      : (config.fields ?? [])
  ).filter(f => f.minDate || f.maxDate)
  if (!resolver && dateLimitFields.length === 0) return undefined

  return async (values, context, options) => {
    const result = resolver
      ? await resolver(values, context, options)
      : { values, errors: {} }
    const errors = result.errors as Record<string, unknown>
    const hadErrors = Object.keys(errors).length > 0
    const hidden = collectHiddenFieldNames(config, values)
    // Mutated in place: a fresh object from this same call, not RHF's committed state
    stripHiddenErrors(errors, hidden)

    for (const [name, v] of Object.entries(dateLimitViolations(dateLimitFields, values))) {
      if (hidden.has(name) || errors[name]) continue
      errors[name] = {
        type: 'dateLimit',
        message:
          v.kind === 'max'
            ? t('validation.tooBigDate', { max: v.limit })
            : t('validation.tooSmallDate', { min: v.limit }),
      }
    }

    if (Object.keys(errors).length > 0) return { values: {}, errors: errors as never }
    // Clean success keeps zod's transformed values. When every error belonged to a
    // hidden field zod left `values: {}`: hand back the raw ones (hidden fields are
    // stripped later, before they reach the consumer).
    return hadErrors ? { values, errors: {} } : result
  }
}
