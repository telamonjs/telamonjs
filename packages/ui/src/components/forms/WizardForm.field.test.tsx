/** The wizard where apps reach it: a field of a real AdminForm. */
import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AdminForm } from './AdminForm'
import { getInputByName } from './test-helpers'

describe("the 'wizard' field of an AdminForm", () => {
  const field = {
    name: 'details',
    label: 'Details',
    type: 'wizard' as const,
    wizardSteps: [
      { id: 'a', title: 'A', sections: [{ label: 'A', fields: [{ name: 'code', label: 'Code', type: 'text' as const }, { name: 'notes', label: 'Notes', type: 'textarea' as const }] }] },
    ],
  }

  it('has no form inside the form, and Enter in a field does not submit the outer one', async () => {
    const user = userEvent.setup()
    const onSubmitValues = vi.fn(async () => ({ success: true }))
    render(<AdminForm fields={[{ name: 'title', label: 'Title', type: 'text' }, field]} onSubmitValues={onSubmitValues} />)
    expect(document.querySelector('form form')).toBeNull()

    await user.type(screen.getByLabelText('Code'), 'X1{Enter}')
    expect(onSubmitValues).not.toHaveBeenCalled()
    await user.type(screen.getByLabelText('Notes'), 'one{Enter}two')
    expect(screen.getByLabelText('Notes')).toHaveValue('one\ntwo')

    // The outer form's own fields still submit with Enter
    await user.type(getInputByName('title'), 'T{Enter}')
    await waitFor(() => expect(onSubmitValues).toHaveBeenCalledTimes(1))
  })
})
