import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createTranslator } from 'next-intl'
import { ptBR } from 'date-fns/locale'
import { renderWithProviders } from '../../test/test-utils'
import { telamonjsMessages } from '../../i18n/messages'
import { MaskedDateRenderer } from './date-renderers'

vi.mock('../../components/datetime/DateTimePicker', () => ({
  DateTimePicker: vi.fn(() => <div />),
  TimePicker: vi.fn(() => <div />),
}))

const t = createTranslator({ locale: 'pt-BR', messages: telamonjsMessages['pt-BR'], namespace: 'telamonjs' })

const originalTZ = process.env.TZ
beforeAll(() => {
  process.env.TZ = 'America/Sao_Paulo'
})
afterAll(() => {
  if (originalTZ === undefined) delete process.env.TZ
  else process.env.TZ = originalTZ
})

function show(value: unknown, extra: Record<string, unknown> = {}) {
  const onChange = vi.fn()
  const field = {
    name: 'd', label: 'D', value, onChange, onBlur: vi.fn(), ref: { current: null },
    required: false, readOnly: false, focus: false, hasError: false, ...extra,
  }
  const { container } = renderWithProviders(<>{MaskedDateRenderer.render({ t, dateFnsLocale: ptBR, field, value })}</>)
  return { input: within(container).getByRole('textbox'), onChange }
}

describe('MaskedDate date-only values (UTC-negative browser)', () => {
  it('runs in a UTC-negative zone', () => {
    expect(new Date('1995-11-24T00:00:00.000Z').getDate()).toBe(23)
  })

  it('midnight-UTC string shows the stored day, not the previous one', () => {
    expect(show('1995-11-24T00:00:00.000Z').input).toHaveValue('24/11/1995')
  })

  it('midnight-UTC Date instance shows the stored day', () => {
    expect(show(new Date('1995-11-24T00:00:00.000Z')).input).toHaveValue('24/11/1995')
  })

  it('a non-midnight instant keeps local semantics', () => {
    // 01:00Z is still the 23rd in Sao Paulo (UTC-3)
    expect(show('1995-11-24T01:00:00.000Z').input).toHaveValue('23/11/1995')
    expect(show('2025-12-25T15:00:00.000Z').input).toHaveValue('25/12/2025')
  })

  it('does not change the form value on mount', () => {
    expect(show('1995-11-24T00:00:00.000Z').onChange).not.toHaveBeenCalled()
  })
})

describe('civil: true (UTC-negative browser)', () => {
  it('shows a YYYY-MM-DD value as that day', () => {
    expect(show('1995-11-24', { civil: true }).input).toHaveValue('24/11/1995')
  })

  it('emits the typed day as YYYY-MM-DD, with no time zone', async () => {
    const { input, onChange } = show('', { civil: true })
    await userEvent.type(input, '24111995')
    expect(onChange).toHaveBeenLastCalledWith('1995-11-24')
  })

  it('without civil, the typed day is still an instant (unchanged behavior)', async () => {
    const { input, onChange } = show('')
    await userEvent.type(input, '24111995')
    expect(onChange).toHaveBeenLastCalledWith(new Date(1995, 10, 24, 12).toISOString()) // local noon
  })
})
