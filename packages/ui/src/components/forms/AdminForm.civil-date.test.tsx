/**
 * `civil: true` date fields: the schema and onSubmit get `YYYY-MM-DD`, whether the
 * record held a midnight-UTC instant / Date or the user typed the day.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { z } from 'zod'
import { AdminForm } from './AdminForm'
import type { FormField } from './AdminForm'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const fields: FormField[] = [{ name: 'due', label: 'Due', type: 'date', civil: true }]
const schema = z.object({ due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })

describe('AdminForm civil date field', () => {
  it('an untouched midnight-UTC Date submits as YYYY-MM-DD and passes a string schema', async () => {
    const onSubmit = vi.fn(async () => ({ success: true }))
    render(
      <AdminForm fields={fields} validation={schema} data={{ due: new Date('2026-03-05T00:00:00.000Z') }} onSubmitValues={onSubmit} />
    )
    await userEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ due: '2026-03-05' })
  })

  it('a typed day submits as YYYY-MM-DD', async () => {
    const onSubmit = vi.fn(async () => ({ success: true }))
    render(<AdminForm fields={fields} validation={schema} data={{ due: '' }} onSubmitValues={onSubmit} />)
    await userEvent.type(screen.getByRole('textbox'), '24111995')
    await userEvent.click(screen.getByRole('button', { name: /salvar/i }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ due: '1995-11-24' })
  })
})
