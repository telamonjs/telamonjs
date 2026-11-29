#!/usr/bin/env node
/**
 * deprecations.mjs — the root re-exports that have a canonical subpath.
 *
 * A name the root barrel (`@telamonjs/ui`) exports that a subpath
 * (`@telamonjs/ui/charts`, `/detail`, ...) also exports — the SAME declaration,
 * checked with the TypeScript compiler — is deprecated at the root: the subpath
 * is its home. `/server` only claims runtime values (the Prisma/pagination
 * helpers do not belong in a 'use client' barrel); types are erased, so the
 * list-contract types stay at the root.
 *
 * Writes:
 *   packages/cli/src/commands/migrate/deprecations.json — the map the CLI's
 *     `prefer-subpath-import` lint rule and `telamonjs migrate` read
 *   src/exports/*.ts — a `@deprecated` JSDoc on each root re-export specifier
 *     (runtime exports and the API snapshot do not change)
 *
 * Usage: pnpm --filter @telamonjs/ui deprecations   (src/deprecations.test.ts fails on drift)
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const UI = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const MAP_FILE = resolve(UI, '../cli/src/commands/migrate/deprecations.json')

// Preference order when a name lives in two subpaths (CardColor: /cards and /detail).
// /menu and /queue are not here: their root names are not deprecated.
const SUBPATHS = ['charts', 'business', 'cards', 'detail', 'pickers', 'filters', 'i18n', 'server']
const EAGER_CHARTS = new Set(['LineChart', 'BarChart', 'PieChart', 'AreaChart'])

/** The JSDoc text of a deprecated root re-export (the test pins it). */
export function message(name, spec) {
  if (EAGER_CHARTS.has(name)) return `@deprecated Import from '${spec}', or use \`${name}Lazy\` to keep recharts out of the first load.`
  if (spec.endsWith('/server')) return `@deprecated Import from '${spec}': server code must not import the 'use client' root.`
  return `@deprecated Import from '${spec}' instead.`
}

function entryFile(target) {
  const types = typeof target === 'string' ? target : target?.types
  if (!types?.endsWith('.d.ts')) return null
  return join(UI, types.replace(/^\.\/dist\//, 'src/').replace(/\.d\.ts$/, '.ts'))
}

/**
 * @returns {{ names: Record<string, string>, rootSpecifiers: Map<string, ts.ExportSpecifier>, program: ts.Program }}
 *   `names`: deprecated root name -> canonical import specifier, sorted by name.
 *   `rootSpecifiers`: the export specifier in src/ the root barrel re-exports each name through.
 */
export function computeDeprecations() {
  const pkg = JSON.parse(readFileSync(join(UI, 'package.json'), 'utf8'))
  const root = entryFile(pkg.exports['.'])
  const subs = SUBPATHS.map(s => ({ spec: `@telamonjs/ui/${s}`, file: entryFile(pkg.exports[`./${s}`]) }))
  const { config } = ts.readConfigFile(join(UI, 'tsconfig.json'), ts.sys.readFile)
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, UI)
  const program = ts.createProgram([root, ...subs.map(s => s.file)], { ...options, noEmit: true, types: [], skipLibCheck: true, composite: false, incremental: false })
  const checker = program.getTypeChecker()

  const exportsOf = file => {
    const sf = program.getSourceFile(file)
    if (!sf) throw new Error(`deprecations: ${file} is not in the program`)
    return new Map(checker.getExportsOfModule(checker.getSymbolAtLocation(sf)).map(s => [s.name, s]))
  }
  const target = sym => {
    const t = sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym
    if (!t.declarations?.length) throw new Error(`deprecations: cannot resolve ${sym.name} (run pnpm build first?)`)
    return t
  }

  const rootExports = exportsOf(root)
  const subExports = subs.map(s => ({ ...s, exports: exportsOf(s.file) }))
  const names = {}
  for (const name of [...rootExports.keys()].sort()) {
    const t = target(rootExports.get(name))
    const home = subExports.find(s => {
      const sym = s.exports.get(name)
      if (!sym || target(sym) !== t) return false
      return !s.spec.endsWith('/server') || (t.flags & ts.SymbolFlags.Value) !== 0
    })
    if (home) names[name] = home.spec
  }

  // `export *` hands the root the intermediate barrel's own symbol: its declaration is
  // the `export { X } from '…'` specifier in src/exports/*.ts.
  const rootSpecifiers = new Map()
  for (const name of Object.keys(names)) {
    const spec = rootExports.get(name).declarations?.find(ts.isExportSpecifier)
    if (!spec) throw new Error(`deprecations: the root re-export of ${name} is not an \`export { ${name} }\` specifier`)
    // A JSDoc in a subpath barrel would deprecate the subpath import too (an `export *` of it in src/exports).
    if (!spec.getSourceFile().fileName.startsWith(join(UI, 'src/exports/'))) throw new Error(`deprecations: ${name} reaches the root through ${spec.getSourceFile().fileName}; re-export it by name from src/exports/*.ts`)
    rootSpecifiers.set(name, spec)
  }
  return { names, rootSpecifiers, program }
}

/** The `@deprecated` JSDoc comment right before a specifier, if any: { pos, end, text }. */
export function deprecatedComment(spec) {
  const sf = spec.getSourceFile()
  const ranges = ts.getLeadingCommentRanges(sf.text, spec.pos) ?? []
  return ranges
    .map(r => ({ pos: r.pos, end: r.end, text: sf.text.slice(r.pos, r.end) }))
    .find(r => r.text.startsWith('/**') && r.text.includes('@deprecated'))
}

/** `/** @deprecated … *\/` -> `@deprecated …` */
export const commentBody = text => text.replace(/^\/\*\*\s*|\s*\*\/$/g, '').replace(/\n\s*\*\s?/g, ' ').trim()

async function main() {
  const { names, rootSpecifiers } = computeDeprecations()
  writeFileSync(MAP_FILE, `${JSON.stringify({ $comment: 'Generated by packages/ui/scripts/deprecations.mjs — do not edit by hand.', names }, null, 2)}\n`)

  // Insert or rewrite the JSDoc of each root re-export, last position first per file.
  const edits = new Map()
  for (const [name, spec] of rootSpecifiers) {
    const want = message(name, names[name])
    const current = deprecatedComment(spec)
    if (current && commentBody(current.text) === want) continue
    const sf = spec.getSourceFile()
    const start = spec.getStart()
    // On its own line, or Prettier makes it a trailing comment of the previous specifier.
    const ownLine = /\n[ \t]*$/.test(sf.text.slice(0, start))
    const edit = current ? { pos: current.pos, end: current.end, text: `/** ${want} */` } : { pos: start, end: start, text: `${ownLine ? '' : '\n'}/** ${want} */\n` }
    const file = sf.fileName
    edits.set(file, [...(edits.get(file) ?? []), edit])
  }
  const prettier = await import('prettier')
  for (const [file, list] of edits) {
    let text = readFileSync(file, 'utf8')
    for (const e of list.sort((a, b) => b.pos - a.pos)) text = text.slice(0, e.pos) + e.text + text.slice(e.end)
    const config = await prettier.resolveConfig(file)
    writeFileSync(file, await prettier.format(text, { ...config, filepath: file }))
  }
  const bySub = Object.values(names).reduce((acc, s) => ({ ...acc, [s]: (acc[s] ?? 0) + 1 }), {})
  console.log(`✓ ${Object.keys(names).length} deprecated root names`, bySub, `— ${edits.size} exports file(s) updated`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
