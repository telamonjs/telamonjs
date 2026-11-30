/**
 * The preset engine (design §4.2–4.3): validates the presets of
 * `telamonjs.config.ts` and composes them, in config order, into the one
 * object the templates ask. Lists concatenate; for `model.relation` and field
 * kinds the last preset that answers wins; `templates`, `sharedLines` and
 * `model.unique` chain, each preset receiving the previous result.
 */
import {
  MODULE_SLOTS,
  MODULE_TEMPLATES,
  type FieldKind,
  type ModelField,
  type ModelInverse,
  type ModulePreset,
  type ModuleSlot,
  type ModuleTemplateId,
  type NormalizedModule,
  type NormalizedRefField,
  type PresetFile,
  type SharedLine,
} from '../../../module/index.js'
import { FIELD_TYPES } from './validate.js'

const PRESET_KEYS = ['name', 'reserved', 'model', 'fieldKinds', 'fragments', 'parentWhere', 'specParentWhere', 'files', 'sharedLines', 'templates', 'meta', 'afterGenerate']
const MODEL_KEYS = ['fields', 'attributes', 'docComments', 'relation', 'unique', 'inverse']
const KIND_BASES = ['text', 'int', 'decimal', 'money', 'date', 'datetime', 'boolean', 'json']
const KIND_KEYS = ['base', 'pattern', 'maxLength', 'transform', 'precision', 'scale', 'min', 'max', 'currency', 'validator']

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Throws `fail(key, message)` for the first problem of a preset (`key` like `.fragments`). */
export function assertValidPreset(p: unknown, fail: (key: string, message: string) => Error): void {
  if (!isObj(p) || typeof p.name !== 'string') throw fail('', 'must be definePreset({ name, … })')
  const unknown = (key: string, value: Obj, known: readonly string[], what: string) => {
    for (const k of Object.keys(value)) if (!known.includes(k)) throw fail(key, `unknown ${what} "${k}" (expected one of: ${known.join(', ')})`)
  }
  const fn = (key: string, v: unknown) => {
    if (v !== undefined && typeof v !== 'function') throw fail(key, 'must be a function')
  }
  unknown('', p, PRESET_KEYS, 'key')
  if (p.reserved !== undefined && !(Array.isArray(p.reserved) && p.reserved.every(r => typeof r === 'string'))) {
    throw fail('.reserved', 'must be an array of field names')
  }
  if (p.model !== undefined) {
    if (!isObj(p.model)) throw fail('.model', `must be { ${MODEL_KEYS.join(', ')} }`)
    unknown('.model', p.model, MODEL_KEYS, 'key')
    for (const k of MODEL_KEYS) fn(`.model.${k}`, p.model[k])
  }
  for (const k of ['parentWhere', 'specParentWhere', 'files', 'sharedLines', 'meta', 'afterGenerate']) fn(`.${k}`, p[k])
  if (p.fragments !== undefined) {
    if (!isObj(p.fragments)) throw fail('.fragments', 'must be { [slot]: string | (mod) => string }')
    unknown('.fragments', p.fragments, MODULE_SLOTS, 'slot')
    for (const [k, v] of Object.entries(p.fragments)) {
      if (typeof v !== 'string' && typeof v !== 'function') throw fail(`.fragments.${k}`, 'must be a string or a function of the module')
    }
  }
  if (p.templates !== undefined) {
    if (!isObj(p.templates)) throw fail('.templates', 'must be { [template id]: (mod, render) => string }')
    unknown('.templates', p.templates, MODULE_TEMPLATES, 'template')
    for (const [k, v] of Object.entries(p.templates)) fn(`.templates.${k}`, v)
  }
  if (p.fieldKinds !== undefined) {
    if (!isObj(p.fieldKinds)) throw fail('.fieldKinds', 'must be { [kind]: { base, … } }')
    for (const [name, kind] of Object.entries(p.fieldKinds)) {
      const at = `.fieldKinds.${name}`
      if ((FIELD_TYPES as readonly string[]).includes(name)) throw fail(at, `"${name}" is a built-in field type`)
      if (!isObj(kind) || !KIND_BASES.includes(kind.base as string)) throw fail(`${at}.base`, `must be one of: ${KIND_BASES.join(', ')}`)
      unknown(at, kind, KIND_KEYS, 'key')
      const v = kind.validator
      if (v !== undefined && !(isObj(v) && typeof v.import === 'string' && typeof v.decorator === 'string')) {
        throw fail(`${at}.validator`, 'must be { import, decorator }')
      }
    }
  }
}

export interface ComposedPreset {
  /** The text of every preset for `slot`, in order; empty when none answers. */
  fragments(slot: ModuleSlot, mod: NormalizedModule): string[]
  modelFields(mod: NormalizedModule): ModelField[]
  modelAttributes(mod: NormalizedModule): string[]
  docComments(mod: NormalizedModule): string[]
  inverse(mod: NormalizedModule): ModelInverse[]
  /** The `@relation(...)` of a ref, or undefined for the default. */
  relation(field: NormalizedRefField, mod: NormalizedModule): string | undefined
  /** The properties every preset adds to the parent lookup of `field`, in order. */
  parentWhere(field: NormalizedRefField, mod: NormalizedModule): string[]
  /** The properties every preset adds to the spec's pick of a hand-written parent of `field`, in order. */
  specParentWhere(field: NormalizedRefField, mod: NormalizedModule): string[]
  /** The columns of a unique, passed through every preset's `model.unique`. */
  uniqueColumns(columns: string[], mod: NormalizedModule): string[]
  /** `builtin()` passed through every preset's replacement of `id`. */
  render(id: ModuleTemplateId, mod: NormalizedModule, builtin: () => string): string
  files(mod: NormalizedModule): PresetFile[]
  sharedLines(mod: NormalizedModule, lines: SharedLine[]): SharedLine[]
  kinds: Map<string, FieldKind>
  /** Every preset with an `afterGenerate`, in order. */
  after: ModulePreset[]
}

export function composePresets(presets: ModulePreset[]): ComposedPreset {
  const all = <T>(pick: (p: ModulePreset) => T[] | undefined) => presets.flatMap(p => pick(p) ?? [])
  return {
    fragments: (slot, mod) =>
      all(p => {
        const f = p.fragments?.[slot]
        const text = typeof f === 'function' ? f(mod) : f
        return text ? [text] : []
      }),
    modelFields: mod => all(p => p.model?.fields?.(mod)),
    modelAttributes: mod => all(p => p.model?.attributes?.(mod)),
    docComments: mod => all(p => p.model?.docComments?.(mod)),
    inverse: mod => all(p => p.model?.inverse?.(mod)),
    relation: (field, mod) => presets.reduce<string | undefined>((found, p) => p.model?.relation?.(field, mod) ?? found, undefined),
    parentWhere: (field, mod) => all(p => {
      const text = p.parentWhere?.(field, mod)
      return text ? [text] : []
    }),
    specParentWhere: (field, mod) => all(p => {
      const text = p.specParentWhere?.(field, mod)
      return text ? [text] : []
    }),
    uniqueColumns: (columns, mod) => presets.reduce((acc, p) => p.model?.unique?.(acc, mod) ?? acc, columns),
    render: (id, mod, builtin) =>
      presets.reduce((render, p) => {
        const replace = p.templates?.[id]
        return replace ? () => replace(mod, render) : render
      }, builtin)(),
    files: mod => all(p => p.files?.(mod)),
    sharedLines: (mod, lines) => presets.reduce((acc, p) => p.sharedLines?.(mod, acc) ?? acc, lines),
    kinds: new Map(presets.flatMap(p => Object.entries(p.fieldKinds ?? {}))),
    after: presets.filter(p => p.afterGenerate),
  }
}

/** No preset: the built-in templates as they are. */
export const NO_PRESET = composePresets([])

/** `text` with every line after the first indented by `indent`; for multi-line fragments. */
export function indentLines(text: string, indent: string): string {
  return text.replace(/\n(?=.)/g, `\n${indent}`)
}

/** The fragments of `slot`, each line at `indent`, one per line; '' when none. */
export function slot(preset: ComposedPreset, name: ModuleSlot, mod: NormalizedModule, indent = ''): string {
  return preset
    .fragments(name, mod)
    .map(t => `${indent}${indentLines(t.trimEnd(), indent)}\n`)
    .join('')
}
