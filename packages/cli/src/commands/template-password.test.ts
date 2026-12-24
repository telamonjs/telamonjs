/**
 * Passwords have one place in the generated apps: the hash in `src/password.ts`
 * (packages/shared in the monorepo), the minimum length in `password-policy.ts`.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const TEMPLATES = fileURLToPath(new URL('../../templates', import.meta.url))
const sources = readdirSync(TEMPLATES, { recursive: true, encoding: 'utf-8' }).filter((file) => /\.tsx?$/.test(file))
const filesWith = (pattern: RegExp) => sources.filter((file) => pattern.test(readFileSync(join(TEMPLATES, file), 'utf-8')))

describe('passwords in the templates', () => {
  it('only src/password.ts knows the algorithm', () => {
    expect(filesWith(/from 'bcryptjs'/)).toEqual([join('app', 'src', 'password.ts')])
  })

  it('no file repeats the minimum length', () => {
    expect(filesWith(/password\??: z\.string\(\)\.min\(\d|MinLength\([2-9]|minLength=\{\d|password\.length < \d/)).toEqual([])
  })
})
