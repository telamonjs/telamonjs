'use client'

import { forwardRef, useEffect, useId, useRef, useState, type ComponentPropsWithoutRef } from 'react'
import { LoaderIcon } from 'lucide-react'
import { Label } from '../../ui/label'
import { RadioGroup, RadioGroupItem } from '../../ui/radio-group'
import { resolveLabel, useTelamonjsT, useText } from '../../i18n/use-t'
import { useDependentValue } from '../../hooks/use-dependent-value'
import type { FormField } from '../../types/forms/admin-form'
import type { IOption } from './combobox'

type RadioOption = { value: string; label: string }

/** A radio group with one line per option. `''` = nothing chosen. @internal */
export const RadioOptions = forwardRef<
  HTMLDivElement,
  { options: RadioOption[] } & Omit<ComponentPropsWithoutRef<typeof RadioGroup>, 'children'>
>(({ options, ...props }, ref) => {
  const baseId = useId()
  return (
    <RadioGroup ref={ref} {...props}>
      {options.map((option, index) => (
        <div key={option.value} className='flex items-center gap-2'>
          <RadioGroupItem value={option.value} id={`${baseId}${index}`} className='shrink-0' />
          <Label htmlFor={`${baseId}${index}`} className='cursor-pointer font-normal'>
            {option.label}
          </Label>
        </div>
      ))}
    </RadioGroup>
  )
})
RadioOptions.displayName = 'RadioOptions'

interface RadioFieldProps {
  field: {
    value: unknown
    onChange: (value: unknown) => void
    onBlur?: () => void
  }
  loadOptions: NonNullable<FormField['loadField']>
  dependsOn?: string
  disabled?: boolean
}

const isEmpty = (value: unknown) => value === undefined || value === null || value === ''

/** The `radio` field type: the options of `loadField`, all in sight. @internal */
export const RadioField = forwardRef<HTMLDivElement, RadioFieldProps>(({ field, loadOptions, dependsOn, disabled, ...attrs }, ref) => {
  const t = useTelamonjsT()
  const text = useText()
  const dependentValue = useDependentValue(dependsOn) as string | undefined
  const [options, setOptions] = useState<IOption[]>()
  const [error, setError] = useState<string>()

  const fieldRef = useRef(field)
  useEffect(() => {
    fieldRef.current = field
  })

  // The choice belongs to the previous dependent value: same rule as MultiSelect
  const previous = useRef(dependentValue)
  useEffect(() => {
    if (!isEmpty(previous.current) && previous.current !== dependentValue && !isEmpty(fieldRef.current.value)) {
      fieldRef.current.onChange(null)
    }
    previous.current = dependentValue
  }, [dependentValue])

  // What the options on screen were loaded for; `undefined` until the first load
  const loadedFor = useRef<{ dependentValue?: string }>(undefined)
  useEffect(() => {
    let ignore = false
    const isNew = !loadedFor.current || loadedFor.current.dependentValue !== dependentValue
    const load = async () => {
      loadedFor.current = { dependentValue }
      if (isNew) setOptions(undefined)
      try {
        const saved = fieldRef.current.value
        const loaded = await loadOptions('', isEmpty(saved) ? undefined : String(saved), dependentValue)
        if (ignore) return
        setError(undefined)
        setOptions(loaded ?? [])
      } catch (err) {
        if (!ignore) setError(err instanceof Error ? err.message : t('business.selector.loadError'))
      }
    }
    // Only the function changed: an inline `loadField` is a new one on every render of the page.
    // Wait for the renders to stop, as MultiSelect does, with the options still in sight.
    const timeoutId = setTimeout(load, isNew ? 0 : 300)
    return () => {
      ignore = true
      clearTimeout(timeoutId)
    }
  }, [loadOptions, dependentValue, t])

  if (error) {
    return (
      <p role='alert' className='text-sm text-red-700 dark:text-red-400'>
        {t('business.selector.errorPrefix', { message: error })}
      </p>
    )
  }
  if (!options) return <LoaderIcon role='status' aria-label={t('common.loading')} className='h-4 w-4 animate-spin' />
  if (options.length === 0) {
    return <p className='text-sm text-muted-foreground'>{t('business.selector.noOptions')}</p>
  }
  return (
    <RadioOptions
      {...attrs}
      ref={ref}
      // a radio holds a string; the form keeps the option's own value (a number stays one)
      options={options.map(option => ({ value: String(option.value), label: resolveLabel(text, option).label }))}
      value={isEmpty(field.value) ? '' : String(field.value)}
      onValueChange={value => field.onChange(options.find(option => String(option.value) === value)?.value)}
      onBlur={field.onBlur}
      disabled={disabled}
    />
  )
})
RadioField.displayName = 'RadioField'
