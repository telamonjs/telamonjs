import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm, useWatch, Controller } from 'react-hook-form'
import { ptBR as dateFnsLocale } from 'date-fns/locale'
import { t } from '../../test/i18n'
import { withAppMessages } from '../../test/intl'
import {
  NumberRenderer,
  FloatRenderer,
  CurrencyRenderer,
  parseLocaleNumber,
  parseTypedNumber,
} from './number-renderers'
import type { FieldRenderer } from './types'

/** Stateful harness: behaves like RHF's Controller (value flows back into the field). */
function Harness({
  renderer,
  initial,
  scale,
  disabled,
  onValue,
}: {
  renderer: FieldRenderer
  initial?: unknown
  scale?: number
  disabled?: boolean
  onValue: (v: unknown) => void
}) {
  const [value, setValue] = React.useState<unknown>(initial)
  const field = {
    name: 'valor',
    label: 'Valor',
    value,
    placeholder: 'valor',
    scale,
    disabled,
    onChange: (v: unknown) => {
      setValue(v)
      onValue(v)
    },
    onBlur: vi.fn(),
  }
  return renderer.render({ t, dateFnsLocale, field, value })
}

const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0]

describe('number renderers', () => {
  describe('parseLocaleNumber', () => {
    it('accepts comma and dot decimal separators', () => {
      expect(parseLocaleNumber('7,5')).toBe(7.5)
      expect(parseLocaleNumber('12.50')).toBe(12.5)
      expect(parseLocaleNumber('0.8')).toBe(0.8)
      expect(parseLocaleNumber('12,')).toBe(12)
    })
    it('returns undefined for empty/partial-without-digits', () => {
      expect(parseLocaleNumber('')).toBeUndefined()
      expect(parseLocaleNumber('-')).toBeUndefined()
      expect(parseLocaleNumber(',')).toBeUndefined()
    })
  })

  describe('parseTypedNumber', () => {
    it.each([
      // [pt-BR, en, value]
      ['1.500,00', '1,500.00', 1500],
      ['1.234.567,89', '1,234,567.89', 1234567.89],
      ['1.234.567', '1,234,567', 1234567],
      ['1.500,', '1,500.', 1500],
      ['1500,5', '1500.5', 1500.5],
      ['0,125', '0.125', 0.125],
      // the other separator alone is still a decimal one where it cannot be thousands
      ['12.5', '12,5', 12.5],
      ['12.50', '12,50', 12.5],
      ['0.500', '0,500', 0.5],
      ['1234.500', '1234,500', 1234.5],
      ['.5', ',5', 0.5],
      // neither reading fits: no guess
      ['1.500.0', '1,500,0', null],
      ['12.5,0', '12,5.0', null],
    ])('%s in pt-BR and %s in en are %s', (br, en, value) => {
      expect(parseTypedNumber(br, 'pt-BR')).toBe(value)
      expect(parseTypedNumber(en, 'en')).toBe(value)
    })

    // one separator and exactly three digits: 1500 or 1.5, and only the field's decimal places tell
    it.each([
      [0, 1500],
      [2, 1500],
      [3, 1.5],
      [4, 1.5],
      [undefined, 1.5],
    ])('a lone separator before three digits, with scale %s, is %s', (scale, value) => {
      expect(parseTypedNumber('1.500', 'pt-BR', scale)).toBe(value)
      expect(parseTypedNumber('-1.500', 'pt-BR', scale)).toBe(-value)
      expect(parseTypedNumber('1,500', 'en', scale)).toBe(value)
    })

    it.each([0, 2, 4, undefined])('what has one reading does not depend on the scale (%s)', scale => {
      expect(parseTypedNumber('1.500,00', 'pt-BR', scale)).toBe(1500)
      expect(parseTypedNumber('1,025', 'pt-BR', scale)).toBe(1.025)
      expect(parseTypedNumber('7.5', 'pt-BR', scale)).toBe(7.5)
      expect(parseTypedNumber('0.500', 'pt-BR', scale)).toBe(0.5)
      expect(parseTypedNumber('1.025', 'en', scale)).toBe(1.025)
    })

    it('has nothing to say about text without digits', () => {
      expect(parseTypedNumber('-', 'pt-BR')).toBeUndefined()
      expect(parseTypedNumber(',', 'pt-BR')).toBeUndefined()
    })
  })

  describe('NumberRenderer', () => {
    it.each([
      ['42', 42],
      ['-3', -3],
      ['007', 7],
    ])('typing %s emits the integer %s', async (typed, expected) => {
      const onValue = vi.fn()
      render(<Harness renderer={NumberRenderer} onValue={onValue} />)
      const input = screen.getByPlaceholderText('valor')
      await userEvent.type(input, typed)
      expect(input).toHaveValue(typed)
      expect(last(onValue)).toBe(expected)
    })

    it('is an integer field: separators and letters are ignored (legacy parseInt contract)', async () => {
      const onValue = vi.fn()
      render(<Harness renderer={NumberRenderer} onValue={onValue} />)
      const input = screen.getByPlaceholderText('valor')
      await userEvent.type(input, '1a2.5')
      expect(input).toHaveValue('125')
      expect(last(onValue)).toBe(125)
    })

    it('emits null when cleared (not NaN, not undefined)', async () => {
      const onValue = vi.fn()
      render(
        <Harness renderer={NumberRenderer} initial={5} onValue={onValue} />
      )
      const input = screen.getByPlaceholderText('valor')
      await userEvent.clear(input)
      expect(last(onValue)).toBeNull()
    })

    it('clearing an edit form with real react-hook-form keeps it cleared (no fallback to the default value)', async () => {
      function RhfHarness() {
        const { control } = useForm<{ valor: number | null }>({
          defaultValues: { valor: 5 },
        })
        const valor = useWatch({ control, name: 'valor' })
        return (
          <>
            <output data-testid='form-value'>{JSON.stringify(valor)}</output>
            <Controller
              control={control}
              name='valor'
              render={({ field }) =>
                NumberRenderer.render({
                  t,
                  dateFnsLocale,
                  field: { ...field, placeholder: 'valor' },
                  value: field.value,
                })
              }
            />
          </>
        )
      }
      render(<RhfHarness />)
      const input = screen.getByPlaceholderText('valor')
      expect(input).toHaveValue('5')
      await userEvent.clear(input)
      fireEvent.blur(input)
      expect(input).toHaveValue('')
      expect(screen.getByTestId('form-value')).toHaveTextContent('null')
    })

    it('shows the locale decimal separator when not editing', () => {
      render(
        <Harness renderer={NumberRenderer} initial={0.033} onValue={vi.fn()} />
      )
      expect(screen.getByPlaceholderText('valor')).toHaveValue('0,033')
    })
  })

  describe('FloatRenderer', () => {
    it('typing 12.50 emits the dot-decimal string 12.5', async () => {
      const onValue = vi.fn()
      render(<Harness renderer={FloatRenderer} onValue={onValue} />)
      const input = screen.getByPlaceholderText('valor')
      await userEvent.type(input, '12,50')
      expect(input).toHaveValue('12,50')
      expect(last(onValue)).toBe('12.5')
    })

    it('typing a thousands separator: 1.500,00 is 1500, not 1.5', async () => {
      const onValue = vi.fn()
      render(<Harness renderer={FloatRenderer} onValue={onValue} />)
      const input = screen.getByPlaceholderText('valor')
      await userEvent.type(input, '1.500,00')
      expect(input).toHaveValue('1.500,00')
      expect(last(onValue)).toBe('1500')
      fireEvent.blur(input)
      expect(input).toHaveValue('1500')
    })

    it.each([
      [2, '1025', '1.025'],
      [4, '1.025', '1,025'],
      [undefined, '1.025', '1,025'],
    ])('typing 1.025 with scale %s emits %s and shows %s', async (scale, emitted, shown) => {
      const onValue = vi.fn()
      render(<Harness renderer={FloatRenderer} scale={scale} onValue={onValue} />)
      const input = screen.getByPlaceholderText('valor')
      await userEvent.type(input, '1.025')
      expect(last(onValue)).toBe(emitted)
      fireEvent.blur(input)
      expect(input).toHaveValue(shown)
    })

    it('a stored "1.500" (a decimal column with 3 places) is still 1.5', () => {
      render(<Harness renderer={FloatRenderer} initial='1.500' onValue={vi.fn()} />)
      expect(screen.getByPlaceholderText('valor')).toHaveValue('1,5')
    })

    it('a text that is no number never leaves the previous value behind', async () => {
      const onValue = vi.fn()
      render(<Harness renderer={FloatRenderer} onValue={onValue} />)
      await userEvent.type(screen.getByPlaceholderText('valor'), '1.500.0')
      expect(last(onValue)).toBeNull()
    })

    it('emits null when cleared (an optional decimal is not stored as 0)', async () => {
      const onValue = vi.fn()
      render(
        <Harness renderer={FloatRenderer} initial='12.34' onValue={onValue} />
      )
      const input = screen.getByPlaceholderText('valor')
      await userEvent.clear(input)
      expect(input).toHaveValue('')
      expect(last(onValue)).toBeNull()
    })

    it('formats the stored value with the locale on blur', async () => {
      render(
        <Harness renderer={FloatRenderer} initial='12.34' onValue={vi.fn()} />
      )
      const input = screen.getByPlaceholderText('valor')
      expect(input).toHaveValue('12,34')
      fireEvent.focus(input)
      fireEvent.blur(input)
      expect(input).toHaveValue('12,34')
    })

    it('uses the dot in en', () => {
      render(
        <Harness renderer={FloatRenderer} initial='12.34' onValue={vi.fn()} />,
        { wrapper: withAppMessages({}) }
      )
      expect(screen.getByPlaceholderText('valor')).toHaveValue('12.34')
    })
  })

  describe('FloatRenderer thousands separator', () => {
    const input = () => screen.getByRole<HTMLInputElement>('textbox')
    const inLocale = (locale: string) => (locale === 'en' ? { wrapper: withAppMessages({}) } : {})

    it.each([
      ['pt-BR', '1500.5', undefined, '1.500,5', '1500,5'],
      ['pt-BR', '1500', 2, '1.500', '1500'],
      ['pt-BR', '-1234567.891', 3, '-1.234.567,891', '-1234567,891'],
      ['en', '1500.5', undefined, '1,500.5', '1500.5'],
      ['en', '1500', 0, '1,500', '1500'],
    ])('%s: %s (scale %s) reads %s, and %s while editing', (locale, stored, scale, shown, editing) => {
      const onValue = vi.fn()
      render(<Harness renderer={FloatRenderer} initial={stored} scale={scale} onValue={onValue} />, inLocale(locale))
      expect(input()).toHaveValue(shown)
      fireEvent.focus(input())
      expect(input()).toHaveValue(editing)
      fireEvent.blur(input())
      expect(input()).toHaveValue(shown)
      expect(onValue).not.toHaveBeenCalled()
    })

    it.each([undefined, 3])('leaves 1500 ungrouped with scale %s: "1.500" would read as 1.5', scale => {
      render(<Harness renderer={FloatRenderer} initial='1500' scale={scale} onValue={vi.fn()} />)
      expect(input()).toHaveValue('1500')
    })

    it('an integer field stays ungrouped: it accepts no separator', () => {
      render(<Harness renderer={NumberRenderer} initial={1500} onValue={vi.fn()} />)
      expect(input()).toHaveValue('1500')
    })

    const magnitudes = [
      0, 0.001, 0.5, 1, 1.5, 1.005, 12.345, 999, 999.999, 1000, 1000.001, 1500, 1500.5, 1500.55, 1500.125, 1500.1234567,
      9999, 10000, 12345.678, 100000, 999999, 1000000, 1234567, 1234567.8, 1234567.891, 987654321.12, 123456789012,
      0.1 + 0.2, 1e-7, 1e15, 1e21,
    ]
    const cases = ['pt-BR', 'en'].flatMap(locale => [undefined, 0, 2, 3].map(scale => [locale, scale] as const))
    it.each(cases)('%s, scale %s: the text shown reads back to the same value', (locale, scale) => {
      for (const n of magnitudes.flatMap(m => (m ? [m, -m] : [m]))) {
        const onValue = vi.fn()
        const view = render(
          <Harness renderer={FloatRenderer} initial={String(n)} scale={scale} onValue={onValue} />,
          inLocale(locale)
        )
        expect(parseTypedNumber(input().value, locale, scale)).toBe(n)
        fireEvent.focus(input())
        expect(parseTypedNumber(input().value, locale, scale)).toBe(n)
        fireEvent.blur(input())
        expect(parseTypedNumber(input().value, locale, scale)).toBe(n)
        expect(onValue).not.toHaveBeenCalled()
        view.unmount()
      }
    })
  })

  describe('CurrencyRenderer', () => {
    it('displays with the locale separator', () => {
      render(
        <Harness
          renderer={CurrencyRenderer}
          initial='1234.5'
          onValue={vi.fn()}
        />
      )
      expect(screen.getByRole('textbox')).toHaveValue('1.234,50')
    })
    it('cents mask: typing 1250 emits 12.50', async () => {
      const onValue = vi.fn()
      render(<Harness renderer={CurrencyRenderer} onValue={onValue} />)
      const input = screen.getByRole('textbox')
      await userEvent.clear(input)
      await userEvent.type(input, '1250')
      expect(last(onValue)).toBe('12.50')
    })

    it.each([undefined, null, ''])('%j shows empty, not zero, and leaving it emits nothing', async initial => {
      const onValue = vi.fn()
      render(<Harness renderer={CurrencyRenderer} initial={initial} onValue={onValue} />)
      const input = screen.getByRole('textbox')
      expect(input).toHaveValue('')
      await userEvent.type(input, 'a{Backspace}')
      await userEvent.tab()
      expect(input).toHaveValue('')
      expect(onValue).not.toHaveBeenCalled()
    })

    it.each([0, '0', '0.00'])('a stored zero (%j) shows as zero', initial => {
      render(<Harness renderer={CurrencyRenderer} initial={initial} onValue={vi.fn()} />)
      expect(screen.getByRole('textbox')).toHaveValue('0,00')
    })

    it('typing 0 keeps 0, also over a selected zero', async () => {
      const onValue = vi.fn()
      render(<Harness renderer={CurrencyRenderer} onValue={onValue} />)
      const input = screen.getByRole('textbox')
      await userEvent.type(input, '0')
      expect(input).toHaveValue('0,00')
      expect(last(onValue)).toBe('0.00')
      await userEvent.type(input, '0', { initialSelectionStart: 0, initialSelectionEnd: 4 })
      expect(input).toHaveValue('0,00')
      expect(last(onValue)).toBe('0.00')
    })

    it('clearing everything emits null', async () => {
      const onValue = vi.fn()
      render(<Harness renderer={CurrencyRenderer} initial='1234.50' onValue={onValue} />)
      const input = screen.getByRole('textbox')
      await userEvent.clear(input)
      expect(input).toHaveValue('')
      expect(last(onValue)).toBeNull()
    })

    it('deleting digit by digit stops at zero, and once more empties', async () => {
      const onValue = vi.fn()
      render(<Harness renderer={CurrencyRenderer} initial='0.05' onValue={onValue} />)
      const input = screen.getByRole('textbox')
      await userEvent.type(input, '{Backspace}')
      expect(input).toHaveValue('0,00')
      expect(last(onValue)).toBe('0.00')
      await userEvent.type(input, '{Backspace}')
      expect(input).toHaveValue('')
      expect(last(onValue)).toBeNull()
    })

    it('passes `disabled` to the input', () => {
      render(<Harness renderer={CurrencyRenderer} initial='10' disabled onValue={vi.fn()} />)
      expect(screen.getByRole('textbox')).toBeDisabled()
    })
  })
})
