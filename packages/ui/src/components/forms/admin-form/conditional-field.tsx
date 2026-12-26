'use client'

import type { ReactNode } from 'react'
import { useWatch, type UseFormReturn, type FieldValues } from 'react-hook-form'
import type { ResolvedFormField } from '../i18n-fields'

export interface ConditionalFieldProps {
  form: UseFormReturn<FieldValues>
  visibleWhen?: (values: Record<string, unknown>) => boolean
  children: (values: Record<string, unknown>) => ReactNode
}

/**
 * Gates a field or section behind a `visibleWhen` predicate, re-evaluated
 * reactively via `useWatch`. Only rendered for fields/sections that actually
 * depend on the values (see `followValues`) — the others skip this component
 * entirely, so they never subscribe and never re-render on someone else's
 * keystroke. `useWatch`'s subscription is isolated to this component instance,
 * so a conditional field re-rendering on every value change never re-renders
 * the rest of AdminForm (no global re-render per keystroke).
 */
export function ConditionalField({
  form,
  visibleWhen,
  children,
}: ConditionalFieldProps) {
  const values = useWatch({ control: form.control }) as Record<
    string,
    unknown
  >
  if (visibleWhen && !visibleWhen(values)) return null
  return <>{children(values)}</>
}

/** A field as `render` draws it, following the values only if its `visibleWhen` or its description does. */
// eslint-disable-next-line react-refresh/only-export-components -- the only way the forms use ConditionalField for a field
export function followValues(
  form: UseFormReturn<FieldValues>,
  field: ResolvedFormField,
  render: (field: ResolvedFormField) => ReactNode
): ReactNode {
  const { describe, visibleWhen } = field
  if (!describe && !visibleWhen) return render(field)
  return (
    <ConditionalField key={field.name} form={form} visibleWhen={visibleWhen}>
      {values => render(describe ? { ...field, description: describe(values) } : field)}
    </ConditionalField>
  )
}
