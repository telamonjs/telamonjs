/**
 * The deprecation map (packages/cli/src/commands/migrate/deprecations.json)
 * and the `@deprecated` JSDoc of the root re-exports must match the barrels.
 * Both come from scripts/deprecations.mjs: on a failure here, run
 * `pnpm --filter @telamonjs/ui deprecations` and commit what it writes.
 */
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  MAP_FILE,
  commentBody,
  computeDeprecations,
  deprecatedComment,
  message,
} from '../scripts/deprecations.mjs'

type Result = {
  names: Record<string, string>
  rootSpecifiers: Map<string, ts.ExportSpecifier>
  program: ts.Program
}

let result: Result

beforeAll(() => {
  result = computeDeprecations() as Result
}, 60_000)

describe('deprecations map', () => {
  it('matches the names the root shares with a subpath', () => {
    const committed = JSON.parse(readFileSync(MAP_FILE, 'utf8')) as {
      names: Record<string, string>
    }
    expect(committed.names).toEqual(result.names)
  })

  it('marks each deprecated root re-export with its @deprecated JSDoc', () => {
    const wrong = [...result.rootSpecifiers]
      .filter(([name, spec]) => {
        const c = deprecatedComment(spec)
        return !c || commentBody(c.text) !== message(name, result.names[name])
      })
      .map(([name]) => name)
    expect(wrong).toEqual([])
  })

  it('deprecates nothing else in src/exports with a subpath message', () => {
    const stray: string[] = []
    for (const sf of result.program.getSourceFiles()) {
      if (!/[/\\]src[/\\]exports[/\\]/.test(sf.fileName)) continue
      sf.forEachChild(st => {
        if (!ts.isExportDeclaration(st) || !st.exportClause) return
        if (!ts.isNamedExports(st.exportClause)) return
        for (const spec of st.exportClause.elements) {
          const c = deprecatedComment(spec)
          if (c?.text.includes("from '@telamonjs/ui/") && !(spec.name.text in result.names))
            stray.push(spec.name.text)
        }
      })
    }
    expect(stray).toEqual([])
  })
})
