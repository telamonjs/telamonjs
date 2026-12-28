import { describe, expect, it, vi } from 'vitest'
import type { FormField, FormSection } from '../../types/forms/admin-form'
import { urlDefaultValues } from './url-defaults'

const convert = (raw: Record<string, string>, fields: Partial<FormField>[], section: Partial<FormSection> = {}) =>
  urlDefaultValues(raw, [
    { label: 'Data', fields: fields.map(f => ({ label: f.name ?? '', type: 'text', ...f })) as FormField[], ...section },
  ])
const one = async (type: FormField['type'], value: string, extra: Partial<FormField> = {}) =>
  (await convert({ x: value }, [{ name: 'x', type, ...extra }])).x

describe('urlDefaultValues', () => {
  it('converts by the type of the field, to what the field itself emits', async () => {
    expect(await one('text', 'Acme & Co')).toBe('Acme & Co')
    expect(await one('number', '12')).toBe(12)
    expect(await one('float', '1.50')).toBe('1.5')
    expect(await one('currency', '10')).toBe('10.00')
    expect(await one('boolean', 'true')).toBe(true)
    expect(await one('checkbox', '0')).toBe(false)
    expect(await one('date', '2026-03-04', { civil: true })).toBe('2026-03-04')
    expect(new Date((await one('date', '2026-03-04')) as string).getDate()).toBe(4)
    expect(await one('datetime', '2026-03-04T10:00:00Z')).toBe('2026-03-04T10:00:00.000Z')
    expect(await one('time', '09:30')).toBe('09:30')
    expect(await one('month', '2026-03')).toBe('2026-03')
  })

  it.each([
    ['number', 'abc'],
    ['number', ' '],
    ['currency', 'Infinity'],
    ['boolean', 'yes'],
    ['date', '2026-02-31'],
    ['date', '04/03/2026'],
    ['datetime', 'soon'],
    ['time', '25:00'],
    ['month', '2026-13'],
    ['text', ''],
    // what the person cannot see, or that is more than text
    ['hidden', '1'],
    ['password', '1'],
    ['richtext', '<b>1</b>'],
    ['file', '1'],
  ] as const)('ignores an invalid %s (%s)', async (type, value) => {
    expect(await convert({ x: value }, [{ name: 'x', type }])).toEqual({})
  })

  it('an option has to exist, and keeps its own type', async () => {
    const loadField = vi.fn(async () => [{ value: 7, label: 'Acme' }, { value: 'b', label: 'B' }])
    expect(await one('relationship', '7', { loadField })).toBe(7)
    expect(loadField).toHaveBeenCalledWith('', '7', undefined)
    expect(await one('radio', 'b', { loadField })).toBe('b')
    expect(await one('relationship', '9', { loadField })).toBeUndefined()
    expect(await one('relationship', '7', { loadField: async () => Promise.reject(new Error('Offline')) })).toBeUndefined()
  })

  it('a field that depends on another is loaded for the value of that one', async () => {
    const loadField = vi.fn(async () => [{ value: 'c1', label: 'C1' }])
    const values = await convert({ city: 'c1', state: 's' }, [
      { name: 'state' },
      { name: 'city', type: 'relationship', dependsOn: 'state', loadField },
    ])
    expect(values).toEqual({ state: 's', city: 'c1' })
    expect(loadField).toHaveBeenCalledWith('', 'c1', 's')
  })

  it('only fields the create form shows', async () => {
    expect(await convert({ ghost: '1', late: '2', ok: '3' }, [{ name: 'late', editOnly: true }, { name: 'ok' }])).toEqual({ ok: '3' })
    expect(await convert({ ok: '3' }, [{ name: 'ok' }], { editOnly: true })).toEqual({})
  })
})
