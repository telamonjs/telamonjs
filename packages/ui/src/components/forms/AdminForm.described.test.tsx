/**
 * What describes a field, its help text and its error, is on the control itself.
 */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { FormField } from '../../types/forms/admin-form'
import { AdminForm } from './AdminForm'

vi.unmock('../../ui/button')
vi.unmock('../../ui/popover')
vi.unmock('../../ui/input')

const loadField = async () => [{ value: 'a', label: 'Acme' }]
const FIELDS: [type: string, field: Partial<FormField>, control: () => HTMLElement | null][] = [
  ['text', {}, () => screen.queryByRole('textbox', { name: 'Order' })],
  ['relationship', { loadField }, () => screen.queryByRole('combobox', { name: 'Order' })],
  ['multiselect', { loadField }, () => screen.queryByRole('combobox', { name: 'Order' })],
  ['time', {}, () => screen.queryByTestId('time-picker-trigger')],
  ['fileupload', {}, () => document.querySelector('input[type=file]')],
  ['richtext', {}, () => screen.queryByRole('textbox', { name: 'Order' })],
]

/** The texts `aria-describedby` points to; an id that nobody has is `undefined` */
const describedBy = (el: HTMLElement | null) =>
  (el?.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map(id => document.getElementById(id)?.textContent)

describe('AdminForm: what describes a field', () => {
  it.each(FIELDS)('%s: the help text, and the error once there is one', async (type, extra, control) => {
    render(
      <AdminForm
        fields={[{ name: 'order', label: 'Order', description: 'As in the invoice', type, ...extra } as FormField]}
        validation={z.object({ order: z.any().refine(() => false, 'Not this one') })}
        onSubmitValues={vi.fn()}
      />
    )
    await waitFor(() => expect(describedBy(control())).toEqual(['As in the invoice']))
    await userEvent.click(screen.getByTestId('form-submit-button'))
    await waitFor(() => expect(describedBy(control())).toEqual(['Not this one', 'As in the invoice']))
  })

  it('an app that points at `<name>-error` still finds it', async () => {
    render(
      <AdminForm
        fields={[{ name: 'order', label: 'Order', type: 'text' }]}
        validation={z.object({ order: z.any().refine(() => false, 'Not this one') })}
        onSubmitValues={vi.fn()}
      />
    )
    await userEvent.click(screen.getByTestId('form-submit-button'))
    await waitFor(() => expect(document.getElementById('order-error')).toHaveTextContent('Not this one'))
  })
})
