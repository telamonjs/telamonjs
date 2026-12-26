import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { RelationshipRenderer } from './renderers/select-renderers'
import { AdminForm, type FormField } from '../components/forms/AdminForm'

vi.unmock('../ui/popover')
vi.unmock('../ui/button')
vi.unmock('@radix-ui/react-slot')

const customer: FormField = {
  name: 'customer',
  label: 'Customer',
  type: 'relationship',
  loadField: async () => [{ value: '1', label: 'Acme' }],
}
const show = (field: Partial<FormField> & { disabled?: boolean } = {}, onSubmitValues = vi.fn()) => {
  render(
    <AdminForm
      fields={[{ name: 'note', label: 'Note', type: 'text' }, { ...customer, ...field }]}
      validation={z.object({ note: z.string().optional(), customer: z.string().min(1) })}
      onSubmitValues={onSubmitValues}
    />
  )
  return screen.findByRole('combobox', { name: 'Customer' })
}

describe('relationship field', () => {
  it('`focus: true` focuses it, without opening the list', async () => {
    const field = await show({ focus: true })
    await waitFor(() => expect(field).toHaveFocus())
    expect(field).toHaveAttribute('aria-expanded', 'false')
  })

  it('a submit that it blocks focuses it, without opening the list', async () => {
    const save = vi.fn()
    const field = await show({}, save)
    expect(field).not.toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(field).toHaveFocus())
    expect(field).toHaveAttribute('aria-expanded', 'false')
    expect(save).not.toHaveBeenCalled()
  })

  it.each([{ disabled: true }, { readOnly: true }])('%j disables it', async props => {
    const field = { ...customer, value: '', onChange: vi.fn(), ...props }
    render(RelationshipRenderer.render({ field, value: '', t: ((k: string) => k) as never, dateFnsLocale: undefined as never }))
    expect(await screen.findByRole('combobox', { name: 'Customer' })).toBeDisabled()
  })
})
