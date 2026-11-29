import { describe, it, expect } from 'vitest'
import { insertBeforeArrayClose, insertSorted } from './insert.js'

describe('insertBeforeArrayClose', () => {
  it('puts the code on the lines just above a `]` that sits on its own line', () => {
    const text = 'const a = [\n  1,\n]\n'
    expect(insertBeforeArrayClose(text, text.indexOf('['), '  2,')).toBe('const a = [\n  1,\n  2,\n]\n')
  })

  it('skips a nested array', () => {
    const text = 'const a = [\n  [1, 2],\n]\n'
    expect(insertBeforeArrayClose(text, text.indexOf('['), '  3,')).toBe('const a = [\n  [1, 2],\n  3,\n]\n')
  })

  it('breaks an inline `]` onto its own line', () => {
    expect(insertBeforeArrayClose('x([1])', 2, '2')).toBe('x([1\n2\n])')
  })

  it('returns null when the array never closes', () => {
    expect(insertBeforeArrayClose('const a = [\n  1,\n', 10, '  2,')).toBeNull()
  })
})

describe('insertSorted', () => {
  const imports = [
    '@Module({',
    '  imports: [',
    '    AuditModule,',
    '    UsuariosModule,',
    '  ],',
    '})',
    '',
  ].join('\n')
  const block = { start: /imports:\s*\[/, end: /^\s*\],?\s*$/, item: /^\s*(\w+)Module,/ }

  it('inserts the line at its alphabetical position among the items', () => {
    expect(insertSorted(imports, { ...block, line: 'RolesModule,' })).toBe(
      imports.replace('    UsuariosModule,', '    RolesModule,\n    UsuariosModule,')
    )
  })

  it('appends after the last item when the key sorts last, and prepends when it sorts first', () => {
    expect(insertSorted(imports, { ...block, line: 'ZonasModule,' })).toBe(
      imports.replace('    UsuariosModule,', '    UsuariosModule,\n    ZonasModule,')
    )
    expect(insertSorted(imports, { ...block, line: 'AcessosModule,' })).toBe(
      imports.replace('    AuditModule,', '    AcessosModule,\n    AuditModule,')
    )
  })

  it('leaves the text unchanged when the key is already there (idempotent)', () => {
    expect(insertSorted(imports, { ...block, line: 'AuditModule,' })).toBe(imports)
  })

  it('takes the indentation of the neighbouring item, not the given line', () => {
    expect(insertSorted(imports, { ...block, line: '  RolesModule,' })).toContain('\n    RolesModule,\n    UsuariosModule,')
  })

  it('indents one level deeper than the closing line in an empty block', () => {
    const empty = '  imports: [\n  ],\n'
    expect(insertSorted(empty, { ...block, line: 'RolesModule,' })).toBe('  imports: [\n    RolesModule,\n  ],\n')
  })

  it('ignores lines that are not items (comments, blank lines)', () => {
    const text = '  imports: [\n    // core\n    AuditModule,\n\n    UsuariosModule,\n  ],\n'
    expect(insertSorted(text, { ...block, line: 'BancosModule,' })).toBe(
      '  imports: [\n    // core\n    AuditModule,\n    BancosModule,\n\n    UsuariosModule,\n  ],\n'
    )
  })

  it('returns null when the start or end anchor is missing', () => {
    expect(insertSorted('const x = 1\n', { ...block, line: 'RolesModule,' })).toBeNull()
    expect(insertSorted('  imports: [\n    AuditModule,\n', { ...block, line: 'RolesModule,' })).toBeNull()
  })

  it('without anchors, the block is the whole file', () => {
    const text = "export * from './audit'\nexport * from './usuarios'\n"
    const item = /^export \* from '\.\/(\w+)'/
    expect(insertSorted(text, { item, line: "export * from './roles'" })).toBe(
      "export * from './audit'\nexport * from './roles'\nexport * from './usuarios'\n"
    )
    expect(insertSorted('', { item, line: "export * from './roles'" })).toBe("export * from './roles'\n")
  })

  it('throws when the line itself does not match the item pattern', () => {
    expect(() => insertSorted(imports, { ...block, line: 'roles' })).toThrow(/item pattern/)
  })
})
