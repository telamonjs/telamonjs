/** A submit button out of the form (`formId` + `hideButtons`): the one of a page header. */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { withAppMessages } from '../../test/intl'
import type { FormSection } from '../../types/forms/admin-form'
import { Button } from '../../ui/button'
import { CreateForm } from './CreateForm'
import { EditForm } from './EditForm'

vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
let phone = false
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => phone }))
beforeEach(() => {
  phone = false
})

const sections: FormSection[] = [
  { label: 'Order', fields: [{ name: 'code', label: 'Code', type: 'text', required: true }] },
  { label: 'Notes', fields: [{ name: 'notes', label: 'Notes', type: 'text' }] },
]
const save = vi.fn(async () => ({ success: true }))
const wrapper = withAppMessages({})
const header = (
  <Button type='submit' form='order-form'>
    Save
  </Button>
)

describe('a submit button out of the form', () => {
  it.each([true, false])('validates and submits; tabs: %s', async useTabs => {
    save.mockClear()
    const user = userEvent.setup()
    render(
      <>
        {header}
        <EditForm id='7' data={{ code: 'A' }} formId='order-form' hideButtons useTabs={useTabs} sections={sections} validation={z.object({ code: z.string().min(1), notes: z.string().optional() })} onSubmitValues={save} onSuccess={() => {}} />
      </>,
      { wrapper }
    )
    // the only one, with tabs too
    expect(screen.queryByTestId('form-submit-button')).toBeNull()
    const code = screen.getByRole('textbox', { name: /Code/ })
    await user.clear(code)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(save).not.toHaveBeenCalled()
    await user.type(code, 'B')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ code: 'B', id: '7' })))
  })

  it('with tabs: Previous and Next stay, and a phone has no empty bar', () => {
    const form = <CreateForm formId='order-form' hideButtons useTabs sections={sections} onSubmitValues={save} />
    const { unmount, container } = render(form, { wrapper })
    expect(container.querySelector('form')).toHaveAttribute('id', 'order-form')
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument()
    unmount()
    phone = true
    render(form, { wrapper })
    expect(document.querySelector('[data-slot=form-tabs-footer]')).toBeNull()
    expect(document.querySelector('form')).toBeInTheDocument()
  })
})
