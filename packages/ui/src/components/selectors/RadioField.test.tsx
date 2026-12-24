/** The `radio` field type, in AdminForm and WizardForm; in a confirm dialog: confirm-action-dialog.test. */
import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { z } from 'zod'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { AdminForm } from '../forms/AdminForm'
import { WizardForm } from '../forms/WizardForm'
import { validateFormField } from '../forms/validators/config-validator'
import { withAppMessages } from '../../test/intl'
import type { FormField } from '../../types/forms/admin-form'

expect.extend(axeMatchers)
vi.unmock('../../ui/label')
vi.unmock('../../ui/button')
vi.unmock('@radix-ui/react-slot')
vi.unmock('@radix-ui/react-label')

const priority: FormField = {
  name: 'priority',
  label: 'Priority',
  type: 'radio',
  required: true,
  loadField: async () => [
    { value: 1, label: 'Low' },
    { value: 2, label: 'High' },
  ],
}
const validation = z.object({ priority: z.number({ message: 'Pick one' }) }).passthrough()
const wrapper = withAppMessages({})
const show = (fields: FormField[], data?: Record<string, unknown>) => {
  const onSubmitValues = vi.fn(async (_values: Record<string, unknown>) => ({ success: true }))
  const view = render(<AdminForm fields={fields} data={data} onSubmitValues={onSubmitValues} validation={validation} />, { wrapper })
  const submit = () => userEvent.click(document.querySelector('button[type="submit"]')!)
  return { ...view, onSubmitValues, submit }
}

describe('radio field', () => {
  it('shows every option of loadField, and submits the value with its own type', async () => {
    const { onSubmitValues, submit } = show([priority])
    await userEvent.click(await screen.findByRole('radio', { name: 'High' }))
    expect(screen.getByRole('radiogroup', { name: 'Priority' })).toBeInTheDocument()
    await submit()
    await waitFor(() => expect(onSubmitValues).toHaveBeenCalled())
    expect(onSubmitValues.mock.calls[0][0]).toMatchObject({ priority: 2 })
  })

  it('opens on the saved value; readOnly cannot change it', async () => {
    show([{ ...priority, readOnly: true }], { priority: 1 })
    expect(await screen.findByRole('radio', { name: 'Low' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'High' })).toBeDisabled()
  })

  it('is marked invalid by the schema', async () => {
    const { onSubmitValues, submit } = show([priority])
    await screen.findByRole('radio', { name: 'Low' })
    await submit()
    await waitFor(() => expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true'))
    expect(onSubmitValues).not.toHaveBeenCalled()
  })

  it('reloads with dependsOn, and drops the choice made for the other value', async () => {
    const loadField = vi.fn(async (_search?: string, _id?: string, country?: string) => [
      { value: `${country}-1`, label: `Plan ${country}` },
    ])
    show([
      { name: 'country', label: 'Country', type: 'radio', loadField: async () => [{ value: 'br', label: 'BR' }, { value: 'us', label: 'US' }] },
      { name: 'plan', label: 'Plan', type: 'radio', dependsOn: 'country', loadField },
    ], { country: 'br', plan: 'br-1' })
    expect(await screen.findByRole('radio', { name: 'Plan br' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'US' }))
    expect(await screen.findByRole('radio', { name: 'Plan us' })).not.toBeChecked()
  })

  it('says when the options failed to load, and when there is no loadField', async () => {
    show([
      { ...priority, loadField: () => Promise.reject(new Error('offline')) },
      { ...priority, name: 'other', loadField: undefined },
    ])
    expect(await screen.findByText('Error: offline')).toBeInTheDocument()
    expect(screen.getByText(/requires a loadField function/)).toBeInTheDocument()
    expect(validateFormField({ ...priority, loadField: undefined }).errors).toHaveLength(1)
  })

  it('works in WizardForm', async () => {
    const onSubmit = vi.fn(async () => {})
    render(
      <WizardForm
        steps={[{ id: 'a', title: 'A', sections: [{ label: 'S', fields: [priority] }] }]}
        onSubmit={onSubmit}
      />,
      { wrapper }
    )
    await userEvent.click(await screen.findByRole('radio', { name: 'Low' }))
    await userEvent.click(screen.getByTestId('wizard-next-button'))
    await userEvent.click(await screen.findByTestId('wizard-submit-button'))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ priority: 1 })))
  })

  describe('a loadField written inline', () => {
    const loadField = vi.fn(async () => [{ value: 1, label: 'Low' }])
    // `rerenders`: the page renders on every keystroke, and each time makes a new loadField
    function Page({ rerenders }: { rerenders: boolean }) {
      const [, setText] = useState('')
      return (
        <div onInput={e => rerenders && setText((e.target as HTMLInputElement).value)}>
          <WizardForm
            onSubmit={async () => {}}
            steps={[
              {
                id: 'a',
                title: 'A',
                sections: [{ label: 'S', fields: [{ name: 'note', label: 'Note', type: 'text' }, { ...priority, loadField: () => loadField() }] }],
              },
            ]}
          />
        </div>
      )
    }

    it.each([
      ['typing in the wizard does not load again', false, 1],
      ['a page that renders on every keystroke loads once more, when the typing stops', true, 2],
    ])('%s', async (_name, rerenders, calls) => {
      loadField.mockClear()
      render(<Page rerenders={rerenders} />, { wrapper })
      await screen.findByRole('radio', { name: 'Low' })
      await userEvent.type(screen.getByLabelText('Note'), 'some long note')
      await new Promise(r => setTimeout(r, 400))
      expect(loadField).toHaveBeenCalledTimes(calls)
      expect(screen.getByRole('radio', { name: 'Low' })).toBeInTheDocument()
    })
  })

  it('has no axe violations', async () => {
    const { container } = show([{ ...priority, description: 'How fast' }])
    await screen.findByRole('radio', { name: 'Low' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
