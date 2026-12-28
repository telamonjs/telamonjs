'use client'

import { useEffect, useMemo, useState } from 'react'
import type { FormField, FormSection } from '../../types/forms/admin-form'
import { getNestedValue } from '../../components/forms/admin-form/helpers'
import { withValues } from '../../components/forms/admin-form/visibility'
import { ymdOf } from '../../field-system/date-limits'
import { isMonth } from '../../components/pickers/month'

/** A `YYYY-MM-DD` that exists, as the local noon the date field works with */
function day(raw: string): Date | undefined {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (!parts) return undefined
  const date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]), 12)
  return ymdOf(date) === raw ? date : undefined
}

/** What the field itself would emit for `raw`; undefined when it is not a value of its type. */
function convert(field: FormField, raw: string): unknown {
  const n = raw.trim() === '' ? NaN : Number(raw)
  switch (field.type) {
    case 'number':
      return Number.isInteger(n) ? n : undefined
    case 'range':
      return Number.isFinite(n) ? n : undefined
    case 'float':
      return Number.isFinite(n) ? String(n) : undefined
    case 'currency':
      return Number.isFinite(n) ? n.toFixed(2) : undefined
    case 'boolean':
    case 'checkbox':
      return raw === 'true' || raw === '1' ? true : raw === 'false' || raw === '0' ? false : undefined
    case 'date':
    case 'masked-date':
      return field.civil ? day(raw) && raw : day(raw)?.toISOString()
    case 'datetime':
    case 'masked-datetime': {
      const date = new Date(raw)
      return day(raw.slice(0, 10)) && !isNaN(date.getTime()) ? date.toISOString() : undefined
    }
    case 'month':
      return isMonth(raw) ? raw : undefined
    case 'time':
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : undefined
    case 'text':
    case 'string':
    case 'textarea':
    case 'email':
    case 'url':
    case 'tel':
    case 'search':
    case 'masked':
      return raw || undefined
    // hidden and password: nobody would see it. The others hold more than a text.
    default:
      return undefined
  }
}

/**
 * The params of a link (`dialogs.create.urlDefaults`) as form values: only fields the create
 * form has, converted by their type, options only when they exist.
 */
export async function urlDefaultValues(
  raw: Record<string, string>,
  sections: readonly FormSection[],
  defaultValues?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const fields = sections
    .filter(s => !s.editOnly)
    .flatMap(s => (s.fields as (FormField | FormField[])[]).flat())
    .filter(f => !f.editOnly && f.name in raw)
  const values: Record<string, unknown> = {}
  for (const field of fields) {
    const text = raw[field.name]
    let value = convert(field, text)
    if ((field.type === 'relationship' || field.type === 'radio') && field.loadField) {
      const parent = field.dependsOn && (values[field.dependsOn] ?? getNestedValue(defaultValues, field.dependsOn))
      try {
        const options = await field.loadField('', text, parent ? String(parent) : undefined)
        value = options.find(o => String(o.value) === text)?.value
      } catch {
        continue
      }
    }
    if (value !== undefined) values[field.name] = value
  }
  return values
}

/**
 * The default values of the create dialog with those of the link. `ready` is false while the
 * options of a field are being checked: the form reads its defaults once, when it opens.
 */
export function useUrlDefaults(
  raw: Record<string, string> | undefined,
  sections: readonly FormSection[],
  defaultValues: Record<string, unknown> | undefined
): { ready: boolean; values: Record<string, unknown> | undefined } {
  const [converted, setConverted] = useState<{ raw: typeof raw; values: Record<string, unknown> }>()
  useEffect(() => {
    if (!raw) return
    let ignore = false
    void urlDefaultValues(raw, sections, defaultValues).then(values => {
      if (!ignore) setConverted({ raw, values })
    })
    return () => {
      ignore = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link: a config rebuilt on render must not ask again
  }, [raw])
  const fromUrl = raw && converted?.raw === raw ? converted.values : undefined
  const values = useMemo(() => withValues(defaultValues ?? {}, fromUrl), [defaultValues, fromUrl])
  return { ready: !raw || Boolean(fromUrl), values: defaultValues || fromUrl ? values : undefined }
}
