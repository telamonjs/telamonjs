import { describe, it, expect } from 'vitest'
import { createTranslator } from 'next-intl'
import { activeFilter } from './active-filter'
import { isMessageRef, msg, type I18nText } from '../i18n/msg'
import { telamonjsMessages } from '../i18n/messages'
import { toolbarQueryFilters } from '../pages/list-page/useListPageToolbar'

const resolve = (locale: 'pt-BR' | 'en' | 'es', text: I18nText) => {
  const t = createTranslator({ locale, messages: telamonjsMessages[locale] })
  return isMessageRef(text) ? t(text.key as never) : text
}

describe('activeFilter', () => {
  it('builds an All / Active / Inactive filter on `active` by default', () => {
    const f = activeFilter()
    expect(f.key).toBe('active')
    expect(f.allValue).toBe('all')
    expect(f.options.map(o => o.value)).toEqual(['all', 'true', 'false'])
    expect(f.defaultValue).toBeUndefined()
  })

  it('labels come from the library messages in every locale', () => {
    const f = activeFilter()
    expect([f.label, ...f.options.map(o => o.label)].map(l => resolve('en', l))).toEqual([
      'Status',
      'All',
      'Active',
      'Inactive',
    ])
    expect(f.options.map(o => resolve('pt-BR', o.label))).toEqual(['Todos', 'Ativos', 'Inativos'])
    expect(f.options.map(o => resolve('es', o.label))).toEqual(['Todos', 'Activos', 'Inactivos'])
  })

  it('takes another key and overrides (label, default, display mode)', () => {
    const f = activeFilter('ativo', { label: 'Situação', defaultValue: 'true', displayMode: 'select' })
    expect(f).toMatchObject({ key: 'ativo', label: 'Situação', defaultValue: 'true', displayMode: 'select' })
    expect(f.allValue).toBe('all')
  })

  it("'all' drops out of the query; 'true'/'false' reach the server as-is", () => {
    const f = activeFilter('ativo')
    expect(toolbarQueryFilters({ ativo: 'all' }, [f])).toEqual({})
    expect(toolbarQueryFilters({ ativo: 'true' }, [f])).toEqual({ ativo: 'true' })
    expect(toolbarQueryFilters({ ativo: 'false' }, [f])).toEqual({ ativo: 'false' })
  })

  it('labels: per-option wording (feminine/plural) keeps the library message for the rest', () => {
    const f = activeFilter('ativa', { labels: { all: 'Todas', active: msg('app.ativas') } })
    expect(f.options.map(o => o.label)).toEqual(['Todas', msg('app.ativas'), msg('telamonjs.list.activeFilterInactive')])
  })

  it("allValue: a legacy 'todos' value is the All option and still drops out of the query", () => {
    const f = activeFilter('ativo', { allValue: 'todos', defaultValue: 'todos' })
    expect(f.allValue).toBe('todos')
    expect(f.options.map(o => o.value)).toEqual(['todos', 'true', 'false'])
    expect(toolbarQueryFilters({ ativo: 'todos' }, [f])).toEqual({})
    expect(toolbarQueryFilters({ ativo: 'true' }, [f])).toEqual({ ativo: 'true' })
  })

  it('options: a function decorates the generated options (e.g. a color dot)', () => {
    const f = activeFilter('ativo', {
      labels: { all: 'Todas' },
      options: opts => opts.map(o => (o.value === 'true' ? { ...o, dot: 'bg-green-500' } : o)),
    })
    expect(f.options.map(o => o.value)).toEqual(['all', 'true', 'false'])
    expect(f.options[0]?.label).toBe('Todas')
    expect(f.options[1]?.dot).toBe('bg-green-500')
  })

  it('options: an array replaces the generated options', () => {
    const f = activeFilter('ativo', { options: [{ value: 'true', label: 'Sim' }] })
    expect(f.options).toEqual([{ value: 'true', label: 'Sim' }])
  })
})
