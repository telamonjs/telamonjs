/**
 * Formats generated code with the app's own Prettier and config, so a
 * repo-wide `prettier --write` leaves generated files as they are (their hash
 * still matches). Without Prettier in the app the code is written as rendered.
 */
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export type Formatter = (path: string, source: string) => Promise<string>

interface PrettierApi {
  format(source: string, options: Record<string, unknown>): Promise<string>
  resolveConfig(path: string): Promise<Record<string, unknown> | null>
}

export async function createFormatter(appRoot: string): Promise<Formatter> {
  let prettier: PrettierApi
  try {
    const entry = createRequire(join(appRoot, 'package.json')).resolve('prettier')
    const mod = (await import(pathToFileURL(entry).href)) as PrettierApi & { default?: PrettierApi }
    prettier = mod.default ?? mod
  } catch {
    return async (_path, source) => source
  }
  return async (path, source) => {
    if (!/\.(ts|tsx|js|mjs)$/.test(path)) return source
    const config = (await prettier.resolveConfig(path)) ?? {}
    try {
      return await prettier.format(source, { ...config, filepath: path })
    } catch {
      // ponytail: a config whose plugin is not installed (tailwind) — retry without plugins
      return prettier.format(source, { ...config, plugins: [], filepath: path })
    }
  }
}
