/**
 * A minimal monorepo app for the generate module tests, built from the real
 * templates (AppModule, rbac.ts, schema.prisma, PrismaService, the web menu
 * and messages) so the tests follow the template when it changes, plus the
 * fixture's definitions.
 */
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const TEMPLATES = join(here, '../../../../../../templates')
const DEFINITIONS = join(here, 'telamonjs/modules')

function put(root: string, rel: string, content: string): void {
  mkdirSync(dirname(join(root, rel)), { recursive: true })
  writeFileSync(join(root, rel), content)
}

const template = (rel: string) =>
  readFileSync(join(TEMPLATES, rel), 'utf-8')
    .replace(/\{\{scope\}\}/g, '@acme')
    .replace(/\{\{databaseProvider\}\}/g, 'postgresql')
    .replace(/\{\{appName\}\}/g, 'Acme')

/** Writes the fixture app into `root`. `schemaFolder`: the schema as `prisma/schema/*.prisma`. */
export function makeMonorepo(root: string, { schemaFolder = false } = {}): void {
  put(root, 'package.json', '{ "name": "acme", "private": true }\n')
  // the template's shared package: its exports map (with ./domain/*) and the guard on src/domain
  for (const rel of ['package.json', 'vitest.config.ts', 'src/domain.test.ts']) {
    put(root, `packages/shared/${rel}`, template(`monorepo/packages/shared/${rel}`))
  }
  // the hand-written User model already has the inverse side of community-visits' ref
  const schema = template('app/prisma/schema.prisma').replace('  roles UserRole[]\n', '  roles UserRole[]\n  communityVisits CommunityVisit[]\n')
  put(root, schemaFolder ? 'packages/shared/prisma/schema/schema.prisma' : 'packages/shared/prisma/schema.prisma', schema)
  put(root, 'packages/shared/src/rbac.ts', template('app/src/rbac.ts'))
  put(root, 'apps/api/src/app.module.ts', template('monorepo/apps/api/src/app.module.ts'))
  put(root, 'apps/api/src/common/prisma/prisma.service.ts', template('monorepo/apps/api/src/common/prisma/prisma.service.ts'))
  // the template menu plus the 'registry' group the territories definition asks for
  const registry = `  {
    id: 'registry',
    type: 'group',
    title: msg('nav.registry'),
    icon: 'Database',
    children: [
    ],
  },
`
  put(root, 'apps/web/src/config/menu.ts', template('app/src/config/menu.ts').replace("  {\n    id: 'admin-group',", `${registry}  {\n    id: 'admin-group',`))
  for (const [locale, label] of Object.entries({ 'pt-BR': 'Cadastros', en: 'Registry', es: 'Registros' })) {
    const messages = JSON.parse(template(`app/messages/${locale}.json`)) as { nav: Record<string, string> }
    messages.nav.registry = label
    put(root, `apps/web/messages/${locale}.json`, `${JSON.stringify(messages, null, 2)}\n`)
  }
  cpSync(DEFINITIONS, join(root, 'telamonjs/modules'), { recursive: true })
}
