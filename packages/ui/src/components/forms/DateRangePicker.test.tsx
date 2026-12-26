import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { telamonjsMessages } from '../../i18n/messages'
import { DateRangePicker, type DateRangePickerProps, type DayRange } from './DateRangePicker'
import { DateRangeCalendar, type DateRangeCalendarProps } from './DateRangeCalendar'

expect.extend(axeMatchers)
vi.unmock('../../ui/popover')
vi.unmock('../../ui/button')
vi.unmock('../../ui/calendar')

const trigger = () => screen.getByTestId('date-range-picker-trigger')
const day = (n: number, month = 'março') =>
  screen.getByRole('button', { name: new RegExp(`(^|\\s)${n} de ${month} de 2026`) })
const calendar = () => screen.queryByTestId('date-range-calendar')
const local = (m: number, d: number) => new Date(2026, m - 1, d)

const MARCH: DayRange = { from: '2026-03-02', to: '2026-03-05' }

function setup(props: DateRangePickerProps = {}) {
  const onChange = vi.fn()
  const user = userEvent.setup()
  const view = render(<DateRangePicker value={MARCH} onChange={onChange} {...props} />)
  return { user, onChange, ...view }
}

function embed(props: DateRangeCalendarProps = {}) {
  const onChange = vi.fn()
  const user = userEvent.setup()
  const view = render(<DateRangeCalendar value={MARCH} onChange={onChange} {...props} />)
  return { user, onChange, ...view }
}

describe('Rendering', () => {
  it('shows the period, one day, an open end, or the placeholder', () => {
    const { rerender } = setup()
    expect(trigger()).toHaveTextContent(/^02\/03\/2026 - 05\/03\/2026$/)
    rerender(<DateRangePicker value={{ from: local(3, 2), to: local(3, 2) }} />)
    expect(trigger()).toHaveTextContent(/^02\/03\/2026$/)
    rerender(<DateRangePicker value={{ to: '2026-03-02' }} />)
    expect(trigger()).toHaveTextContent('até 02/03/2026')
    rerender(<DateRangePicker value={undefined} />)
    expect(trigger()).toHaveTextContent('Selecione o período...')
    rerender(<DateRangePicker value={{}} presets={['allTime']} label='Período' />)
    expect(trigger()).toHaveTextContent('Período: Todo o período')
  })

  it.each([
    ['en', '03/02/2026 - 03/05/2026', 'Last 7 days', 'Choose the first day'],
    ['es', '02/03/2026 - 05/03/2026', 'Últimos 7 días', 'Elija el primer día'],
  ] as const)('speaks %s', (locale, period, preset, hint) => {
    render(
      <NextIntlClientProvider locale={locale} messages={telamonjsMessages[locale]} timeZone='UTC'>
        <DateRangePicker value={MARCH} />
        <DateRangeCalendar />
      </NextIntlClientProvider>
    )
    expect(trigger()).toHaveTextContent(period)
    expect(screen.getByRole('button', { name: preset })).toBeInTheDocument()
    expect(screen.getByText(hint)).toHaveAttribute('aria-live', 'polite')
  })

  it('opens on the month of the value, again after browsing away', async () => {
    const { user } = setup()
    await user.click(trigger())
    expect(day(2)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(day(2, 'abril')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(trigger())
    expect(day(2)).toBeInTheDocument()
  })
})

describe('Interactions', () => {
  it.each([
    ['in order', 10, 20],
    ['backwards', 20, 10],
  ])('two clicks %s: nothing halfway, then one onChange and it closes', async (_, first, second) => {
    const { user, onChange } = setup()
    await user.click(trigger())
    await user.click(day(first))
    expect(onChange).not.toHaveBeenCalled()
    expect(calendar()).toBeInTheDocument()
    expect(day(first)).toHaveAccessibleName(/selecionado/)
    expect(day(first).closest('td')).toHaveClass('[&>button]:bg-primary')
    expect(day(second)).not.toHaveAccessibleName(/selecionado/)
    expect(screen.getByText('Agora escolha o último dia')).toHaveAttribute('aria-live', 'polite')
    await user.click(day(second))
    expect(onChange.mock.calls).toEqual([
      [{ from: local(3, 10), to: local(3, 20) }, { from: '2026-03-10', to: '2026-03-20' }],
    ])
    expect(calendar()).not.toBeInTheDocument()
  })

  it('across months, and the same day twice', async () => {
    const { user, onChange } = setup()
    await user.click(trigger())
    await user.click(day(30))
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }))
    await user.click(day(2, 'abril'))
    expect(onChange.mock.lastCall?.[1]).toEqual({ from: '2026-03-30', to: '2026-04-02' })
    await user.click(trigger())
    await user.click(day(9))
    await user.click(day(9))
    expect(onChange.mock.lastCall?.[1]).toEqual({ from: '2026-03-09', to: '2026-03-09' })
  })

  it('closing halfway discards the choice', async () => {
    const { user, onChange } = setup()
    await user.click(trigger())
    await user.click(day(10))
    await user.keyboard('{Escape}')
    expect(onChange).not.toHaveBeenCalled()
    expect(trigger()).toHaveTextContent('02/03/2026 - 05/03/2026')
    await user.click(trigger())
    expect(day(2)).toHaveAccessibleName(/selecionado/)
    expect(day(10)).not.toHaveAccessibleName(/selecionado/)
  })

  it('confirm: only Apply applies, a shortcut included; Cancel discards', async () => {
    const { user, onChange } = setup({
      confirm: true,
      presets: [{ label: 'Quinzena', value: { from: '2026-03-01', to: '2026-03-15' } }],
    })
    await user.click(trigger())
    await user.click(day(10))
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled()
    await user.click(day(12))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(calendar()).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()

    await user.click(trigger())
    await user.click(screen.getByRole('button', { name: 'Quinzena' }))
    expect(screen.getByRole('button', { name: 'Quinzena' })).toHaveAttribute('aria-pressed', 'true')
    expect(onChange).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(onChange.mock.calls).toEqual([[expect.anything(), { from: '2026-03-01', to: '2026-03-15' }]])
  })

  it('clears with a button of its own, reachable by keyboard; `clearable={false}` hides it', async () => {
    const { user, onChange, rerender } = setup()
    screen.getByRole('button', { name: 'Limpar' }).focus()
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith({ from: undefined, to: undefined }, {})
    expect(calendar()).not.toBeInTheDocument()
    rerender(<DateRangePicker value={MARCH} clearable={false} />)
    expect(screen.queryByRole('button', { name: 'Limpar' })).not.toBeInTheDocument()
  })

  it('chooses by keyboard', async () => {
    const { user, onChange } = embed({ presets: [] })
    day(2).focus()
    await user.keyboard('{ArrowRight}{Enter}{ArrowDown}{Enter}')
    expect(onChange.mock.lastCall?.[1]).toEqual({ from: '2026-03-03', to: '2026-03-10' })
  })

  it('chooses the hours too, applied together', async () => {
    const { user, onChange } = embed({ withTime: true, presets: [] })
    await user.click(day(10))
    await user.click(day(12))
    screen.getByRole('slider', { name: 'Início: Horário' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('slider', { name: 'Início: Horário' })).toHaveAttribute('aria-valuetext', '00:30')
    expect(onChange).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(onChange).toHaveBeenCalledWith(
      { from: new Date(2026, 2, 10, 0, 30), to: new Date(2026, 2, 12, 23, 59) },
      { from: '2026-03-10T00:30', to: '2026-03-12T23:59' }
    )
  })
})

describe('Limits', () => {
  it('disables what does not fit, and says how far the last day can be', async () => {
    const { user } = embed({
      minDate: '2026-03-04',
      maxDate: local(3, 28),
      maxDays: 7,
      presets: ['allTime', { label: 'Mês', value: { from: '2026-03-04', to: '2026-03-28' } }],
    })
    expect(day(3)).toBeDisabled()
    expect(day(29)).toBeDisabled()
    expect(day(28)).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Mês' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Todo o período' })).toBeDisabled()
    await user.click(day(12))
    expect(screen.getByText('Agora escolha o último dia (no máximo 7 dias)')).toBeInTheDocument()
    expect(day(5)).toBeDisabled()
    expect(day(6)).toBeEnabled()
    expect(day(18)).toBeEnabled()
    expect(day(19)).toBeDisabled()
  })
})

describe('Time zone', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }))
  afterEach(() => vi.useRealTimers())

  const inZone = (timeZone: string, props: DateRangeCalendarProps) =>
    render(
      <NextIntlClientProvider locale='pt-BR' messages={telamonjsMessages['pt-BR']} timeZone={timeZone}>
        <DateRangeCalendar {...props} />
      </NextIntlClientProvider>
    )

  // The two zones are never on the same day, so at least one differs from the browser's
  it.each([
    ['Pacific/Kiritimati', '2026-03-02'],
    ['Pacific/Pago_Pago', '2026-02-28'],
  ])("today is the provider's (%s)", (timeZone, today) => {
    vi.setSystemTime('2026-03-01T10:30:00Z')
    const onChange = vi.fn()
    inZone(timeZone, { onChange, presets: ['today'] })
    expect(screen.getByRole('button', { name: /^Hoje, / })).toHaveAccessibleName(
      new RegExp(` ${Number(today.slice(8))} de (março|fevereiro) de 2026`)
    )
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(onChange.mock.lastCall?.[1]).toEqual({ from: today, to: today })
    expect(onChange.mock.lastCall?.[0].from).toEqual(new Date(2026, Number(today.slice(5, 7)) - 1, Number(today.slice(8))))
  })

  it('a panel open past midnight: "today" is the new day', () => {
    vi.setSystemTime('2026-03-02T02:59:00Z')
    const onChange = vi.fn()
    inZone('America/Sao_Paulo', { onChange, presets: ['today'] })
    vi.setSystemTime('2026-03-02T03:01:00Z')
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(onChange.mock.lastCall?.[1]).toEqual({ from: '2026-03-02', to: '2026-03-02' })
  })
})

describe('Compatibility', () => {
  it('without `value` it keeps the period itself', async () => {
    const user = userEvent.setup()
    render(<DateRangePicker presets={[{ label: 'Março', value: { from: local(3, 1), to: local(3, 31) } }]} />)
    await user.click(trigger())
    await user.click(screen.getByTestId('date-range-preset-Março'))
    expect(trigger()).toHaveTextContent('01/03/2026 - 31/03/2026')
  })

  it('a preset with Dates hands back the same Dates', async () => {
    const value = { from: new Date(2026, 2, 1, 8), to: new Date(2026, 2, 2, 18) }
    const { user, onChange } = setup({ presets: [{ label: 'Turno', value }] })
    await user.click(trigger())
    await user.click(screen.getByRole('button', { name: 'Turno' }))
    expect(onChange.mock.calls[0][0]).toBe(value)
  })

  it('a new object with the same days, on each render, does not undo the choice in progress', async () => {
    const user = userEvent.setup()
    const spy = vi.fn()
    function App() {
      const [, tick] = useState(0)
      return (
        <>
          <button onClick={() => tick(n => n + 1)}>tick</button>
          <DateRangeCalendar value={{ from: local(3, 2), to: local(3, 5) }} onChange={spy} />
        </>
      )
    }
    render(<App />)
    await user.click(day(10))
    await user.click(screen.getByText('tick'))
    await user.click(day(12))
    expect(spy.mock.lastCall?.[1]).toEqual({ from: '2026-03-10', to: '2026-03-12' })
    // `value` did not move, and neither does the calendar
    expect(day(2)).toHaveAccessibleName(/selecionado/)
  })
})

describe('Accessibility', () => {
  it('names the button after the field and the period', () => {
    setup({ 'aria-label': 'Vigência', id: 'field-x', 'aria-invalid': true })
    expect(trigger()).toHaveAccessibleName('Vigência: 02/03/2026 - 05/03/2026')
    expect(trigger()).toHaveAttribute('id', 'field-x')
  })

  it('has no axe violations', async () => {
    const { container } = embed({ withTime: true, numberOfMonths: 2 })
    expect(await axe(container)).toHaveNoViolations()
  })
})
