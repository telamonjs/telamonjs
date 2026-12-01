/**
 * Default placeholders built from the label ("Digite {label}", "Select {label}"):
 * the label keeps an acronym ("CEP") and only its first letter is lowercased.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createTranslator } from 'next-intl'
import { ptBR as dateFnsLocale } from 'date-fns/locale'
import { telamonjsMessages } from '../../i18n/messages'
import { NextIntlClientProvider } from 'next-intl'
import { TextRenderer } from './text-renderers'
import { TextareaRenderer } from './textarea-renderers'
import { MultiSelectRenderer } from './select-renderers'
import { CurrencyRenderer } from './number-renderers'
import type { FieldRenderer } from './types'

vi.mock('../../components/selectors/MultiSelect', () => ({
  MultiSelect: ({ placeholder }: { placeholder?: string }) => <input readOnly placeholder={placeholder} />,
}))

const tr = (locale: 'pt-BR' | 'en') =>
  createTranslator({ locale, messages: telamonjsMessages[locale], namespace: 'telamonjs' })

function show(renderer: FieldRenderer, label: string, locale: 'pt-BR' | 'en' = 'pt-BR', placeholder?: string) {
  const field = { name: 'f', label, value: '', placeholder, onChange: vi.fn(), onBlur: vi.fn() }
  const Field = () => renderer.render({ t: tr(locale), dateFnsLocale, field, value: '' })
  render(
    <NextIntlClientProvider locale={locale} messages={telamonjsMessages[locale]} timeZone='UTC'>
      <Field />
    </NextIntlClientProvider>
  )
}

describe('default placeholders', () => {
  describe('Rendering', () => {
    it.each([
      ['CEP', 'Digite CEP'],
      ['Nome curto', 'Digite nome curto'],
      ['E-mail do contato', 'Digite e-mail do contato'],
      ['CNPJ', 'Digite CNPJ'],
    ])('text in pt-BR: %s → %s', (label, expected) => {
      show(TextRenderer, label)
      expect(screen.getByPlaceholderText(expected)).toBeInTheDocument()
    })

    it('text in en', () => {
      show(TextRenderer, 'ZIP code', 'en')
      expect(screen.getByPlaceholderText('Enter ZIP code')).toBeInTheDocument()
    })

    it('textarea', () => {
      show(TextareaRenderer, 'Observações do SUS')
      expect(screen.getByPlaceholderText('Digite observações do SUS')).toBeInTheDocument()
    })

    it('multiselect in pt-BR and en', () => {
      show(MultiSelectRenderer, 'UF')
      expect(screen.getByPlaceholderText('Selecione UF')).toBeInTheDocument()
      show(MultiSelectRenderer, 'Crops', 'en')
      expect(screen.getByPlaceholderText('Select crops')).toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it("the field's own placeholder wins", () => {
      show(TextRenderer, 'CEP', 'pt-BR', '00000-000')
      expect(screen.getByPlaceholderText('00000-000')).toBeInTheDocument()
    })

    it("currency honors the field's placeholder too, else shows the zero amount", () => {
      show(CurrencyRenderer, 'Total', 'pt-BR', 'R$ 0,00')
      expect(screen.getByPlaceholderText('R$ 0,00')).toBeInTheDocument()
      show(CurrencyRenderer, 'Total')
      expect(screen.getByPlaceholderText('0,00')).toBeInTheDocument()
    })
  })
})
