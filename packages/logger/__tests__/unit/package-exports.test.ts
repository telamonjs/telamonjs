/**
 * CommonJS consumers (a Nest app, ts-jest, @telamonjs/queue's own CJS build)
 * must get real CJS from `require`, with CJS-flavored types.
 */

import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(__dirname, '..', '..')
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  main: string
  exports: Record<string, unknown>
}

describe('package.json', () => {
  it('ships ESM and CommonJS, each with its own types', () => {
    expect(pkg.main).toBe('dist/index.cjs')
    expect(pkg.exports).toEqual({
      '.': {
        import: { types: './dist/index.d.ts', default: './dist/index.js' },
        require: { types: './dist/index.d.cts', default: './dist/index.cjs' },
      },
    })
  })

  // Runs after `pnpm build` (CI order); skipped on a fresh checkout without dist/
  it.skipIf(!existsSync(join(ROOT, 'dist')))('has every file the exports map names in dist/', () => {
    const missing = ['index.js', 'index.cjs', 'index.d.ts', 'index.d.cts'].filter(
      file => !existsSync(join(ROOT, 'dist', file))
    )
    expect(missing).toEqual([])
  })
})
