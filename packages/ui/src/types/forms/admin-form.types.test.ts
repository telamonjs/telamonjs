/**
 * Type-level tests for `FormField.loadField`: a loader with no parameters and a
 * search-as-you-type one (`(search, id)`) both fit, a loader that resolves a
 * function does not. Type-checked by `pnpm type-check` (`tsconfig.typetest.json`);
 * the runtime assertion only keeps vitest happy.
 */
import { describe, expect, it } from 'vitest'
import type { FormField, IOption } from './admin-form'

type Loader = NonNullable<FormField['loadField']>

export const all: Loader = async () => [{ value: '1', label: 'One' }]

export const searching: Loader = async (search?: string, id?: string) =>
  [{ value: id ?? '1', label: search ?? 'One' }] satisfies IOption[]

// @ts-expect-error -- a loader resolves options, never another loader
export const nested: Loader = () => async () => [] as IOption[]

/** The renderer calls it with the typed text, the saved id and the dependent value. */
export const called = (load: Loader) => load('ac', '42', 'parent-1')

describe('FormField.loadField types', () => {
  it('compiles', () => {
    expect([all, searching, nested, called]).toHaveLength(4)
  })
})
