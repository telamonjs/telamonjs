import { describe, expect, it } from 'vitest'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lintProject } from './lint.js'

const fixtures = join(dirname(fileURLToPath(import.meta.url)), '__fixtures__')
const adminDir = join(fixtures, 'i18n', 'src', 'app', 'admin')

describe('i18n-literal-in-config', () => {
  it('produtos (msg() everywhere) -> no i18n-literal-in-config findings', () => {
    const report = lintProject(adminDir)
    const findings = report.findings.filter(
      (f) => f.rule === 'i18n-literal-in-config' && f.file.includes('produtos')
    )
    expect(findings).toEqual([])
  })

  it("pedidos (literal pt-BR in title:/header:/FormField.label, app HAS i18n) -> flagged, label: 'Nome' (no accent/word) is not", () => {
    const report = lintProject(adminDir)
    const findings = report.findings.filter(
      (f) => f.rule === 'i18n-literal-in-config' && f.file.includes('pedidos')
    )
    expect(findings.every((f) => f.severity === 'error')).toBe(true)
    // module.title ('Detalhes dos Pedidos' -- "Detalhes") + column header ('Descrição' -- accent)
    // + FormField.label ('Endereço' -- accent, UI chrome).
    expect(findings).toHaveLength(3)
    expect(findings.some((f) => f.message.includes('Detalhes dos Pedidos'))).toBe(true)
    expect(findings.some((f) => f.message.includes('Descrição'))).toBe(true)
    expect(findings.some((f) => f.message.includes("label: 'Endereço'"))).toBe(true)
  })

  it("IOption-shaped label ({ value, label } from loadField) is domain data, not chrome -- never flagged, even accented", () => {
    const report = lintProject(adminDir)
    const findings = report.findings.filter(
      (f) => f.rule === 'i18n-literal-in-config' && f.file.includes('pedidos')
    )
    // 'José da Silva' and 'Endereço Comercial' are IOption.label values (sibling
    // `value:` in the same object literal) -- accented, but domain data, not chrome.
    expect(findings.some((f) => f.message.includes('José da Silva'))).toBe(false)
    expect(findings.some((f) => f.message.includes('Endereço Comercial'))).toBe(false)
  })

  it('an app WITHOUT i18n set up never gets i18n-literal-in-config, even with the same kind of literals', () => {
    const report = lintProject(join(fixtures, 'bad', 'admin'))
    expect(report.findings.some((f) => f.rule === 'i18n-literal-in-config')).toBe(false)
  })
})

describe('i18n-untranslated', () => {
  it('flags messages/{en,es}.json keys whose value is byte-identical to pt-BR.json', () => {
    const report = lintProject(adminDir)
    const findings = report.findings.filter((f) => f.rule === 'i18n-untranslated')
    expect(findings.every((f) => f.severity === 'warning')).toBe(true)

    const en = findings.filter((f) => f.file.endsWith('en.json'))
    const es = findings.filter((f) => f.file.endsWith('es.json'))
    // en.json only left `title` untranslated; es.json is a full untranslated stub.
    // Both copy `common`: only its plural has words to translate.
    expect(en.map((f) => f.message).join()).toContain('produtos.title')
    expect(en.map((f) => f.message)).toEqual([expect.stringContaining('produtos.title'), expect.stringContaining('common.items')])
    expect(es).toHaveLength(4)
  })

  it('a value with no word outside its {arguments} (an ICU number format, "{n}/{total}") is the same in every locale: not flagged', () => {
    const findings = lintProject(adminDir).findings.filter((f) => f.rule === 'i18n-untranslated')
    for (const key of ['common.money', 'common.percent', 'common.position']) {
      expect(findings.some((f) => f.message.includes(`\`${key}\``)), key).toBe(false)
    }
  })

  it('a project with no messages/ dir gets no i18n-untranslated findings', () => {
    const report = lintProject(join(fixtures, 'good', 'admin'))
    expect(report.findings.some((f) => f.rule === 'i18n-untranslated')).toBe(false)
  })
})

describe('i18n-untranslated, per-namespace layout (messages/<locale>/<ns>.json)', () => {
  it('flags the untranslated keys in the namespace file, with the namespace as the key prefix', () => {
    const report = lintProject(join(fixtures, 'i18n-namespaces', 'src', 'app', 'admin'))
    const findings = report.findings.filter((f) => f.rule === 'i18n-untranslated')

    const en = findings.filter((f) => f.file.endsWith(join('en', 'produtos.json')))
    const es = findings.filter((f) => f.file.endsWith(join('es', 'produtos.json')))
    expect(en.map((f) => f.message)).toEqual([expect.stringContaining('`produtos.title`')])
    expect(es).toHaveLength(3)
    // nav.json is translated in every locale
    expect(findings.filter((f) => f.file.endsWith('nav.json'))).toEqual([])
    expect(findings).toHaveLength(4)
  })
})

describe('i18n-untranslated, intentionally identical values', () => {
  const findings = () =>
    lintProject(join(fixtures, 'i18n-identical', 'src', 'app', 'admin')).findings.filter(
      (f) => f.rule === 'i18n-untranslated'
    )
  const keysOf = (locale: string) =>
    findings()
      .filter((f) => f.file.endsWith(`${locale}.json`))
      .map((f) => f.message.match(/`([^`]+)`/)?.[1])

  it('skips values made only of acronyms (IMEI, "{count} RFID / SKU")', () => {
    for (const locale of ['en', 'es']) {
      expect(keysOf(locale)).not.toContain('devices.imei')
      expect(keysOf(locale)).not.toContain('devices.tags')
    }
  })

  it('messages/identical.json: values and key globs, for every locale ("*") or one', () => {
    // en: "*" covers Status, the unit and devices.units.*; title and the nested id stay flagged
    expect(keysOf('en')).toEqual(['devices.title', 'devices.ids.a.b'])
    // es adds its own values (Cancelar, Dispositivos) and devices.ids.** (any depth)
    expect(keysOf('es')).toEqual([])
  })
})
