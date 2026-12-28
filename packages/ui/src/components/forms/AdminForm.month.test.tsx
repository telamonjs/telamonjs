import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { submittedValues } from '../../testing'
import { AdminForm, type FormField } from './AdminForm'
import { ReviewStep } from './ReviewStep'

vi.unmock('../../ui/input')
vi.unmock('../../ui/button')
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const fields: FormField[] = [
  { name: 'start', label: 'Start', type: 'month', maxDate: '2026-10' },
  { name: 'end', label: 'End', type: 'month', minDate: { field: 'start' } },
]
const save = () => userEvent.click(screen.getByRole('button', { name: /salvar/i }))

describe("AdminForm type: 'month'", () => {
  it('sends what is typed as YYYY-MM', async () => {
    const onSubmit = vi.fn(async () => ({ success: true }))
    render(<AdminForm fields={fields} onSubmitValues={onSubmit} />)
    await userEvent.type(screen.getByTestId('field-start'), '032026')
    await save()
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0]).toEqual([expect.objectContaining({ start: '2026-03' })])
  })

  it.each([
    ['132026', /Mês inválido/],
    ['0320', /Mês inválido/],
    ['112026', /O mês deve ser até 10\/2026/],
  ])('%s does not leave the form', async (typed, message) => {
    const onSubmit = vi.fn()
    render(<AdminForm fields={fields} onSubmitValues={onSubmit} />)
    await userEvent.type(screen.getByTestId('field-start'), typed)
    await save()
    await waitFor(() => expect(screen.getAllByText(message).length).toBeGreaterThan(0))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByTestId('field-start')).toBeInvalid()
  })

  it('an untouched Date or day of the record leaves as its month', async () => {
    const start = new Date('2026-03-01T00:00:00Z')
    expect(await submittedValues({ fields }, { start, end: '2026-03-15' })).toEqual({
      values: { start: '2026-03', end: '2026-03' },
    })
  })

  it('submittedValues gives the errors, by name, of a nested field too', async () => {
    expect((await submittedValues({ fields }, { start: '2026-03', end: '2026-02' })).errors).toEqual({
      end: 'Month must be 03/2026 or later',
    })
    const nested: FormField[] = [{ name: 'period.month', label: 'Month', type: 'month' }]
    expect((await submittedValues({ fields: nested }, { period: { month: '13/2026' } })).errors).toEqual({
      'period.month': 'Invalid month',
    })
  })

  it('readOnly: the month on screen, nothing to open or clear', () => {
    render(<AdminForm fields={[{ ...fields[0], readOnly: true }]} data={{ start: '2026-03' }} onSubmitValues={vi.fn()} />)
    expect(screen.getByTestId('field-start')).toHaveValue('03/2026')
    expect(screen.getByTestId('field-start')).toBeDisabled()
    expect(screen.queryByTestId('month-clear')).not.toBeInTheDocument()
  })

  it('the review of a wizard shows it as a month', () => {
    render(
      <ReviewStep
        data={{ start: '2026-03' }}
        steps={[{ id: 'a', title: 'A', sections: [{ label: 'A', fields }] }]}
        onEdit={() => {}}
      />
    )
    expect(screen.getByText('03/2026')).toBeInTheDocument()
  })
})
