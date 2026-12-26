/**
 * tsconfig `paths` of the tests that run `tsc` under packages/cli: in the zod4 project of
 * vitest.config.ts `zod` is zod 4, for the generated code and for the types of @telamonjs/ui.
 */
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const modules = join(dirname(fileURLToPath(import.meta.url)), '../../../node_modules')

export function zodPaths(): Record<string, string[]> {
  return process.env.ZOD ? { zod: [join(modules, process.env.ZOD)] } : {}
}
