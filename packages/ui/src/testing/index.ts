/**
 * For the tests of an app: what a form sends, without rendering it. Needs no DOM and no Next.js.
 *
 * @module testing
 */
import { createTranslator } from 'next-intl'
import type { z } from 'zod'
import { formResolver } from '../components/forms/admin-form/form-resolver'
import { initialValues, sentValues } from '../components/forms/admin-form/form-values'
import { errorPaths } from '../components/forms/admin-form/helpers'
import { allFields } from '../components/forms/admin-form/visibility'
import { telamonjsMessages } from '../i18n/messages'
import type { FormField, FormSection } from '../types/forms/admin-form'

/** The form of a `CrudConfig` as it is, or the `fields`/`sections` and `validation` of an `AdminForm`. */
export interface SubmittedForm {
  validation?: z.ZodTypeAny
  fields?: readonly FormField[]
  sections?: FormSection | readonly FormSection[]
}

/** What the form hands to the app, or why it does not: the message of each field, by its (dotted) name. */
export type SubmittedValues =
  | { values: Record<string, unknown>; errors?: undefined }
  | { values?: undefined; errors: Record<string, string> }

/**
 * What a form sends when `typed` is on it: the steps of `AdminForm`'s submit, by the same code.
 * The untouched switches are in, the fields hidden by `visibleWhen` are out, the schema has
 * converted the rest. Messages that no schema writes come in English.
 */
export async function submittedValues(
  { validation, fields, sections }: SubmittedForm,
  typed: Record<string, unknown>
): Promise<SubmittedValues> {
  const form = { fields, sections: sections && [sections].flat() }
  const t = createTranslator({
    locale: 'en',
    messages: telamonjsMessages.en,
    namespace: 'telamonjs',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }) as Parameters<typeof formResolver>[2]
  const start = initialValues(allFields(form), typed)
  const resolver = formResolver(validation, form, t)
  const result = await resolver?.(start, undefined, { fields: {}, shouldUseNativeValidation: false })
  const errors = errorPaths(result?.errors ?? {})
  if (errors.length > 0) return { errors: Object.fromEntries(errors) }
  return { values: sentValues(form, start, result?.values ?? start) }
}
