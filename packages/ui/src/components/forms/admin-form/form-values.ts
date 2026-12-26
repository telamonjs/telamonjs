import type { FieldValues } from 'react-hook-form'
import { civilDefaults } from '../../../field-system/date-limits'
import type { FormField } from '../../../types/forms/admin-form'
import { collectHiddenFieldNames, omitHiddenFields, type FormShape } from './visibility'

/** Where the values of a form start: a switch without a value is off, a civil date is `YYYY-MM-DD`. */
export function initialValues(fields: readonly FormField[], data: object | undefined): FieldValues {
  const switches = fields
    .filter(field => field.type === 'boolean')
    .map(field => [field.name, typeof field.default === 'boolean' ? field.default : false])
  return civilDefaults(fields, { ...Object.fromEntries(switches), ...data })
}

/**
 * What leaves a form: `converted` (the output of its resolver) without the fields hidden by
 * `visibleWhen`, which stale values (typed before, or a default) would betray. The predicates read
 * the whole form (`typed`) under it: a schema strips the keys it does not know, and one that a
 * `visibleWhen` reads would take a field on screen out of the submit. `keep`: names that never go.
 */
export function sentValues(
  form: FormShape,
  typed: FieldValues,
  converted: FieldValues,
  keep: readonly string[] = []
): FieldValues {
  const hidden = collectHiddenFieldNames(form, { ...typed, ...converted })
  for (const name of keep) hidden.delete(name)
  return omitHiddenFields(converted, hidden)
}
