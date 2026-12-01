import { describe, expect, it } from 'vitest'
import { createTranslator } from 'next-intl'
import { telamonjsMessages } from '../i18n/messages'
import { labelInSentence } from './label-in-sentence'

const tr = (locale: 'pt-BR' | 'en') =>
  createTranslator({ locale, messages: telamonjsMessages[locale], namespace: 'telamonjs' })

describe('labelInSentence', () => {
  it('lowercases the first character of a plain label', () => {
    expect(labelInSentence('Nome curto')).toBe('nome curto')
    expect(labelInSentence('E-mail do contato')).toBe('e-mail do contato')
    expect(labelInSentence('Área')).toBe('área')
  })

  it('keeps the rest of the label as written', () => {
    expect(labelInSentence('Data de entrada no SUS')).toBe('data de entrada no SUS')
  })

  it('keeps an acronym (2+ letters, all uppercase) as written', () => {
    for (const label of ['CEP', 'UF', 'CNPJ', 'CPF', 'CNPJ/CPF', 'CPF do titular', 'URL-base']) {
      expect(labelInSentence(label)).toBe(label)
    }
  })

  it('a single uppercase letter is not an acronym', () => {
    expect(labelInSentence('A receber')).toBe('a receber')
  })

  it('handles an empty label', () => {
    expect(labelInSentence('')).toBe('')
  })

  it('builds the default placeholders in pt-BR and en', () => {
    const pt = tr('pt-BR')
    expect(pt('form.enterText', { label: labelInSentence('CEP') })).toBe('Digite CEP')
    expect(pt('form.enterText', { label: labelInSentence('Nome curto') })).toBe('Digite nome curto')
    expect(pt('form.enterText', { label: labelInSentence('E-mail do contato') })).toBe('Digite e-mail do contato')
    const en = tr('en')
    expect(en('form.enterText', { label: labelInSentence('ZIP code') })).toBe('Enter ZIP code')
    expect(en('form.enterText', { label: labelInSentence('Short name') })).toBe('Enter short name')
    expect(en('form.selectLabel', { label: labelInSentence('UF') })).toBe('Select UF')
  })
})
