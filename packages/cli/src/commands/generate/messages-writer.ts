/**
 * Writes the generator's i18n strings into an app's messages, in either layout:
 * one file per locale (`messages/<locale>.json`, the template default) or one
 * file per namespace (`messages/<locale>/<namespace>.json`, holding that
 * namespace's object, merged at load). The layout is detected from the app.
 *
 * Only apps that already have i18n wired up (`src/i18n/request.ts`, next-intl's
 * request config) get `msg()` in generated templates -- see `hasI18n()`. Apps
 * without it keep the pre-i18n behavior (literal pt-BR strings), so this writer
 * is a no-op there.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

export const LOCALES = ['pt-BR', 'en', 'es'] as const

/**
 * Walks up from `startDir` (inclusive) through at most `maxLevels` ancestors,
 * returning the first directory where `predicate` holds, else `undefined`.
 * Shared by every "find the app root" scan (i18n detection, messages dir
 * lookup) so there's one place that owns the walk-up bound.
 */
export function findAncestorDir(
  startDir: string,
  predicate: (dir: string) => boolean,
  maxLevels = 10
): string | undefined {
  let dir = resolve(startDir)
  for (let i = 0; i < maxLevels; i++) {
    if (predicate(dir)) return dir
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return undefined
}

/**
 * True when `appRoot` has i18n set up: a next-intl request config, or existing
 * source-locale messages (`messages/pt-BR.json` or `messages/pt-BR/`).
 */
export function hasI18n(appRoot: string): boolean {
  return (
    existsSync(join(appRoot, 'src', 'i18n', 'request.ts')) ||
    existsSync(join(appRoot, 'messages', 'pt-BR.json')) ||
    isPerNamespace(join(appRoot, 'messages'))
  )
}

/** True when `messagesDir` uses one file per namespace: `messages/pt-BR/<namespace>.json`. */
export function isPerNamespace(messagesDir: string): boolean {
  return statSync(join(messagesDir, LOCALES[0]), { throwIfNoEntry: false })?.isDirectory() ?? false
}

/**
 * The files holding `locale`'s messages, each with the namespace it holds
 * (`undefined` for the single file, which holds every namespace). Empty when
 * the app has no messages for `locale`.
 */
export function localeMessageFiles(messagesDir: string, locale: string): { file: string; namespace?: string }[] {
  if (!isPerNamespace(messagesDir)) {
    const file = join(messagesDir, `${locale}.json`)
    return existsSync(file) ? [{ file }] : []
  }
  const dir = join(messagesDir, locale)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => ({ file: join(dir, name), namespace: name.slice(0, -'.json'.length) }))
}

const toJson = (data: unknown) => `${JSON.stringify(data, null, 2)}\n`

/**
 * Writes `block` under `messages.<moduleKey>` in each of
 * `messages/{pt-BR,en,es}.json` at `appRoot`.
 *
 * `en`/`es` receive the exact same (untranslated) value as typed for pt-BR --
 * a human translates later; `telamonjs lint`'s `i18n-untranslated` rule flags the
 * pending ones. No-op, silently, when `appRoot` has no `messages/` dir (app
 * without i18n).
 *
 * @throws when `moduleKey` already exists in any of the three files and
 * `opts.force` is not set.
 */
export function writeModuleMessages(
  appRoot: string,
  moduleKey: string,
  block: Record<string, unknown>,
  opts: { force?: boolean } = {}
): void {
  const dir = join(appRoot, 'messages')
  if (!existsSync(dir)) return

  if (isPerNamespace(dir)) {
    // One file per namespace: the module's block is the whole file.
    const files = LOCALES.map((locale) => join(dir, locale, `${moduleKey}.json`))
    const already = opts.force ? undefined : files.find((file) => existsSync(file))
    if (already) throw new Error(`"${moduleKey}" already exists in ${already} -- pass { force: true } to overwrite`)
    for (const file of files) {
      if (existsSync(dirname(file))) writeFileSync(file, toJson(block), 'utf-8')
    }
    return
  }

  const files = LOCALES.map((locale) => join(dir, `${locale}.json`))
  const data = files.map((file) => (existsSync(file) ? (JSON.parse(readFileSync(file, 'utf-8')) as Record<string, unknown>) : {}))

  if (!opts.force) {
    const already = files.find((file, i) => moduleKey in data[i])
    if (already) {
      throw new Error(`"${moduleKey}" already exists in ${already} -- pass { force: true } to overwrite`)
    }
  }

  files.forEach((file, i) => {
    data[i][moduleKey] = block
    writeFileSync(file, toJson(data[i]), 'utf-8')
  })
}

/**
 * The writes that add to `locale`'s messages every key of `source` (keyed by
 * namespace) the app lacks, as `[path, content]` pairs; nothing existing is
 * overwritten. Single file: one merged `messages/<locale>.json`. Per namespace:
 * an existing namespace is merged into its file, a new one gets a new file.
 * `read` returns a file's current text (or `undefined`), so a caller with a
 * pending plan sees its own writes. No writes when the app has no messages
 * for `locale`.
 */
export function mergeLocaleMessages(
  messagesDir: string,
  locale: string,
  source: Record<string, unknown>,
  read: (path: string) => string | undefined
): [path: string, content: string][] {
  if (!isPerNamespace(messagesDir)) {
    const path = join(messagesDir, `${locale}.json`)
    const current = read(path)
    if (current === undefined) return []
    const data = JSON.parse(current) as Record<string, unknown>
    return mergeMissingKeys(data, source) ? [[path, toJson(data)]] : []
  }
  if (!existsSync(join(messagesDir, locale))) return []
  const writes: [string, string][] = []
  for (const [namespace, block] of Object.entries(source)) {
    if (!isRecord(block)) continue
    const path = join(messagesDir, locale, `${namespace}.json`)
    const current = read(path)
    const data = current === undefined ? {} : (JSON.parse(current) as Record<string, unknown>)
    if (mergeMissingKeys(data, block)) writes.push([path, toJson(data)])
  }
  return writes
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Copies into `target` every key of `source` it lacks, recursing into nested
 * objects; an existing key is never overwritten, so a translated or edited
 * message survives a re-run. Mutates `target`; returns true when it added
 * anything.
 */
export function mergeMissingKeys(target: Record<string, unknown>, source: Record<string, unknown>): boolean {
  let added = false
  for (const [key, value] of Object.entries(source)) {
    if (!(key in target)) {
      target[key] = value
      added = true
    } else if (isRecord(target[key]) && isRecord(value)) {
      added = mergeMissingKeys(target[key] as Record<string, unknown>, value) || added
    }
  }
  return added
}
