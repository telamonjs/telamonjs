import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { AdminForm } from '../components/forms/AdminForm'
import { renderWithProviders } from '../test/test-utils'
import type { CrudConfig } from '../types/crud'
import type { FormField, FormSection } from '../types/forms/admin-form'
import { submittedValues, type SubmittedForm } from './index'

const price = z.coerce.number().transform(v => Math.round(v * 100))
const order: SubmittedForm = {
  validation: z.object({ kind: z.string(), price, urgent: z.boolean(), carrier: z.string().min(1, 'Choose one') }),
  fields: [
    { name: 'kind', label: 'Kind', type: 'text' },
    { name: 'price', label: 'Price', type: 'text' },
    { name: 'urgent', label: 'Urgent', type: 'boolean' },
    { name: 'carrier', label: 'Carrier', type: 'text', visibleWhen: v => v.kind === 'delivery' },
  ],
}

describe('submittedValues', () => {
  it('gives what the form sends: converted, with the untouched switches, without the hidden fields', async () => {
    expect(await submittedValues(order, { kind: 'pickup', price: '1.50', carrier: 'Acme' })).toEqual({
      values: { kind: 'pickup', price: 150, urgent: false },
    })
  })

  it('gives the errors by field when the form does not send', async () => {
    expect(await submittedValues(order, { kind: 'delivery', price: '1', carrier: '' })).toEqual({
      errors: { carrier: 'Choose one' },
    })
  })

  it('errors of nested fields and of a whole-form rule', async () => {
    const schema = z.object({ person: z.object({ name: z.string().min(1, 'Name') }) })
    const fields: FormField[] = [{ name: 'person.name', label: 'Name', type: 'text' }]
    expect(await submittedValues({ validation: schema, fields }, { person: { name: '' } })).toEqual({
      errors: { 'person.name': 'Name' },
    })
    const rule = schema.refine(() => false, 'No')
    expect(await submittedValues({ validation: rule, fields }, { person: { name: 'Ana' } })).toEqual({
      errors: { '': 'No' },
    })
  })

  it('the date limits, in English', async () => {
    const fields: FormField[] = [{ name: 'end', label: 'End', type: 'date', minDate: '2026-02-01' }]
    const { errors } = await submittedValues({ fields }, { end: '2026-01-01' })
    expect(errors?.end).toMatch(/^Date must be on or after/)
    const nested: FormField[] = [{ name: 'period.end', label: 'End', type: 'date', minDate: { field: 'period.start' } }]
    const period = { start: '2026-02-01', end: '2026-01-01' }
    expect((await submittedValues({ fields: nested }, { period })).errors).toEqual({
      'period.end': expect.stringMatching(/^Date must be on or after/),
    })
  })

  it('takes the form of a CrudConfig as it is', async () => {
    const config = {
      form: { sections: { label: 'Order', fields: order.fields as FormField[] }, validation: order.validation },
    } satisfies Pick<CrudConfig<{ id: string }>, 'form'>
    const { values } = await submittedValues(config.form, { kind: 'pickup', price: '2' })
    expect(values).toEqual({ kind: 'pickup', price: 200, urgent: false })
  })

  it.each<[string, Record<string, unknown>]>([
    ['a hidden field', { kind: 'pickup', price: '1.50', carrier: 'Acme' }],
    ['a hidden field that fails', { kind: 'pickup', price: '1.50' }],
    ['every field', { kind: 'delivery', price: '1.50', carrier: 'Acme', urgent: true }],
  ])('the same as AdminForm: %s', async (_, typed) => {
    const onSubmitValues = vi.fn()
    const sections = [{ label: 'Order', fields: order.fields as FormField[] }] satisfies FormSection[]
    renderWithProviders(<AdminForm sections={sections} validation={order.validation} onSubmitValues={onSubmitValues} />)
    const inputs: Record<string, string> = { carrier: 'Carrier', price: 'Price', kind: 'Kind' }
    if (typed.carrier) fireEvent.change(screen.getByLabelText('Kind'), { target: { value: 'delivery' } })
    for (const [name, label] of Object.entries(inputs))
      if (typed[name]) fireEvent.change(screen.getByLabelText(label), { target: { value: typed[name] } })
    if (typed.urgent) fireEvent.click(screen.getByLabelText('Urgent'))
    fireEvent.submit(screen.getByLabelText('Kind').closest('form')!)
    await waitFor(() => expect(onSubmitValues).toHaveBeenCalled())
    expect(onSubmitValues.mock.calls[0][0]).toEqual((await submittedValues({ sections, validation: order.validation }, typed)).values)
  })
})
