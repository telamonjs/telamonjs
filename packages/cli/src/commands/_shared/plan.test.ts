import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Plan } from './plan.js'

describe('Plan', () => {
  let root: string
  let plan: Plan
  const at = (rel: string) => join(root, rel)

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'telamonjs-plan-'))
    writeFileSync(at('a.txt'), 'a')
    plan = new Plan(root)
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('reads pending content before the disk', () => {
    expect(plan.read(at('a.txt'))).toBe('a')
    plan.write(at('a.txt'), 'b')
    expect(plan.read(at('a.txt'))).toBe('b')
    expect(plan.read(at('missing.txt'))).toBeUndefined()
  })

  it('write skips content identical to what is there', () => {
    plan.write(at('a.txt'), 'a')
    expect(plan.files.size).toBe(0)
  })

  it('create keeps an existing file and records it as kept', () => {
    plan.create(at('a.txt'), 'other')
    plan.create(at('new/b.txt'), 'b')
    expect(plan.kept).toEqual(['a.txt'])
    expect(plan.split()).toEqual({ created: ['new/b.txt'], modified: [] })
  })

  it('split separates new files from modified ones, relative and sorted', () => {
    plan.write(at('z.txt'), 'z')
    plan.write(at('a.txt'), 'changed')
    plan.write(at('b.txt'), 'b')
    expect(plan.split()).toEqual({ created: ['b.txt', 'z.txt'], modified: ['a.txt'] })
  })

  it('patch applies every edit or none, warning on a missing or ambiguous anchor', () => {
    writeFileSync(at('c.ts'), 'one\ntwo\n')
    plan.patch(at('c.ts'), 'MARK', [['one\n', 'one\nMARK\n'], ['two\n', 'TWO\n']], 'add MARK')
    expect(plan.read(at('c.ts'))).toBe('one\nMARK\nTWO\n')

    writeFileSync(at('d.ts'), 'one\none\n')
    plan.patch(at('d.ts'), 'MARK', [['one\n', 'MARK\n']], 'add MARK')
    expect(plan.read(at('d.ts'))).toBe('one\none\n')
    expect(plan.warnings).toEqual(['d.ts was changed since it was generated: add MARK'])
  })

  it('patch skips a file that already has the marker, or does not exist', () => {
    writeFileSync(at('e.ts'), 'MARK\n')
    plan.patch(at('e.ts'), 'MARK', [['MARK', 'x']], 'm')
    plan.patch(at('nope.ts'), 'MARK', [['MARK', 'x']], 'm')
    expect(plan.files.size).toBe(0)
    expect(plan.warnings).toEqual([])
  })

  it('apply writes every pending file, creating folders', () => {
    plan.write(at('deep/f.txt'), 'f')
    plan.apply()
    expect(new Plan(root).read(at('deep/f.txt'))).toBe('f')
  })
})
