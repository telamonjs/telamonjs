import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '..')

/** The opening tag that starts at `from`: up to the `>` that is not inside `{}` nor of an arrow */
function openingTag(code: string, from: number): string {
  let depth = 0
  for (let i = from; i < code.length; i++) {
    if (code[i] === '{') depth++
    else if (code[i] === '}') depth--
    else if (code[i] === '>' && depth === 0 && code[i - 1] !== '=') return code.slice(from, i)
  }
  return code.slice(from)
}

const NOT_TYPED = /type=['"](checkbox|radio|file|hidden|range|color)['"]/

/** iOS zooms the page into a focused field under 16px. `ui/input` and `ui/textarea` have `text-base md:text-sm`. */
function smallFields(path: string): string[] {
  const code = readFileSync(join(SRC, path), 'utf8')
  return [...code.matchAll(/<(Input|Textarea|input|textarea|CommandPrimitive\.Input)\b(?!>)/g)].flatMap(m => {
    const tag = openingTag(code, m.index)
    if (NOT_TYPED.test(tag)) return []
    const own = m[1] === 'Input' || m[1] === 'Textarea'
    const small = /(?<![\w:-])text-(xs|sm|\[1[0-5]px\])/.test(tag)
    const styled = /className=/.test(tag)
    const missing = !own && styled && !/(?<![\w:-])text-base/.test(tag)
    return small || missing ? [`${path}:${code.slice(0, m.index).split('\n').length}`] : []
  })
}

/** The text filter of the "Filters" panel still has 14px */
const KNOWN = /^hooks\/url-filters-panel\.tsx:/

describe('typed fields on a phone', () => {
  it('have 16px or more', () => {
    const files = (readdirSync(SRC, { recursive: true }) as string[]).filter(
      f => f.endsWith('.tsx') && !/\.(test|stories)\.tsx$/.test(f) && !f.startsWith('test')
    )
    expect(files.length).toBeGreaterThan(100)
    expect(files.flatMap(smallFields).filter(f => !KNOWN.test(f))).toEqual([])
  })
})
