import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// CommonJS consumers (a Nest app, ts-jest) must get real CJS, and TypeScript
// with `moduleResolution: node` (no `exports` support) must find every
// subpath's types through `typesVersions`.
const ROOT = join(__dirname, '..')
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  main: string
  types: string
  exports: Record<string, unknown>
  typesVersions: Record<string, Record<string, string[]>>
}
const subpaths = Object.keys(pkg.exports)
const dir = (subpath: string): string => (subpath === '.' ? '' : `${subpath.slice(2)}/`)

describe('package.json', () => {
  it.each(subpaths)('%s ships ESM and CommonJS, each with its own types', subpath => {
    const base = `./dist/${dir(subpath)}index`
    expect(pkg.exports[subpath]).toEqual({
      import: { types: `${base}.d.ts`, default: `${base}.js` },
      require: { types: `${base}.d.cts`, default: `${base}.cjs` },
    })
  })

  it('points main at the CommonJS build and types at the ESM declarations', () => {
    expect(pkg.main).toBe('dist/index.cjs')
    expect(pkg.types).toBe('dist/index.d.ts')
  })

  it('maps every subpath in typesVersions (moduleResolution: node)', () => {
    const expected = Object.fromEntries(
      subpaths.filter(s => s !== '.').map(s => [s.slice(2), [`./dist/${dir(s)}index.d.ts`]])
    )
    expect(pkg.typesVersions).toEqual({ '*': expected })
  })

  // Runs after `pnpm build` (CI order); skipped on a fresh checkout without dist/
  it.skipIf(!existsSync(join(ROOT, 'dist')))('has every file the exports map names in dist/', () => {
    const missing = subpaths
      .flatMap(s => {
        const base = `dist/${dir(s)}index`
        return ['.js', '.cjs', '.d.ts', '.d.cts'].map(ext => base + ext)
      })
      .filter(file => !existsSync(join(ROOT, file)))
    expect(missing).toEqual([])
  })
})
