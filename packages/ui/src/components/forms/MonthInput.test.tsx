import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { axe } from 'vitest-axe'
import { telamonjsMessages } from '../../i18n/messages'
import type { TelamonjsLocale } from '../../i18n/locales'
import { MonthInput, type MonthInputProps } from './MonthInput'

vi.unmock('../../ui/popover')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('@radix-ui/react-slot')

function setup(props: Partial<MonthInputProps> = {}, locale: TelamonjsLocale = 'en') {
  const onChange = vi.fn()
  function Field() {
    const [month, setMonth] = useState(props.value ?? '')
    return (
      <NextIntlClientProvider locale={locale} messages={telamonjsMessages[locale]} timeZone='America/Sao_Paulo'>
        <MonthInput
          aria-label='Reference'
          {...props}
          value={month}
          onChange={(...args) => {
            onChange(...args)
            setMonth(args[0])
          }}
        />
        <button type='button' onClick={() => setMonth('2024-02')}>
          outside
        </button>
      </NextIntlClientProvider>
    )
  }
  const view = render(<Field />)
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Reference' })
  return { ...view, onChange, input, user: userEvent.setup() }
}
const trigger = () => screen.getByTestId('month-trigger')
const panel = () => within(screen.getByRole('dialog'))
const month = (name: string | RegExp) => panel().getByRole('button', { name })

describe('MonthInput', () => {
  describe('Rendering', () => {
    it('shows the value as MM/YYYY and follows it', async () => {
      const { input, user } = setup({ value: '2026-03' })
      expect(input).toHaveValue('03/2026')
      await user.click(screen.getByText('outside'))
      expect(input).toHaveValue('02/2024')
    })

    it.each([
      ['en', 'MM/YYYY', 'Choose a month', 'Mar', 'March 2026'],
      ['pt-BR', 'MM/AAAA', 'Escolher o mês', 'mar', 'março de 2026'],
      ['es', 'MM/AAAA', 'Elegir el mes', 'mar', 'marzo de 2026'],
    ] as const)('speaks %s', async (locale, placeholder, open, short, long) => {
      const { input, user } = setup({}, locale)
      expect(input).toHaveAttribute('placeholder', placeholder)
      await user.type(input, '032026')
      await user.click(screen.getByRole('button', { name: open }))
      expect(month(long)).toHaveTextContent(new RegExp(`^${short}$`))
      expect(month(long)).toHaveAttribute('aria-pressed', 'true')
    })
  })

  describe('Typing', () => {
    it.each([
      ['032026', '03/2026'],
      ['03/2026', '03/2026'],
      ['3/2026', '03/2026'],
      ['32026', '03/2026'],
    ])('%s gives 2026-03', async (typed, shown) => {
      const { input, onChange, user } = setup()
      await user.type(input, typed)
      expect(input).toHaveValue(shown)
      expect(onChange).toHaveBeenLastCalledWith('2026-03')
    })

    it('takes a pasted value', async () => {
      const { input, onChange, user } = setup()
      await user.click(input)
      await user.paste('2026-11')
      expect(input).toHaveValue('11/2026')
      expect(onChange).toHaveBeenLastCalledWith('2026-11')
    })

    it('what is not a month gives no month, stays on screen and is marked', async () => {
      const { input, onChange, user } = setup({ value: '2026-03' })
      await user.clear(input)
      expect(onChange).toHaveBeenLastCalledWith('')
      await user.type(input, '132026')
      expect(onChange).toHaveBeenLastCalledWith('', '13/2026')
      expect(input).toHaveValue('13/2026')
      expect(input).toBeInvalid()
    })

    it('half a month is marked only on leaving', async () => {
      const { input, user } = setup()
      await user.type(input, '0320')
      expect(input).not.toHaveAttribute('aria-invalid', 'true')
      await user.tab()
      expect(input).toBeInvalid()
      expect(input).toHaveValue('03/20')
    })

    it('a month outside min and max is refused', async () => {
      const { input, onChange, user } = setup({ min: '2026-02', max: '2026-10' })
      await user.type(input, '012026')
      expect(onChange).toHaveBeenLastCalledWith('', '01/2026')
      expect(input).toBeInvalid()
      await user.clear(input)
      await user.type(input, '022026')
      expect(onChange).toHaveBeenLastCalledWith('2026-02')
      expect(input).not.toHaveAttribute('aria-invalid', 'true')
    })
  })

  describe('Panel', () => {
    it('chooses a month of another year and closes', async () => {
      const { input, onChange, user } = setup({ value: '2026-03' })
      await user.click(trigger())
      expect(month('March 2026')).toHaveFocus()
      await user.click(month('Next year'))
      await user.click(month('December 2027'))
      expect(onChange).toHaveBeenLastCalledWith('2027-12')
      expect(input).toHaveValue('12/2027')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('disables what min and max leave out, and opens on an allowed month', async () => {
      const { user } = setup({ min: '2020-03', max: '2021-02' })
      await user.click(trigger())
      expect(month('February 2021')).toHaveFocus()
      expect(month('March 2021')).toBeDisabled()
      expect(month('Next year')).toBeDisabled()
      await user.click(month('Previous year'))
      expect(month('February 2020')).toBeDisabled()
      expect(month('March 2020')).toBeEnabled()
      expect(month('Previous year')).toBeDisabled()
    })

    it('by the keyboard alone: arrows, pages, ends, across years and never past a limit', async () => {
      const { input, onChange, user } = setup({ value: '2026-03', max: '2027-05' })
      await user.tab()
      expect(input).toHaveFocus()
      await user.tab()
      await user.tab()
      expect(trigger()).toHaveFocus()
      await user.keyboard('{Enter}')
      const go = async (key: string, to: string) => {
        await user.keyboard(`{${key}}`)
        expect(month(to)).toHaveFocus()
      }
      await go('ArrowLeft', 'February 2026')
      await go('ArrowUp', 'November 2025')
      await go('ArrowDown', 'February 2026')
      await go('ArrowRight', 'March 2026')
      await go('End', 'December 2026')
      await go('Home', 'January 2026')
      await go('PageDown', 'January 2027')
      await go('End', 'May 2027')
      await go('ArrowRight', 'May 2027')
      await go('PageUp', 'May 2026')
      await user.keyboard('{Enter}')
      expect(onChange).toHaveBeenLastCalledWith('2026-05')
      expect(trigger()).toHaveFocus()
    })
  })

  describe('Clearing', () => {
    it('the X clears and gives the focus back; none when empty, mandatory or disabled', async () => {
      const { input, onChange, user, unmount } = setup({ value: '2026-03' })
      await user.click(screen.getByRole('button', { name: 'Clear' }))
      expect(onChange).toHaveBeenLastCalledWith('')
      expect(input).toHaveValue('')
      expect(input).toHaveFocus()
      expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
      unmount()
      setup({ value: '2026-03', clearable: false }).unmount()
      setup({ value: '2026-03', disabled: true })
      expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
      expect(trigger()).toBeDisabled()
    })

    it('clears a text that is not a month too', async () => {
      const { input, user } = setup()
      await user.type(input, '13')
      await user.click(screen.getByRole('button', { name: 'Clear' }))
      expect(input).toHaveValue('')
    })
  })

  describe('Accessibility', () => {
    it('no violations, closed and open', async () => {
      const { container } = setup({ value: '2026-03', min: '2026-02' })
      expect((await axe(container)).violations).toEqual([])
      fireEvent.click(trigger())
      expect(month('March 2026')).toHaveFocus()
      expect((await axe(screen.getByRole('dialog'))).violations).toEqual([])
    })
  })
})
