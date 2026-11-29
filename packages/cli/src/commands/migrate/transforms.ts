/**
 * `telamonjs migrate` transforms: pure text -> text rewrites on one source file,
 * driven by the TypeScript AST (the compiler is already a dependency of the CLI).
 *
 * Each transform returns the new text, how many edits it made and the reasons a
 * file needs a human instead (it never guesses: an ambiguous file is left as is).
 */
import { readFileSync } from 'node:fs'
import ts from 'typescript'

export const UI = '@telamonjs/ui'

/**
 * Root names of `@telamonjs/ui` that have a canonical subpath -> that subpath.
 * Generated from the ui barrels by packages/ui/scripts/deprecations.mjs.
 */
export const DEPRECATED: Readonly<Record<string, string>> = (
  JSON.parse(readFileSync(new URL('./deprecations.json', import.meta.url), 'utf-8')) as { names: Record<string, string> }
).names

/**
 * A `/server` name's home in a `'use client'` file: the server entry must not land in a
 * client bundle, so the data-contract names the zero-dep `@telamonjs/data` root also
 * exports (the same declaration, re-exported by `@telamonjs/ui/server`) go there.
 * The other `/server` names (the Prisma helpers) have no client-safe home and keep theirs.
 */
export const CLIENT_HOME: Readonly<Record<string, string>> = { createPaginatedResponse: '@telamonjs/data' }

/** True when the file opens with the `'use client'` directive. */
export function isClientModule(sf: ts.SourceFile): boolean {
  for (const st of sf.statements) {
    if (!ts.isExpressionStatement(st) || !ts.isStringLiteral(st.expression)) return false
    if (st.expression.text === 'use client') return true
  }
  return false
}

/** Where a deprecated root name should be imported from in this file (undefined = not deprecated). */
export function subpathOf(name: string, sf: ts.SourceFile): string | undefined {
  return (isClientModule(sf) && CLIENT_HOME[name]) || DEPRECATED[name]
}

export interface TransformResult {
  text: string
  /** Edits made (imports moved, params renamed, calls unwrapped). 0 = file unchanged. */
  changes: number
  /** Why a human should look at this file; the transform left those spots alone. */
  manual: string[]
}

export type Transform = (text: string, fileName: string) => TransformResult

export function parseSource(text: string, fileName: string): ts.SourceFile {
  const kind = /\.[cm]?tsx$|\.jsx$/.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  return ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind)
}

interface Edit {
  start: number
  end: number
  text: string
}

function applyEdits(text: string, edits: Edit[]): string {
  let out = text
  for (const e of [...edits].sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end)
  return out
}

/** `import { … } from '<spec>'` declarations with named bindings. */
function namedImports(sf: ts.SourceFile, spec: string): Array<ts.ImportDeclaration & { importClause: ts.ImportClause & { namedBindings: ts.NamedImports } }> {
  return sf.statements.filter(
    (st): st is ts.ImportDeclaration & { importClause: ts.ImportClause & { namedBindings: ts.NamedImports } } =>
      ts.isImportDeclaration(st) &&
      ts.isStringLiteral(st.moduleSpecifier) &&
      st.moduleSpecifier.text === spec &&
      !!st.importClause?.namedBindings &&
      ts.isNamedImports(st.importClause.namedBindings) &&
      !st.importClause.name
  )
}

/** The exported name an import specifier refers to (`A` in `A as X`). */
const importedName = (el: ts.ImportSpecifier): string => (el.propertyName ?? el.name).text

interface Style {
  quote: string
  semi: string
  /** Indent of each specifier when the original was multi-line, else undefined. */
  indent?: string
  trailingComma: boolean
}

function styleOf(sf: ts.SourceFile, decl: ts.ImportDeclaration): Style {
  const text = decl.getText(sf)
  const quote = decl.moduleSpecifier.getText(sf)[0] === '"' ? '"' : "'"
  const semi = text.endsWith(';') ? ';' : ''
  const named = decl.importClause?.namedBindings as ts.NamedImports | undefined
  if (!named || !text.includes('\n') || !named.elements.length) return { quote, semi, trailingComma: false }
  const first = named.elements[0]
  const lineStart = sf.text.lastIndexOf('\n', first.getStart(sf)) + 1
  const indent = sf.text.slice(lineStart, first.getStart(sf)).match(/^[ \t]*/)?.[0] ?? '  '
  return { quote, semi, indent, trailingComma: named.elements.hasTrailingComma }
}

function printImport(typeOnly: boolean, elements: string[], spec: string, style: Style): string {
  const head = `import ${typeOnly ? 'type ' : ''}`
  const from = ` from ${style.quote}${spec}${style.quote}${style.semi}`
  const oneLine = `${head}{ ${elements.join(', ')} }${from}`
  // Multi-line only when the original was and one line would not fit (Prettier's 80 columns).
  if (style.indent === undefined || oneLine.length <= 80) return oneLine
  const body = elements.map((e) => `${style.indent}${e}`).join(',\n')
  return `${head}{\n${body}${style.trailingComma ? ',' : ''}\n}${from}`
}

/** The range of a whole statement line, newline included, for removing it. */
function statementRange(sf: ts.SourceFile, st: ts.Statement): { start: number; end: number } {
  const start = st.getStart(sf)
  const end = sf.text[st.end] === '\n' ? st.end + 1 : sf.text.slice(st.end, st.end + 2) === '\r\n' ? st.end + 2 : st.end
  return { start, end }
}

// ---------------------------------------------------------------------------
// subpath-imports
// ---------------------------------------------------------------------------

/**
 * Moves deprecated root names to their subpath:
 * `import { ListPage, LineChart, type DetailCardProps as P } from '@telamonjs/ui'` ->
 * `import { ListPage } from '@telamonjs/ui'` + `import { LineChart } from '@telamonjs/ui/charts'`
 * + `import { type DetailCardProps as P } from '@telamonjs/ui/detail'`. Specifiers keep their
 * text (aliases, `type`); a declaration-level `import type` stays type-only; names join an
 * existing import from the subpath when there is one. In a `'use client'` file a name of
 * `CLIENT_HOME` goes to its client-safe home instead of `@telamonjs/ui/server`.
 */
export const subpathImports: Transform = (text, fileName) => {
  const sf = parseSource(text, fileName)
  const edits: Edit[] = []
  let changes = 0
  // Pending additions per existing subpath declaration (merge targets), keyed by node.
  const merges = new Map<ts.ImportDeclaration, string[]>()
  const existing = (spec: string, typeOnly: boolean) =>
    namedImports(sf, spec).find((d) => d.importClause.isTypeOnly === typeOnly)

  const home = (el: ts.ImportSpecifier) => subpathOf(importedName(el), sf)
  for (const decl of namedImports(sf, UI)) {
    const elements = decl.importClause.namedBindings.elements
    const moved = elements.filter(home)
    if (!moved.length) continue
    changes += moved.length
    const typeOnly = decl.importClause.isTypeOnly
    const style = styleOf(sf, decl)
    const kept = elements.filter((el) => !home(el))

    const bySpec = new Map<string, string[]>()
    for (const el of moved) {
      const spec = home(el)!
      bySpec.set(spec, [...(bySpec.get(spec) ?? []), el.getText(sf)])
    }
    const added: string[] = []
    for (const [spec, list] of bySpec) {
      const target = existing(spec, typeOnly)
      if (target) merges.set(target, [...(merges.get(target) ?? []), ...list])
      else added.push(printImport(typeOnly, list, spec, style))
    }

    if (kept.length) {
      const replaced = printImport(typeOnly, kept.map((el) => el.getText(sf)), UI, style)
      edits.push({ start: decl.getStart(sf), end: decl.end, text: [replaced, ...added].join('\n') })
    } else if (added.length) {
      edits.push({ start: decl.getStart(sf), end: decl.end, text: added.join('\n') })
    } else {
      edits.push({ ...statementRange(sf, decl), text: '' })
    }
  }

  for (const [decl, list] of merges) {
    const current = decl.importClause!.namedBindings as ts.NamedImports
    const have = new Set(current.elements.map((el) => el.getText(sf)))
    const all = [...current.elements.map((el) => el.getText(sf)), ...list.filter((e) => !have.has(e))]
    const spec = (decl.moduleSpecifier as ts.StringLiteral).text
    edits.push({ start: decl.getStart(sf), end: decl.end, text: printImport(decl.importClause!.isTypeOnly, all, spec, styleOf(sf, decl)) })
  }

  return { text: changes ? applyEdits(text, edits) : text, changes, manual: [] }
}

// ---------------------------------------------------------------------------
// query-params
// ---------------------------------------------------------------------------

function propName(n: ts.PropertyName | undefined): string | undefined {
  return n && (ts.isIdentifier(n) || ts.isStringLiteral(n)) ? n.text : undefined
}

/** True when `fn` is a `queryFn`: `queryFn: (p) => …`, `queryFn(p) {}`, `const queryFn = …`, `function queryFn`. */
function isQueryFnFunction(fn: ts.SignatureDeclaration): boolean {
  if (ts.isMethodDeclaration(fn) || ts.isFunctionDeclaration(fn)) return propName(fn.name) === 'queryFn'
  let node: ts.Node = fn
  while (ts.isParenthesizedExpression(node.parent) || ts.isAsExpression(node.parent) || ts.isSatisfiesExpression(node.parent)) node = node.parent
  const parent = node.parent
  if (ts.isPropertyAssignment(parent)) return propName(parent.name) === 'queryFn'
  if (ts.isVariableDeclaration(parent)) return ts.isIdentifier(parent.name) && parent.name.text === 'queryFn'
  return false
}

/** True when `fn`'s body calls `<x>.query.queryFn(…)` (the withExternalFilters pattern). */
function callsQueryQueryFn(fn: ts.SignatureDeclaration): boolean {
  const body = (fn as ts.FunctionLikeDeclaration).body
  if (!body) return false
  let found = false
  const visit = (n: ts.Node): void => {
    if (found) return
    if (ts.isCallExpression(n)) {
      let callee: ts.Expression = n.expression
      if (ts.isNonNullExpression(callee)) callee = callee.expression
      if (
        (ts.isPropertyAccessExpression(callee) || ts.isPropertyAccessChain(callee)) &&
        callee.name.text === 'queryFn' &&
        ts.isPropertyAccessExpression(callee.expression) &&
        callee.expression.name.text === 'query'
      ) {
        found = true
        return
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(body)
  return found
}

/**
 * `PaginationParams` -> `ListQueryParams` where it types the parameter of a `queryFn`
 * (or of a function that forwards to `config.query.queryFn`). Only when EVERY use of
 * the name in the file is such a parameter; otherwise the file is reported.
 */
export const queryParams: Transform = (text, fileName) => {
  const sf = parseSource(text, fileName)
  const decls = namedImports(sf, UI)
  const hit = decls.flatMap((d) => d.importClause.namedBindings.elements.map((el) => ({ d, el }))).find(({ el }) => importedName(el) === 'PaginationParams')
  if (!hit) return { text, changes: 0, manual: [] }
  const local = hit.el.name.text

  const refs: ts.TypeReferenceNode[] = []
  const visit = (n: ts.Node): void => {
    if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName) && n.typeName.text === local) refs.push(n)
    ts.forEachChild(n, visit)
  }
  visit(sf)
  if (!refs.length) return { text, changes: 0, manual: [] }

  const qualifies = (ref: ts.TypeReferenceNode): boolean => {
    const param = ref.parent
    if (!ts.isParameter(param) || param.type !== ref) return false
    const fn = param.parent
    return isQueryFnFunction(fn) || callsQueryQueryFn(fn)
  }
  const bad = refs.filter((r) => !qualifies(r))
  if (bad.length === refs.length) return { text, changes: 0, manual: [] } // not the queryFn pattern at all
  if (bad.length) {
    const lines = bad.map((r) => sf.getLineAndCharacterOfPosition(r.getStart(sf)).line + 1)
    return {
      text,
      changes: 0,
      manual: [`query-params: \`${local}\` types a queryFn param but is also used elsewhere (line ${lines.join(', ')}); rename the queryFn params to \`ListQueryParams\` by hand`],
    }
  }

  const edits: Edit[] = []
  const already = decls.flatMap((d) => d.importClause.namedBindings.elements).find((el) => importedName(el) === 'ListQueryParams')
  if (hit.el.propertyName) {
    // `PaginationParams as P`: the alias stays, only the imported name changes.
    edits.push({ start: hit.el.propertyName.getStart(sf), end: hit.el.propertyName.end, text: 'ListQueryParams' })
  } else {
    const target = already ? already.name.text : 'ListQueryParams'
    for (const r of refs) edits.push({ start: r.typeName.getStart(sf), end: r.typeName.end, text: target })
    if (already) {
      const elements = hit.d.importClause.namedBindings.elements.filter((el) => el !== hit.el).map((el) => el.getText(sf))
      edits.push(
        elements.length
          ? { start: hit.d.getStart(sf), end: hit.d.end, text: printImport(hit.d.importClause.isTypeOnly, elements, UI, styleOf(sf, hit.d)) }
          : { ...statementRange(sf, hit.d), text: '' }
      )
    } else {
      edits.push({ start: hit.el.name.getStart(sf), end: hit.el.name.end, text: 'ListQueryParams' })
    }
  }
  return { text: applyEdits(text, edits), changes: refs.length, manual: [] }
}

// ---------------------------------------------------------------------------
// unwrap-asqueryfn (opt-in)
// ---------------------------------------------------------------------------

/** `asQueryFn(x)` / `asQueryFn<T>(x)` -> `x`, and the import goes when nothing else uses it. */
export const unwrapAsQueryFn: Transform = (text, fileName) => {
  const sf = parseSource(text, fileName)
  const hit = namedImports(sf, UI)
    .flatMap((d) => d.importClause.namedBindings.elements.map((el) => ({ d, el })))
    .find(({ el }) => importedName(el) === 'asQueryFn')
  if (!hit) return { text, changes: 0, manual: [] }
  const local = hit.el.name.text

  const edits: Edit[] = []
  const manual: string[] = []
  let calls = 0
  let otherUses = 0
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === local) {
      if (n.arguments.length === 1 && !ts.isSpreadElement(n.arguments[0])) {
        edits.push({ start: n.getStart(sf), end: n.end, text: n.arguments[0].getText(sf) })
        calls++
        return // nested asQueryFn(asQueryFn(x)) is not worth handling
      }
      otherUses++
    } else if (ts.isIdentifier(n) && n.text === local && n !== hit.el.name && !ts.isImportSpecifier(n.parent)) {
      otherUses++
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  if (otherUses) {
    const line = (n: number) => sf.getLineAndCharacterOfPosition(n).line + 1
    manual.push(`unwrap-asqueryfn: \`${local}\` is used other than as \`${local}(fn)\` (import at line ${line(hit.d.getStart(sf))}); left in place`)
  } else if (calls) {
    const elements = hit.d.importClause.namedBindings.elements.filter((el) => el !== hit.el).map((el) => el.getText(sf))
    edits.push(
      elements.length
        ? { start: hit.d.getStart(sf), end: hit.d.end, text: printImport(hit.d.importClause.isTypeOnly, elements, UI, styleOf(sf, hit.d)) }
        : { ...statementRange(sf, hit.d), text: '' }
    )
  }
  return { text: calls ? applyEdits(text, edits) : text, changes: calls, manual }
}

export const TRANSFORMS = {
  'subpath-imports': subpathImports,
  'query-params': queryParams,
  'unwrap-asqueryfn': unwrapAsQueryFn,
} as const satisfies Record<string, Transform>

export type TransformName = keyof typeof TRANSFORMS

/** What runs without `--transform`. */
export const DEFAULT_TRANSFORMS: TransformName[] = ['subpath-imports', 'query-params']
