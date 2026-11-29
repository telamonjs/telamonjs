import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// src/domain/* (written by `telamonjs generate module`) is imported by browser
// code: one import there could pull Prisma or Node built-ins into the client
// bundle. Keep those files import-free; shared code that needs imports lives
// elsewhere in src/.
const IMPORT = /^\s*import\b|^\s*export\s[^\n]*\sfrom\s|\brequire\(|\bimport\(/m

describe('src/domain', () => {
  it('imports nothing', () => {
    const dir = new URL('./domain/', import.meta.url)
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.tsx?$/.test(f)) : []
    const offenders = files.filter((f) => IMPORT.test(readFileSync(new URL(f, dir), 'utf-8')))
    expect(offenders).toEqual([])
  })
})
