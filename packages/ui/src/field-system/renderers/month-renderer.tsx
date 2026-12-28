'use client'

import { useFormContext } from 'react-hook-form'
import { MonthInput } from '../../components/forms/MonthInput'
import { parseMonth } from '../../components/pickers/month'
import { useDependentValue } from '../../hooks/use-dependent-value'
import { getFieldAccessibilityAttrs } from '../../utils/test-ids'
import { dateLimitField, resolveDateLimit, toCivilMonth, type DateLimit } from '../date-limits'
import type { FieldRenderer, FieldRendererProps } from './types'

// eslint-disable-next-line react-refresh/only-export-components -- internal component of this file's FieldRenderer
const MonthField = ({ field }: Pick<FieldRendererProps, 'field'>) => {
  // Locals, not `field.*`, in the render: see MaskedDateTimeField
  const { name, label, value, onChange, onBlur, ref, focus, required, readOnly, disabled, placeholder } = field
  const { hasError, error, description, minDate, maxDate } = field
  // The other field of a `{ field }` limit: the panel follows it
  useDependentValue(dateLimitField(minDate))
  useDependentValue(dateLimitField(maxDate))
  const values = (useFormContext()?.getValues() ?? {}) as Record<string, unknown>
  const limit = (of: DateLimit | undefined) => toCivilMonth(resolveDateLimit(of, values))
  return (
    <MonthInput
      {...getFieldAccessibilityAttrs({ name, label, required, error, description })}
      name={name}
      value={value}
      // What is not accepted goes to the form too (a month outside the limits as a month, any other text
      // as it was typed): refused there with its reason, never saved as empty
      onChange={(month, typed) => onChange(typed ? (parseMonth(typed) ?? typed) : month)}
      onBlur={onBlur}
      ref={ref}
      autoFocus={focus}
      required={required}
      clearable={!required}
      disabled={readOnly || disabled}
      placeholder={placeholder}
      min={limit(minDate)}
      max={limit(maxDate)}
      className={hasError ? 'border-red-500 focus:border-red-500' : undefined}
    />
  )
}

export const MonthRenderer: FieldRenderer = {
  render: ({ field }) => <MonthField field={field} />,
}
