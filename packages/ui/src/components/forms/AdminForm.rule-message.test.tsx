/**
 * A rule between fields without a `path` has no field to show its message under.
 */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { FormSection } from '../../types/forms/admin-form'
import { AdminForm } from './AdminForm'

vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('./ValidationErrors')

const RULE = 'The end is before the start'
const sections: FormSection[] = [
  { label: 'Start', fields: [{ name: 'start', label: 'Start', type: 'text' }] },
  { label: 'End', fields: [{ name: 'end', label: 'End', type: 'text' }] },
]
const validation = z
  .object({ start: z.string(), end: z.string().max(3, 'Too long') })
  .refine(v => v.end >= v.start, RULE)
const submit = () => userEvent.click(screen.getByTestId('form-submit-button'))

describe('AdminForm: a rule without a path', () => {
  it.each([false, true])('shows its message above the footer (tabs: %s), until a submit that passes', async useTabs => {
    const onSubmitValues = vi.fn(async () => ({ success: true }))
    render(
      <AdminForm
        sections={sections}
        useTabs={useTabs}
        data={{ start: '2', end: '1' }}
        validation={validation}
        onSubmitValues={onSubmitValues}
        onSuccess={vi.fn()}
      />
    )
    await submit()
    expect(await screen.findByRole('alert')).toHaveTextContent(RULE)
    expect(onSubmitValues).not.toHaveBeenCalled()
    await userEvent.clear(screen.getByRole('textbox', { name: 'Start' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Start' }), '0')
    await submit()
    await waitFor(() => expect(onSubmitValues).toHaveBeenCalled())
    expect(screen.queryByText(RULE)).not.toBeInTheDocument()
  })

  it('goes away when it is a field that blocks the next submit', async () => {
    render(<AdminForm sections={sections} data={{ start: '2', end: '1' }} validation={validation} onSubmitValues={vi.fn()} />)
    await submit()
    expect(await screen.findByText(RULE)).toBeInTheDocument()
    await userEvent.clear(screen.getByRole('textbox', { name: 'End' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'End' }), '9999')
    await submit()
    await waitFor(() => expect(screen.queryByText(RULE)).not.toBeInTheDocument())
    expect(screen.getAllByText('Too long').length).toBeGreaterThan(0)
  })

  it('does not block when a hidden field fails too: it counts on what is not there', async () => {
    const onSubmitValues = vi.fn(async () => ({ success: true }))
    render(
      <AdminForm
        fields={[
          { name: 'start', label: 'Start', type: 'text' },
          { name: 'end', label: 'End', type: 'text', visibleWhen: () => false },
        ]}
        data={{ start: '2', end: '99999' }}
        validation={z.object({ start: z.string(), end: z.string().max(3) }).refine(() => false, RULE)}
        onSubmitValues={onSubmitValues}
        onSuccess={vi.fn()}
      />
    )
    await submit()
    await waitFor(() => expect(onSubmitValues).toHaveBeenCalled())
  })
})
