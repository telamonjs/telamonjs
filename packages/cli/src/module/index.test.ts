import { describe, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import ts from 'typescript'
import { defineConfig, defineModule, definePreset } from './index.js'

describe('@telamonjs/cli/module', () => {
  it('defineModule, defineConfig and definePreset return their argument unchanged', () => {
    const mod = { name: 'tags', model: 'Tag', label: { one: 'Tag', other: 'Tags' }, fields: { name: { type: 'text' as const, label: 'Nome' } } }
    const config = { modulesDir: 'telamonjs/modules' }
    const preset = { name: 'tenant', reserved: ['tenantId'] }
    expect(defineModule(mod)).toBe(mod)
    expect(defineConfig(config)).toBe(config)
    expect(definePreset(preset)).toBe(preset)
  })

  // The types are the point of the entry: field names flow into display, list,
  // unique and parent, and ModuleMeta is augmentable. Compile a consumer file.
  it('types a definition: keys checked against fields, meta augmentable', () => {
    const dir = mkdtempSync(join(tmpdir(), 'module-types-'))
    const entry = resolve(__dirname, 'index.ts').replace(/\.ts$/, '.js')
    const file = join(dir, 'consumer.ts')
    writeFileSync(
      file,
      `import { defineModule, type ModuleDefinition } from ${JSON.stringify(entry)}
declare module ${JSON.stringify(entry)} {
  interface ModuleMeta { scope?: 'tenant' | 'global' }
}
const ok = defineModule({
  name: 'communities', model: 'Community', label: { one: 'C', other: 'Cs' }, display: 'name',
  fields: {
    territory: { type: 'ref', module: 'territories', label: 'T' },
    name: { type: 'text', label: 'N', transform: 'upper' },
    kind: { type: 'enum', label: 'K', values: { a: 'A' } },
    lat: { type: 'coordinate', axis: 'lat', label: 'L', optional: true },
    at: { type: 'datetime', label: 'A' },
    fee: { type: 'money', label: 'F', currency: 'EUR', min: 0, default: 100 },
    tags: { type: 'enum', label: 'T', multiple: true, values: { a: 'A' }, default: ['a'] },
    data: { type: 'json', label: 'D', optional: true },
    n: { type: 'int', label: 'N', min: 0, max: 9 },
  },
  unique: [{ fields: ['territory', 'name'], message: 'dup' }],
  list: { columns: ['name'], search: ['name'], filters: ['kind'], sort: { by: 'createdAt', order: 'desc' } },
  parent: { field: 'territory' },
  meta: { scope: 'tenant' },
})
const _m: ModuleDefinition = ok
// server-only columns, indexes, partial uniques, a ref as display, several parents
const join = defineModule({
  name: 'project-tasks', model: 'ProjectTask', label: { one: 'P', other: 'Ps' }, display: 'task',
  fields: {
    project: { type: 'ref', module: 'projects', label: 'P' },
    task: { type: 'ref', module: 'tasks', label: 'T' },
    status: { type: 'enum', label: 'S', values: { active: 'A' } },
  },
  server: { fields: [{ name: 'keyHash', type: 'String?' }] },
  unique: [{ fields: ['project', 'keyHash'], message: 'dup', where: { status: 'active' } }],
  index: [['status', 'createdAt'], ['keyHash']],
  list: { filters: ['project', 'task'] },
  parent: [{ field: 'project', tab: { label: 'T', order: 1 } }, { field: 'task' }],
})
const _j: ModuleDefinition = join
// @ts-expect-error index entries are field names, server columns or timestamps
defineModule({ name: 'a', model: 'A', label: { one: 'a', other: 'a' }, index: [['nope']], fields: { name: { type: 'text', label: 'N' } } })
// @ts-expect-error where keys are field names or server columns
defineModule({ name: 'a', model: 'A', label: { one: 'a', other: 'a' }, unique: [{ fields: ['name'], message: 'm', where: { nope: 1 } }], fields: { name: { type: 'text', label: 'N' } } })
// @ts-expect-error display must be a field name
defineModule({ name: 'a', model: 'A', label: { one: 'a', other: 'a' }, display: 'nope', fields: { name: { type: 'text', label: 'N' } } })
// @ts-expect-error list columns must be field names
defineModule({ name: 'a', model: 'A', label: { one: 'a', other: 'a' }, list: { columns: ['nope'] }, fields: { name: { type: 'text', label: 'N' } } })
// @ts-expect-error coordinate needs an axis
defineModule({ name: 'a', model: 'A', label: { one: 'a', other: 'a' }, fields: { lat: { type: 'coordinate', label: 'L' } } })
// @ts-expect-error a multiple enum's default is an array
defineModule({ name: 'a', model: 'A', label: { one: 'a', other: 'a' }, fields: { t: { type: 'enum', label: 'T', multiple: true, values: { a: 'A' }, default: 'a' } } })
// @ts-expect-error unknown field type
defineModule({ name: 'a', model: 'A', label: { one: 'a', other: 'a' }, fields: { x: { type: 'select', label: 'X' } } })
// @ts-expect-error meta keys come from the ModuleMeta augmentation
defineModule({ name: 'a', model: 'A', label: { one: 'a', other: 'a' }, fields: { name: { type: 'text', label: 'N' } }, meta: { scope: 'nope' } })
`,
    )
    const program = ts.createProgram([file], { strict: true, noEmit: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, skipLibCheck: true, types: [] })
    const diagnostics = ts.getPreEmitDiagnostics(program).map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
    expect(diagnostics).toEqual([])
  })
})
