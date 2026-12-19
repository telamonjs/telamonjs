import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import chalk from 'chalk'
import { findCrudConfig, parse } from './ast.js'
import { type Finding, configRules, fileRules, pageRules } from './rules.js'
import { LOCALES, findAncestorDir, hasI18n, localeMessageFiles } from '../generate/messages-writer.js'

export interface LintReport {
  files: number
  findings: Finding[]
  errors: number
  warnings: number
}

const SKIP_DIRS = new Set(['node_modules', '.next', 'dist', '__fixtures__'])

/** Every `.tsx` under `dir` (recursive), skipping build/vendor dirs. */
export function findFiles(dir: string): string[] {
  dir = resolve(dir)
  return (readdirSync(dir, { recursive: true, encoding: 'utf-8' }) as string[])
    .filter((rel) => rel.endsWith('.tsx') && !rel.split(sep).some((seg) => SKIP_DIRS.has(seg)))
    .map((rel) => join(dir, rel))
    .filter((f) => statSync(f).isFile())
    .sort()
}

export function lintProject(dir: string): LintReport {
  const files = findFiles(dir)
  const findings: Finding[] = []
  for (const file of files) {
    const parsed = parse(file)
    for (const rule of Object.values(fileRules)) findings.push(...rule(parsed))
    if (file.endsWith(`${sep}config.tsx`)) {
      const config = findCrudConfig(parsed.sf)
      if (!config) continue
      for (const rule of Object.values(configRules)) findings.push(...rule({ ...parsed, config }))
    } else {
      for (const rule of Object.values(pageRules)) findings.push(...rule(parsed))
    }
  }
  const messagesDir = findMessagesDir(dir)
  if (messagesDir) findings.push(...i18nUntranslatedFindings(messagesDir))
  // Explicit per-file escape: `// telamonjs-lint-disable-file <rule>[, <rule>]` in the
  // FLAGGED file (e.g. the `[id]` page of a legitimate timeline). No rule = disables all.
  const kept = findings.filter((f) => !isDisabled(f))
  kept.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
  return {
    files: files.length,
    findings: kept,
    errors: kept.filter((f) => f.severity === 'error').length,
    warnings: kept.filter((f) => f.severity === 'warning').length,
  }
}

/** Walks up from `dir` looking for an app's `messages/` dir, in either layout (app-level, not per-config-file). */
function findMessagesDir(dir: string): string | undefined {
  const appRoot = findAncestorDir(dir, (d) => existsSync(join(d, 'messages')) && hasI18n(d))
  return appRoot ? join(appRoot, 'messages') : undefined
}

/** Dot-path -> string value, for leaf strings only (nested message objects). */
function flattenMessages(obj: unknown, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  if (!obj || typeof obj !== 'object') return out
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object') Object.assign(out, flattenMessages(value, path))
    else if (typeof value === 'string') out[path] = value
  }
  return out
}

/** Best-effort 1-based line of a JSON leaf key's first occurrence (for the Finding). */
function lineOfJsonKey(raw: string, path: string): number {
  const leaf = path.split('.').at(-1)
  const idx = leaf ? raw.indexOf(`"${leaf}"`) : -1
  return idx < 0 ? 1 : raw.slice(0, idx).split('\n').length
}

/** File, in the messages dir, listing the values meant to stay identical to the source locale. */
export const IDENTICAL_FILE = 'identical.json'

/** One locale's entry of `identical.json` (`"*"` applies to every target locale). */
interface IdenticalEntry {
  /** Keys or globs: `*` is one key segment, `**` any number (`units.*`, `ids.**`). */
  keys?: string[]
  /** Exact values (`"Status"`, `"{value} km/h"`): any key holding one of them. */
  values?: string[]
}

/** Whether `identical.json` marks `path`/`value` of `locale` as intentionally the same. */
function identicalMatcher(messagesDir: string): (locale: string, path: string, value: string) => boolean {
  const file = join(messagesDir, IDENTICAL_FILE)
  if (!existsSync(file)) return () => false
  let config: Record<string, IdenticalEntry>
  try {
    config = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, IdenticalEntry>
  } catch (error) {
    throw new Error(`${file}: invalid JSON (${(error as Error).message})`)
  }
  const glob = (pattern: string) =>
    new RegExp(
      `^${pattern
        .split('**')
        .map((part) => part.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^.]*'))
        .join('.*')}$`
    )
  const of = (entry: IdenticalEntry | undefined) => ({
    keys: (entry?.keys ?? []).map(glob),
    values: new Set(entry?.values ?? []),
  })
  const all = of(config['*'])
  const byLocale = new Map(Object.entries(config).map(([locale, entry]) => [locale, of(entry)]))
  return (locale, path, value) =>
    [all, byLocale.get(locale)].some((m) => !!m && (m.values.has(value) || m.keys.some((re) => re.test(path))))
}

/**
 * `i18n-untranslated` (warning): a key whose value in en/es is byte-for-byte
 * the same as in pt-BR -- a stub `writeModuleMessages` wrote that nobody has
 * translated yet. Skipped: a value with no words (`hasWords`), one made only of
 * acronyms (`isAcronyms`), and what `messages/identical.json` lists. Reads either layout: `messages/<locale>.json` or
 * `messages/<locale>/<namespace>.json` (the namespace prefixes the keys).
 */
function i18nUntranslatedFindings(messagesDir: string): Finding[] {
  const identical = identicalMatcher(messagesDir)
  const [source, ...targets] = LOCALES
  const read = (locale: string) =>
    localeMessageFiles(messagesDir, locale).map(({ file, namespace }) => {
      const raw = readFileSync(file, 'utf-8')
      return { file, raw, messages: flattenMessages(JSON.parse(raw), namespace) }
    })
  const pt: Record<string, string> = Object.assign({}, ...read(source).map((f) => f.messages))
  const out: Finding[] = []
  for (const locale of targets) {
    for (const { file, raw, messages } of read(locale)) {
      for (const [path, value] of Object.entries(messages)) {
        if (pt[path] === value && hasWords(value) && !isAcronyms(value) && !identical(locale, path, value)) {
          out.push({
            rule: 'i18n-untranslated',
            severity: 'warning',
            message: `\`${path}\` — same value as ${source} in ${relative(messagesDir, file)} (not translated)`,
            file,
            line: lineOfJsonKey(raw, path),
          })
        }
      }
    }
  }
  return out
}

/**
 * Whether a message has text to translate: a letter outside its innermost
 * `{...}` groups. An ICU number format (`{value, number, ::currency/BRL}`) or
 * `{n}/{total}` reads the same in every locale; a plural keeps its keywords
 * (`one`, `other`) once its branches go, so it still counts.
 */
const hasWords = (value: string) => /\p{L}/u.test(withoutArguments(value))

const withoutArguments = (value: string) => value.replace(/\{[^{}]*\}/g, '')

/**
 * Whether every word outside the `{arguments}` is an acronym: 2 to 6 capitals
 * or digits with a capital (`IMEI`, `RFID`, `CPF/CNPJ`, `{n} GPS`), which no
 * locale translates.
 */
const isAcronyms = (value: string) => {
  const words = withoutArguments(value).match(/[\p{L}\p{N}]+/gu) ?? []
  return words.some((w) => /\p{L}/u.test(w)) && words.every((w) => /^[\p{Lu}\p{N}]{2,6}$/u.test(w) && /\p{Lu}/u.test(w))
}

/** eslint-stylish–like output. */
export function printReport(report: LintReport, cwd = process.cwd()): void {
  let current = ''
  for (const f of report.findings) {
    if (f.file !== current) {
      current = f.file
      console.log(`\n${chalk.underline(relative(cwd, f.file) || f.file)}`)
    }
    const sev = f.severity === 'error' ? chalk.red('error  ') : chalk.yellow('warning')
    console.log(`  ${chalk.dim(String(f.line).padStart(4))}  ${sev}  ${f.message}  ${chalk.dim(f.rule)}`)
  }
  const total = report.errors + report.warnings
  console.log()
  if (!total) {
    console.log(chalk.green(`✔ ${report.files} file(s), no problems`))
    return
  }
  const summary = `✖ ${total} problem(s) (${report.errors} error(s), ${report.warnings} warning(s)) in ${report.files} file(s)`
  console.log(report.errors ? chalk.red.bold(summary) : chalk.yellow.bold(summary))
}

const disableCache = new Map<string, Set<string> | 'all' | null>()
function isDisabled(f: Finding): boolean {
  if (!disableCache.has(f.file)) {
    let entry: Set<string> | 'all' | null = null
    try {
      const m = readFileSync(f.file, 'utf8').match(/telamonjs-lint-disable-file(?:\s+([\w-]+(?:\s*,\s*[\w-]+)*))?/)
      if (m) entry = m[1] ? new Set(m[1].split(',').map((r) => r.trim())) : 'all'
    } catch {
      entry = null
    }
    disableCache.set(f.file, entry)
  }
  const entry = disableCache.get(f.file)
  return entry === 'all' || (entry instanceof Set && entry.has(f.rule))
}
