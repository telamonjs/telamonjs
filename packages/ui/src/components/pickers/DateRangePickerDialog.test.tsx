import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DateRangePickerDialog, type DateRangePickerDialogProps } from './DateRangePickerDialog'

vi.unmock('../../ui/popover')
vi.unmock('../../ui/button')
vi.unmock('../../ui/calendar')

const day = (n: number) => screen.getByRole('button', { name: new RegExp(` ${n} de março de 2026`) })
const value = { start: new Date(2026, 2, 2, 10), end: new Date(2026, 2, 4, 18) }

async function open(props: Partial<DateRangePickerDialogProps> = {}) {
  const onChange = vi.fn()
  const user = userEvent.setup()
  render(<DateRangePickerDialog value={value} onChange={onChange} {...props} />)
  screen.getByRole('combobox').focus()
  await user.keyboard('{Enter}')
  return { user, onChange }
}

describe('DateRangePickerDialog', () => {
  it('two clicks keep the hours, applied when it closes', async () => {
    const { user, onChange } = await open()
    await user.click(day(12))
    expect(screen.getByText('Agora escolha o último dia (no máximo 7 dias)')).toBeInTheDocument()
    await user.click(day(9))
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(onChange.mock.calls).toEqual([[{ start: new Date(2026, 2, 9, 10), end: new Date(2026, 2, 12, 18) }]])
  })

  it('closing untouched or halfway changes nothing', async () => {
    const { user, onChange } = await open()
    await user.keyboard('{Escape}')
    await user.keyboard('{Enter}')
    await user.click(day(12))
    await user.keyboard('{Escape}')
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(day(2)).toHaveAccessibleName(/selecionado/)
  })

  it('never cuts: too long a period cannot be clicked, or says so and is not applied', async () => {
    const { user, onChange } = await open({ maxDays: 2 })
    await user.click(day(10))
    expect(day(13)).toBeDisabled()
    await user.click(day(12)) // 10:00 to 18:00 two days later: over 48 hours
    expect(screen.getByText('O período pode ter no máximo 2 dias')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: '24h' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '7d' })).toBeDisabled()
  })

  it('a shortcut applies at once, whatever was halfway', async () => {
    const { user, onChange } = await open()
    await user.click(day(12))
    await user.click(screen.getByTestId('date-range-preset-24h'))
    expect(onChange).toHaveBeenCalledTimes(1)
    const [{ start, end }] = onChange.mock.calls[0]
    expect(end - start).toBe(24 * 3_600_000)
    expect(screen.queryByRole('button', { name: '24h' })).not.toBeInTheDocument()
  })
})
