/**
 * The bundler escapes a non-ASCII character in dist (`·` becomes `\xB7`), so the app's Tailwind,
 * which scans dist, never generates a class such as `content-['·']`: arbitrary values are ASCII.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it('no Tailwind arbitrary value has a non-ASCII character', () => {
  const found = readdirSync(__dirname, { recursive: true, encoding: 'utf8' })
    .filter(file => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .flatMap(file =>
      (readFileSync(join(__dirname, file), 'utf8').match(/-\[[^\]\s]*[^ -~\s][^\]\s]*\]/g) ?? []).map(
        value => `${file}: ${value}`
      )
    )
  expect(found).toEqual([])
})
