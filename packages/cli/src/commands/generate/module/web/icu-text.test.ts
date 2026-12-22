/** The texts of a definition, through the REAL message formatter of the generated app. */
import { createTranslator } from 'next-intl'
import { describe, expect, it } from 'vitest'
import { join } from 'node:path'
import { loadModules } from '../load.js'
import { icuText, messagesBlock } from './templates.js'

function render(messages: Record<string, unknown>, key: string, values?: Record<string, number>): string {
  const t = createTranslator({
    locale: 'pt-BR',
    messages: messages as Record<string, string>,
    onError: e => {
      throw e
    },
  })
  return t(key, values)
}

describe('icuText', () => {
  it.each([
    'Aceita variáveis {{...}}',
    '{{nome}}, {{total}}',
    '{',
    'a } b',
    '<nome>',
    'a < b > c',
    "copo d'água",
    "d'água {x}",
    "'{x}'",
    "{'a'}",
    "d''x",
    '# {n}',
  ])('%s renders as written', text => {
    expect(render({ a: icuText(text) }, 'a')).toBe(text)
  })

  it('leaves a plain text alone', () => {
    expect(icuText("Pedido nº 1, d'água > 2")).toBe("Pedido nº 1, d'água > 2")
  })
})

describe('messagesBlock', () => {
  it('every text of the definition renders as written, the counter included', async () => {
    const { modules } = await loadModules(join(import.meta.dirname, '__fixtures__', 'app'))
    const orders = structuredClone(modules.find(m => m.name === 'orders')!)
    orders.label = { ...orders.label, one: 'Item #{a}', other: 'Itens #{a}' }
    orders.fields[0].description = 'Aceita {{...}}'
    orders.fields[0].placeholder = '<ref>'
    const block = messagesBlock(orders)
    const name = orders.fields[0].name
    expect(render(block, `descriptions.${name}`)).toBe('Aceita {{...}}')
    expect(render(block, `placeholders.${name}`)).toBe('<ref>')
    expect(render(block, 'title')).toBe('Itens #{a}')
    expect(render(block, 'counter', { count: 1 })).toBe('1 item #{a}')
    expect(render(block, 'counter', { count: 0 })).toBe('0 itens #{a}')
  })

  it("label.counter names the rows when the title is singular, written as is", async () => {
    const { modules } = await loadModules(join(import.meta.dirname, '__fixtures__', 'app'))
    const orders = structuredClone(modules.find(m => m.name === 'orders')!)
    orders.label = { one: 'Item da vitrine', other: 'Vitrine', counter: { one: 'SKU', other: 'SKUs' } }
    const block = messagesBlock(orders)
    expect(block.title).toBe('Vitrine')
    expect([0, 1, 3].map(count => render(block, 'counter', { count }))).toEqual(['0 SKUs', '1 SKU', '3 SKUs'])
  })
})
