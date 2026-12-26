import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { render, screen } from '../test/test-utils'
import { Breadcrumb } from '../ui/breadcrumb'

it('no component has a fixed accessible name, title or placeholder', () => {
  const src = join(__dirname, '..')
  const files = (readdirSync(src, { recursive: true }) as string[]).filter(f => f.endsWith('.tsx') && !/\.(test|stories)\./.test(f) && !f.startsWith('test/'))
  const found = files.flatMap(f =>
    readFileSync(join(src, f), 'utf8')
      .split('\n')
      .filter(line => !/^\s*(\*|\/\/)/.test(line))
      .filter(line => /(aria-label|title|placeholder)=(["'](?!https:)[A-Za-z]{3}|\{`[A-Z][a-z]|\{[^}t]*\?\? ?['"][A-Z][a-z])/.test(line) || /sr-only["']>[A-Za-z]{3}/.test(line))
      .map(line => `${f}: ${line.trim()}`)
  )
  expect(found).toEqual([])
})

it('the breadcrumb primitive is named in the language of the app, or by the app', () => {
  render(<><Breadcrumb /><Breadcrumb aria-label='Folders' /></>)
  expect(screen.getByRole('navigation', { name: 'Trilha de navegação' })).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: 'Folders' })).toBeInTheDocument()
})
