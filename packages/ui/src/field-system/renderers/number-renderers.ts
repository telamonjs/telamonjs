'use client'

import React from 'react'
import { useLocale } from 'next-intl'
import { Input } from '../../ui/input'
import { getFieldAccessibilityAttrs } from '../../utils/test-ids'
import type { FieldRenderer } from './types'

/** `number` fields are integers (legacy `parseInt` contract): only digits and a leading `-`. */
const PARTIAL_INTEGER = /^-?\d*$/

/**
 * A field's stored value (`12.5`, `"12.50"`, `"12,5"`) as a number; `""`/`"-"`/`"."` → `undefined`.
 * One separator, always decimal: what the user types goes through `parseTypedNumber`.
 */
export function parseLocaleNumber(raw: string): number | undefined {
  const normalized = raw.trim().replace(',', '.')
  if (normalized === '' || normalized === '-' || normalized === '.' || normalized === '-.') return undefined
  const n = Number(normalized)
  return Number.isNaN(n) ? undefined : n
}

/** Decimal and thousands separators of `locale`, escaped for a RegExp (`,`/`.` or `.`/`,`). */
function separators(locale: string): { decimal: string; group: string } {
  const comma = new Intl.NumberFormat(locale).format(1.5).includes(',')
  return comma ? { decimal: ',', group: '\\.' } : { decimal: '\\.', group: ',' }
}

/** Decimal text accepted while typing: digits, thousands separators, then one decimal separator. */
const isPartialDecimal = (raw: string, locale: string): boolean => {
  const { decimal, group } = separators(locale)
  return new RegExp(`^-?[\\d${group}]*(${decimal}\\d*)?$`).test(raw)
}

/**
 * Typed text as a number, read as the locale writes it: in pt-BR `1.500,00` is 1500. The
 * thousands separator where it cannot be one (`12.5`, `0.500`) is a decimal one. `1.500` alone
 * has two readings: 1500 when `scale` (the field's decimal places) is under 3, else 1.5, so a
 * field that may hold three decimals never multiplies a value by a thousand.
 * `undefined` without digits; `null` when no reading fits (`1.500.0`).
 */
export function parseTypedNumber(raw: string, locale: string, scale?: number): number | null | undefined {
  const text = raw.trim()
  if (!/\d/.test(text)) return undefined
  const { decimal, group } = separators(locale)
  const ambiguous = new RegExp(`^-?\\d+${group}\\d{3}$`).test(text)
  const grouped = new RegExp(`^-?[1-9]\\d{0,2}(${group}\\d{3})+(${decimal}\\d*)?$`).test(text)
  if (grouped && !(ambiguous && (scale === undefined || scale > 2))) {
    return parseLocaleNumber(text.replace(new RegExp(group, 'g'), '')) ?? null
  }
  return parseLocaleNumber(text) ?? null
}

/** Field value → text in the active locale's decimal separator, without grouping (stays editable). */
function formatNumberForInput(value: unknown, locale: string): string {
  if (value === null || value === undefined || value === '') return ''
  const n = typeof value === 'number' ? value : parseLocaleNumber(String(value))
  if (n === undefined || Number.isNaN(n)) return ''
  return new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 }).format(n)
}

/**
 * A `float` value at rest, with the locale's thousands separator only where the text still reads
 * back as the same number: `1.500` is 1.5 to a field without `scale`, so 1500 stays `1500` there.
 */
function formatFloatAtRest(value: unknown, locale: string, scale?: number): string {
  const plain = formatNumberForInput(value, locale)
  const n = parseTypedNumber(plain, locale, scale)
  if (n === null || n === undefined) return plain
  const grouped = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 }).format(n)
  return parseTypedNumber(grouped, locale, scale) === n ? grouped : plain
}

interface NumericInputProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same untyped merged RHF field as FieldRendererProps.field
  field: any
  /**
   * `number`: integer, emits a number and `null` when empty — `null` (not `undefined`)
   * because react-hook-form's `useController` falls back to the field's default value
   * for `undefined`, so clearing an edit form would silently restore the old value.
   * `float`: decimal, keeps the legacy dot-decimal string and also emits `null` when empty.
   */
  mode: 'number' | 'float'
}

/**
 * Controlled numeric input that keeps the typed text while editing — the
 * intermediate `12.`/`12,` is never rewritten by the parsed value — and shows
 * the value as the locale writes it when not focused (`float` with thousands separators).
 */
function NumericInput({ field, mode }: NumericInputProps) {
  const locale = useLocale()
  const [draft, setDraft] = React.useState<string | null>(null)

  const accessibilityAttrs = getFieldAccessibilityAttrs({
    name: field.name,
    label: field.label,
    required: field.required,
    error: field.error,
    description: field.description,
  })

  return React.createElement(Input, {
    type: 'text',
    inputMode: mode === 'number' ? 'numeric' : 'decimal',
    ...accessibilityAttrs,
    name: field.name,
    value:
      draft ??
      (mode === 'float'
        ? formatFloatAtRest(field.value, locale, field.scale)
        : formatNumberForInput(field.value, locale)),
    onFocus: () => setDraft(formatNumberForInput(field.value, locale)),
    onBlur: (evt: React.FocusEvent<HTMLInputElement>) => {
      setDraft(null)
      field.onBlur?.(evt)
    },
    ref: field.ref,
    placeholder: field.placeholder,
    autoFocus: field.focus,
    readOnly: field.readOnly,
    disabled: field.disabled,
    required: field.required,
    onChange: (evt: React.ChangeEvent<HTMLInputElement>) => {
      const raw = evt.target.value
      if (!(mode === 'number' ? PARTIAL_INTEGER.test(raw) : isPartialDecimal(raw, locale))) return
      setDraft(raw)
      const n = parseTypedNumber(raw, locale, field.scale)
      if (n === null || raw === '') field.onChange(null)
      else if (n !== undefined) field.onChange(mode === 'number' ? n : String(n))
      // partial without digits (`-`, `,`): keep the draft, emit nothing yet
    },
  })
}

export const NumberRenderer: FieldRenderer = {
  render: ({ field }) => React.createElement(NumericInput, { field, mode: 'number' }),
}

export const FloatRenderer: FieldRenderer = {
  render: ({ field }) => React.createElement(NumericInput, { field, mode: 'float' }),
}

/** `''` for no value: an empty field is not a zero. */
function formatCurrencyDisplay(value: unknown, locale: string): string {
  const num = value === null || value === undefined ? undefined : parseLocaleNumber(String(value))
  if (num === undefined) return ''
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num)
}

/**
 * Cents-shift mask (typing `1250` → `12,50`); display follows the active locale.
 * Emits a dot-decimal string, and `null` when cleared (why not `undefined`: see `NumericInput`).
 */
function CurrencyInput({ field }: { field: NumericInputProps['field'] }) {
  const locale = useLocale()
  const accessibilityAttrs = getFieldAccessibilityAttrs({
    name: field.name,
    label: field.label,
    required: field.required,
    error: field.error,
    description: field.description,
  })
  const shown = formatCurrencyDisplay(field.value, locale)
  const zero = formatCurrencyDisplay(0, locale)

  return React.createElement(Input, {
    type: 'text',
    inputMode: 'numeric',
    ...accessibilityAttrs,
    name: field.name,
    value: shown,
    onBlur: field.onBlur,
    ref: field.ref,
    placeholder: field.placeholder || zero,
    autoFocus: field.focus,
    readOnly: field.readOnly,
    disabled: field.disabled,
    required: field.required,
    onChange: (evt: React.ChangeEvent<HTMLInputElement>) => {
      const raw = evt.target.value
      const digits = raw.replace(/\D/g, '')
      const { inputType } = evt.nativeEvent as InputEvent
      // Deleting from `0,00` leaves the mask at zero for ever: there it empties the field.
      // A `0` typed over the selected text makes it shorter too, and is still a zero.
      const deletedFromZero = shown === zero && raw.length < shown.length && !inputType?.startsWith('insert')
      if (digits === '' || deletedFromZero) {
        if (shown !== '') field.onChange(null)
        return
      }
      field.onChange((parseInt(digits, 10) / 100).toFixed(2))
    },
  })
}

export const CurrencyRenderer: FieldRenderer = {
  render: ({ field }) => React.createElement(CurrencyInput, { field }),
}
