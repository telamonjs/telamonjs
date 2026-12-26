import { get, set } from 'react-hook-form'
import type { FormField, FormSection } from '../../../types/forms/admin-form'

/** The fields of a form: loose, or in sections (which win). */
export interface FormShape {
  fields?: readonly FormField[]
  sections?: readonly FormSection[]
}

/** Every field of a form, on screen or not. */
export const allFields = ({ fields, sections }: FormShape): readonly FormField[] =>
  sections ? sections.flatMap(section => flattenSectionFields(section.fields)) : (fields ?? [])

/** Flatten a section's fields (flat array or row-of-arrays) into FormField[]. */
function flattenSectionFields(fields: FormSection['fields']): FormField[] {
  const first = fields[0]
  return Array.isArray(first)
    ? (fields as FormField[][]).flat()
    : (fields as FormField[])
}

/**
 * The fields of a section that are on screen: not hidden by `visibleWhen`, nor `editOnly` (or a
 * sub-list) in a form without a record.
 */
export function visibleFields(
  section: Pick<FormSection, 'fields' | 'editOnly' | 'visibleWhen'>,
  values: Record<string, unknown>,
  id: string | undefined
): FormField[] {
  const fields = flattenSectionFields(section.fields)
  // As `renderFieldGroup`: without a record, one sub-list hides its whole section
  if (!id && (section.editOnly || fields.some(f => f.type === 'crud'))) return []
  if (section.visibleWhen && !section.visibleWhen(values)) return []
  return fields.filter(f => (id || !f.editOnly) && (!f.visibleWhen || f.visibleWhen(values)))
}

/**
 * Names of every field currently hidden by a `visibleWhen` predicate — its
 * own, or its section's (a hidden section hides all of its fields). Used to
 * strip hidden fields from validation errors and from submitted values. A name
 * that a visible field also has (two variants of one field) is not hidden.
 */
export function collectHiddenFieldNames(
  config: FormShape,
  values: Record<string, unknown>
): Set<string> {
  const hidden = new Set<string>()
  const visible = new Set<string>()

  const visit = (fields: FormField[], sectionHidden: boolean) => {
    for (const field of fields) {
      if (sectionHidden || (field.visibleWhen && !field.visibleWhen(values))) {
        hidden.add(field.name)
      } else {
        visible.add(field.name)
      }
    }
  }

  if (config.fields) visit(config.fields as FormField[], false)

  for (const section of config.sections || []) {
    const sectionHidden = !!(
      section.visibleWhen && !section.visibleWhen(values)
    )
    visit(flattenSectionFields(section.fields), sectionHidden)
  }
  for (const name of visible) hidden.delete(name)

  return hidden
}

// A field name is config-controlled, but a path through these keys would
// reach (and delete from) Object.prototype.
const UNSAFE_PATH_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype'])

/** Delete a (possibly dotted, e.g. 'pessoa.cpf') path from a plain object. */
function deleteAtPath(obj: Record<string, unknown>, path: string) {
  const parts = path.split('.')
  if (parts.some(p => UNSAFE_PATH_SEGMENTS.has(p))) return
  let target: Record<string, unknown> = obj
  for (let i = 0; i < parts.length - 1; i++) {
    const next = target[parts[i]]
    if (!next || typeof next !== 'object') return
    target = next as Record<string, unknown>
  }
  delete target[parts[parts.length - 1]]
}

// ponytail: recurses into plain objects/arrays only — File/Date/class
// instances are kept by reference (never descended into), sidestepping
// structuredClone's failure on File in submit payloads.
function cloneForOmit(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneForOmit)
  if (value && typeof value === 'object' && value.constructor === Object) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = cloneForOmit(v)
    return out
  }
  return value
}

/** Clone of `values` with each key of `over` (a name or a dotted path) set. */
export function withValues<T extends Record<string, unknown>>(
  values: T,
  over: Record<string, unknown> | undefined
): T {
  if (!over) return values
  const clone = cloneForOmit(values) as Record<string, unknown>
  for (const [name, value] of Object.entries(over)) {
    if (!name.split('.').some(p => UNSAFE_PATH_SEGMENTS.has(p))) set(clone, name, value)
  }
  return clone as T
}

/** Clone of `values` with every hidden field's path deleted. */
export function omitHiddenFields<T extends Record<string, unknown>>(
  values: T,
  hidden: Set<string>
): T {
  if (hidden.size === 0) return values
  const clone = cloneForOmit(values) as Record<string, unknown>
  for (const name of hidden) deleteAtPath(clone, name)
  return clone as T
}

/**
 * Drop RHF error entries (including nested dot-paths) for hidden fields.
 * `errors` is a fresh object returned by this same resolver call (not
 * RHF's committed state), so mutating it in place is safe.
 */
export function stripHiddenErrors<E extends Record<string, unknown>>(
  errors: E,
  hidden: Set<string>
): E {
  if (hidden.size === 0) return errors
  for (const name of hidden) {
    deleteAtPath(errors, name)
    // `{ person: {} }` is still an error to react-hook-form: the empty groups go too
    const path = name.split('.')
    while (path.pop() && path.length > 0) {
      const group: unknown = get(errors, path.join('.'))
      if (!group || Object.keys(group).length > 0) break
      deleteAtPath(errors, path.join('.'))
    }
  }
  return errors
}
