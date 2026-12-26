import type { FormField, FormSection } from '../../types/forms/admin-form'
import type { useText } from '../../i18n/use-t'

type Text = ReturnType<typeof useText>

/** `FormField` with `label`/`placeholder`/`description` already resolved to plain strings. */
export type ResolvedFormField = Omit<FormField, 'label' | 'placeholder' | 'description'> & {
  label: string
  placeholder?: string
  /** `undefined` while it depends on the values: see `describe` */
  description?: string
  /** `description` as a function of the form's values */
  describe?: (values: Record<string, unknown>) => string | undefined
}

/** `FormSection` with `label`/`description` (and its fields') already resolved to plain strings. */
export type ResolvedFormSection = Omit<FormSection, 'label' | 'description' | 'fields'> & {
  label: string
  description?: string
  fields: ResolvedFormField[] | ResolvedFormField[][]
}

/**
 * Resolves a `FormField`'s `label`/`placeholder`/`description` (I18nText) to plain
 * strings, once, at the BaseForm/AdminForm boundary — the field-system renderers and
 * the admin-form field-group layout keep receiving strings, unchanged.
 */
export function resolveFormField(field: FormField, text: Text, boxedSwitches = false): ResolvedFormField {
  const { description } = field
  return {
    ...field,
    label: text(field.label) ?? '',
    placeholder: text(field.placeholder),
    ...(typeof description === 'function'
      ? { description: undefined, describe: values => text(description(values)) }
      : { description: text(description) }),
    boxed: field.type === 'boolean' && (field.boxed ?? boxedSwitches),
  }
}

/** A field that draws no label above itself: a space has none, a boxed switch has it inside. */
export const hasNoLabelAbove = (field: Pick<FormField, 'type' | 'boxed'>) =>
  field.type === 'space' || (field.type === 'boolean' && Boolean(field.boxed))

function resolveFormFields(
  fields: FormField[] | FormField[][],
  text: Text,
  boxedSwitches?: boolean
): ResolvedFormField[] | ResolvedFormField[][] {
  if (Array.isArray(fields[0])) {
    return (fields as FormField[][]).map(row =>
      row.map(f => resolveFormField(f, text, boxedSwitches))
    )
  }
  return (fields as FormField[]).map(f => resolveFormField(f, text, boxedSwitches))
}

/** Resolves a `FormSection`'s `label`/`description` and its fields' I18nText slots. */
export function resolveFormSection(
  section: FormSection,
  text: Text,
  boxedSwitches?: boolean
): ResolvedFormSection {
  return {
    ...section,
    label: text(section.label) ?? '',
    description: text(section.description),
    fields: resolveFormFields(section.fields, text, boxedSwitches),
  }
}

export function resolveFormSections(
  sections: FormSection[] | readonly FormSection[] | undefined,
  text: Text,
  boxedSwitches?: boolean
): ResolvedFormSection[] | undefined {
  return sections?.map(s => resolveFormSection(s, text, boxedSwitches))
}

export function resolveFormFieldsList(
  fields: FormField[] | readonly FormField[] | undefined,
  text: Text,
  boxedSwitches?: boolean
): ResolvedFormField[] | undefined {
  return fields?.map(f => resolveFormField(f, text, boxedSwitches))
}
