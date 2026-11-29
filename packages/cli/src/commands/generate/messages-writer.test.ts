import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { hasI18n, mergeLocaleMessages, writeModuleMessages } from './messages-writer.js'

let root: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'messages-writer-'))
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('writeModuleMessages', () => {
  it('writes the block under moduleKey in all 3 locale files', () => {
    mkdirSync(join(root, 'messages'))
    for (const locale of ['pt-BR', 'en', 'es']) {
      writeFileSync(join(root, 'messages', `${locale}.json`), '{}\n')
    }

    writeModuleMessages(root, 'produtos', { title: 'Produtos', fields: { nome: 'Nome' } })

    for (const locale of ['pt-BR', 'en', 'es']) {
      const raw = readFileSync(join(root, 'messages', `${locale}.json`), 'utf-8')
      expect(raw.endsWith('\n')).toBe(true)
      const data = JSON.parse(raw)
      expect(data.produtos.title).toBe('Produtos')
      expect(data.produtos.fields.nome).toBe('Nome')
    }
  })

  it('preserves existing keys and their order, appending the new module at the end', () => {
    mkdirSync(join(root, 'messages'))
    writeFileSync(join(root, 'messages', 'pt-BR.json'), JSON.stringify({ usuarios: { title: 'Usuários' } }, null, 2))
    writeFileSync(join(root, 'messages', 'en.json'), '{}\n')
    writeFileSync(join(root, 'messages', 'es.json'), '{}\n')

    writeModuleMessages(root, 'produtos', { title: 'Produtos' })

    const data = JSON.parse(readFileSync(join(root, 'messages', 'pt-BR.json'), 'utf-8'))
    expect(Object.keys(data)).toEqual(['usuarios', 'produtos'])
  })

  it('throws when moduleKey already exists and force is not set', () => {
    mkdirSync(join(root, 'messages'))
    for (const locale of ['pt-BR', 'en', 'es']) {
      writeFileSync(join(root, 'messages', `${locale}.json`), JSON.stringify({ produtos: { title: 'Old' } }))
    }

    expect(() => writeModuleMessages(root, 'produtos', { title: 'New' })).toThrow()
  })

  it('overwrites when moduleKey already exists and force is set', () => {
    mkdirSync(join(root, 'messages'))
    for (const locale of ['pt-BR', 'en', 'es']) {
      writeFileSync(join(root, 'messages', `${locale}.json`), JSON.stringify({ produtos: { title: 'Old' } }))
    }

    writeModuleMessages(root, 'produtos', { title: 'New' }, { force: true })

    const data = JSON.parse(readFileSync(join(root, 'messages', 'pt-BR.json'), 'utf-8'))
    expect(data.produtos.title).toBe('New')
  })

  it('no-op, does not throw and creates nothing, when the app has no messages/ dir', () => {
    expect(() => writeModuleMessages(root, 'produtos', { title: 'Produtos' })).not.toThrow()
    expect(existsSync(join(root, 'messages'))).toBe(false)
  })
})

describe('writeModuleMessages, per-namespace layout (messages/<locale>/<ns>.json)', () => {
  const nsFile = (locale: string, ns: string) => join(root, 'messages', locale, `${ns}.json`)

  beforeEach(() => {
    for (const locale of ['pt-BR', 'en', 'es']) {
      mkdirSync(join(root, 'messages', locale), { recursive: true })
      writeFileSync(nsFile(locale, 'usuarios'), JSON.stringify({ title: 'Usuários' }))
    }
  })

  it('a new namespace gets its own file per locale, holding the block itself', () => {
    writeModuleMessages(root, 'produtos', { title: 'Produtos', fields: { nome: 'Nome' } })

    for (const locale of ['pt-BR', 'en', 'es']) {
      const raw = readFileSync(nsFile(locale, 'produtos'), 'utf-8')
      expect(raw.endsWith('\n')).toBe(true)
      expect(JSON.parse(raw)).toEqual({ title: 'Produtos', fields: { nome: 'Nome' } })
      expect(JSON.parse(readFileSync(nsFile(locale, 'usuarios'), 'utf-8'))).toEqual({ title: 'Usuários' })
    }
    expect(existsSync(join(root, 'messages', 'pt-BR.json'))).toBe(false)
  })

  it('throws when the namespace file already exists and force is not set', () => {
    expect(() => writeModuleMessages(root, 'usuarios', { title: 'New' })).toThrow(/usuarios/)
  })

  it('overwrites the namespace file when force is set', () => {
    writeModuleMessages(root, 'usuarios', { title: 'New' }, { force: true })
    expect(JSON.parse(readFileSync(nsFile('en', 'usuarios'), 'utf-8'))).toEqual({ title: 'New' })
  })
})

describe('mergeLocaleMessages', () => {
  const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf-8') : undefined)

  it('single file: merges only the missing keys into messages/<locale>.json', () => {
    mkdirSync(join(root, 'messages'))
    writeFileSync(join(root, 'messages', 'en.json'), JSON.stringify({ nav: { users: 'Users' } }))

    const writes = mergeLocaleMessages(join(root, 'messages'), 'en', { nav: { users: 'X', audit: 'Audit' } }, read)

    expect(writes.map(([path]) => path)).toEqual([join(root, 'messages', 'en.json')])
    expect(JSON.parse(writes[0][1])).toEqual({ nav: { users: 'Users', audit: 'Audit' } })
  })

  it('per namespace: existing namespace merged into its file, new namespace gets a new file', () => {
    mkdirSync(join(root, 'messages', 'pt-BR'), { recursive: true })
    mkdirSync(join(root, 'messages', 'en'))
    writeFileSync(join(root, 'messages', 'en', 'nav.json'), JSON.stringify({ users: 'Users' }))

    const writes = mergeLocaleMessages(
      join(root, 'messages'),
      'en',
      { nav: { users: 'X', audit: 'Audit' }, auditoria: { title: 'Audit log' } },
      read
    )

    expect(Object.fromEntries(writes.map(([path, text]) => [path, JSON.parse(text)]))).toEqual({
      [join(root, 'messages', 'en', 'nav.json')]: { users: 'Users', audit: 'Audit' },
      [join(root, 'messages', 'en', 'auditoria.json')]: { title: 'Audit log' },
    })
  })

  it('nothing to add, or the locale missing from the app -> no writes', () => {
    mkdirSync(join(root, 'messages', 'pt-BR'), { recursive: true })
    mkdirSync(join(root, 'messages', 'en'))
    writeFileSync(join(root, 'messages', 'en', 'nav.json'), JSON.stringify({ users: 'Users' }))

    expect(mergeLocaleMessages(join(root, 'messages'), 'en', { nav: { users: 'X' } }, read)).toEqual([])
    expect(mergeLocaleMessages(join(root, 'messages'), 'es', { nav: { users: 'X' } }, read)).toEqual([])
  })
})

describe('hasI18n', () => {
  it('false when neither signal is present', () => {
    expect(hasI18n(root)).toBe(false)
  })

  it('true when src/i18n/request.ts exists', () => {
    mkdirSync(join(root, 'src', 'i18n'), { recursive: true })
    writeFileSync(join(root, 'src', 'i18n', 'request.ts'), '')
    expect(hasI18n(root)).toBe(true)
  })

  it('true when messages/pt-BR.json exists', () => {
    mkdirSync(join(root, 'messages'), { recursive: true })
    writeFileSync(join(root, 'messages', 'pt-BR.json'), '{}')
    expect(hasI18n(root)).toBe(true)
  })

  it('true when messages/pt-BR/ (per-namespace layout) exists', () => {
    mkdirSync(join(root, 'messages', 'pt-BR'), { recursive: true })
    expect(hasI18n(root)).toBe(true)
  })
})
