import { describe, expect, it } from 'vitest'
import { mergeTelamonjsMessages } from './merge-messages'
import { telamonjsMessages } from './messages'

describe('mergeTelamonjsMessages', () => {
  it('replaces one library text and keeps the rest of the namespace', () => {
    const merged = mergeTelamonjsMessages('en', {
      telamonjs: { common: { save: 'Store it' } },
      users: { title: 'Users' },
    })
    expect(merged.telamonjs.common.save).toBe('Store it')
    expect(merged.telamonjs.common.cancel).toBe(telamonjsMessages.en.telamonjs.common.cancel)
    expect(merged.telamonjs.list).toEqual(telamonjsMessages.en.telamonjs.list)
    expect(merged.users).toEqual({ title: 'Users' })
  })

  it('leaves the library messages untouched', () => {
    const before = telamonjsMessages['pt-BR'].telamonjs.common.save
    mergeTelamonjsMessages('pt-BR', { telamonjs: { common: { save: 'x' } } })
    expect(telamonjsMessages['pt-BR'].telamonjs.common.save).toBe(before)
  })

  it('without app messages, returns the library messages', () => {
    expect(mergeTelamonjsMessages('es')).toBe(telamonjsMessages.es)
  })

  it('ignores a __proto__ key', () => {
    const merged = mergeTelamonjsMessages('en', JSON.parse('{"__proto__": {"polluted": "yes"}}'))
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })
})
