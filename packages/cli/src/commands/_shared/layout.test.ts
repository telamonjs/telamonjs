import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { detectLayout, missingTemplateParts, schemaSources } from './layout.js'

describe('detectLayout', () => {
  let root: string
  const put = (rel: string, content = '') => {
    mkdirSync(dirname(join(root, rel)), { recursive: true })
    writeFileSync(join(root, rel), content)
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'telamonjs-layout-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('single app: everything under the root', () => {
    expect(detectLayout(root)).toEqual({
      kind: 'app',
      web: root,
      prismaDir: join(root, 'prisma'),
      rbac: join(root, 'src/rbac.ts'),
      menu: join(root, 'src/config/menu.ts'),
      dataPackage: join(root, 'package.json'),
    })
  })

  it('monorepo: apps/api + packages/shared/prisma', () => {
    mkdirSync(join(root, 'apps/api'), { recursive: true })
    mkdirSync(join(root, 'packages/shared/prisma'), { recursive: true })
    expect(detectLayout(root)).toEqual({
      kind: 'monorepo',
      web: join(root, 'apps/web'),
      prismaDir: join(root, 'packages/shared/prisma'),
      rbac: join(root, 'packages/shared/src/rbac.ts'),
      menu: join(root, 'apps/web/src/config/menu.ts'),
      dataPackage: join(root, 'apps/api/package.json'),
    })
  })

  it('missingTemplateParts lists what a template-shaped app would have', () => {
    expect(missingTemplateParts(root, detectLayout(root))).toEqual([
      'src/rbac.ts with a PERMISSIONS catalog',
      'a Role model in prisma',
      'src/config/menu.ts',
    ])
    put('src/rbac.ts', 'export const PERMISSIONS = []')
    put('prisma/schema.prisma', 'model Role {\n}')
    put('src/config/menu.ts')
    expect(missingTemplateParts(root, detectLayout(root))).toEqual([])
  })

  it('schemaSources reads a multi-file schema folder instead of schema.prisma', () => {
    put('prisma/schema.prisma', 'model Old {}')
    put('prisma/schema/a.prisma', 'model A {}')
    put('prisma/schema/notes.md', 'x')
    expect(schemaSources(join(root, 'prisma'))).toEqual(['model A {}'])
  })
})
