/**
 * `telamonjs add admin` against real generated apps: both layouts are
 * scaffolded once from the templates (no install, no git), then copied
 * fresh for each test.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { createApp } from '../create.js'
import { createMonorepoApp } from '../create-monorepo.js'
import { AdminKitError, addAdmin } from './admin.js'

const count = (text: string, needle: string) => text.split(needle).length - 1

/** Template directives and tokens never reach the app. */
const LEFTOVERS = /\{\{|@(no-)?tenant\b/

function snapshot(dir: string): Map<string, string> {
  const files = new Map<string, string>()
  const walk = (d: string) => {
    for (const entry of readdirSync(d)) {
      const path = join(d, entry)
      if (statSync(path, { throwIfNoEntry: false })?.isDirectory()) walk(path)
      else if (existsSync(path)) files.set(relative(dir, path), readFileSync(path, 'utf-8'))
    }
  }
  walk(dir)
  return files
}

describe('addAdmin', () => {
  let fixtures: string
  let work: string
  let app: string
  let mono: string

  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    fixtures = mkdtempSync(join(tmpdir(), 'telamonjs-add-admin-'))
    const cwd = process.cwd()
    process.chdir(fixtures)
    try {
      await createApp('shop', { provider: 'postgresql', port: 3001, skipInstall: true, skipGit: true, monorepo: false })
    } finally {
      process.chdir(cwd)
    }
    await createMonorepoApp('shop-mono', join(fixtures, 'shop-mono'), {
      provider: 'postgresql',
      appPort: 3001,
      skipInstall: true,
      skipGit: true,
      isLocalDev: false,
      cliVersion: '9.9.9',
    })
    vi.restoreAllMocks()
  })

  afterAll(() => rmSync(fixtures, { recursive: true, force: true }))

  beforeEach(() => {
    work = mkdtempSync(join(tmpdir(), 'telamonjs-add-admin-run-'))
    app = join(work, 'shop')
    mono = join(work, 'shop-mono')
    cpSync(join(fixtures, 'shop'), app, { recursive: true })
    // dereference: false keeps the dangling .env symlinks as they are
    cpSync(join(fixtures, 'shop-mono'), mono, { recursive: true, verbatimSymlinks: true })
  })

  afterEach(() => rmSync(work, { recursive: true, force: true }))

  const read = (root: string, rel: string) => readFileSync(join(root, rel), 'utf-8')

  /** One file per namespace instead of one per locale. */
  const splitMessages = (web: string) => {
    for (const locale of ['pt-BR', 'en', 'es']) {
      const file = join(web, 'messages', `${locale}.json`)
      const data = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, unknown>
      mkdirSync(join(web, 'messages', locale))
      for (const [ns, block] of Object.entries(data)) {
        writeFileSync(join(web, 'messages', locale, `${ns}.json`), `${JSON.stringify(block, null, 2)}\n`)
      }
      rmSync(file)
    }
  }

  describe('single app', () => {
    it('audit: model, catalog, menu, messages, dependency, module files and audited routes', () => {
      const result = addAdmin('audit', { cwd: app })

      expect(result.layout).toBe('app')
      expect(result.warnings).toEqual([])
      expect(result.created).toEqual(
        expect.arrayContaining([
          'src/lib/audit.ts',
          'src/app/api/audit/route.ts',
          'src/app/api/audit/[id]/route.ts',
          'src/lib/api/audit-client.ts',
          'src/app/admin/auditoria/config.tsx',
          'src/app/admin/auditoria/page.tsx',
          'src/app/admin/auditoria/_components/AuditDetail.tsx',
          'src/app/api/audit/export/route.ts',
          'prisma/audit-log-immutable.sql',
        ])
      )
      // no tenant: no resolver to wire, nothing confined
      expect(result.created).not.toContain('src/lib/audit-tenant.ts')
      for (const file of result.created) expect(read(app, file), file).not.toMatch(LEFTOVERS)

      const schema = read(app, 'prisma/schema.prisma')
      expect(schema).toContain('// telamonjs:admin:audit — added by')
      expect(schema).toMatch(/model AuditLog \{[\s\S]*@@index\(\[entityType, entityId\]\)/)
      expect(schema).toMatch(/metadata\s+Json\?/)
      expect(schema).not.toContain('tenantId')
      expect(schema).toContain('// telamonjs:admin:audit:end')

      expect(read(app, 'src/rbac.ts')).toContain("{ code: 'audit.read', category: 'Audit', description: 'View the audit log' },")
      expect(read(app, 'src/rbac.ts')).toContain("{ code: 'audit.export', category: 'Audit', description: 'Export the audit log' },")

      // explicit records, and an export that records itself
      const lib = read(app, 'src/lib/audit.ts')
      expect(lib).toContain('export const recordAudit = recorder.record')
      expect(lib).toContain('export type AuditSubject = never')
      expect(lib).not.toContain('auditTenantId')
      const exportRoute = read(app, 'src/app/api/audit/export/route.ts')
      expect(exportRoute).toContain("requirePermission('audit.export')")
      expect(exportRoute).toContain("action: 'EXPORT'")
      expect(read(app, 'src/app/admin/auditoria/config.tsx')).toContain('onExport: (state) => auditApi.exportCsv(state.params)')

      // append-only: the trigger and the one purge path, for the migration
      const sql = read(app, 'prisma/audit-log-immutable.sql')
      expect(sql).toContain('BEFORE UPDATE OR DELETE ON audit_logs')
      expect(sql).toContain('BEFORE TRUNCATE ON audit_logs')
      expect(sql).toContain('CREATE OR REPLACE FUNCTION audit_logs_purge(cutoff timestamptz)')

      const menu = read(app, 'src/config/menu.ts')
      const children = menu.slice(menu.indexOf("id: 'admin-group'"))
      expect(children).toContain("id: 'auditoria'")
      expect(menu).toContain("title: msg('nav.audit'),")
      expect(menu).toContain("permission: 'audit.read',")
      // inside the group, before the array closes
      expect(menu.indexOf("id: 'auditoria'")).toBeLessThan(menu.lastIndexOf('    ],'))

      const pt = JSON.parse(read(app, 'messages/pt-BR.json'))
      const en = JSON.parse(read(app, 'messages/en.json'))
      expect(pt.nav).toMatchObject({ users: 'Usuários', audit: 'Auditoria' })
      expect(en.auditoria.title).toBe('Audit log')
      expect(JSON.parse(read(app, 'messages/es.json')).auditoria.columns.who).toBe('Quién')

      expect(JSON.parse(read(app, 'package.json')).dependencies['@telamonjs/data']).toMatch(/^\^\d/)

      for (const route of [
        'src/app/api/usuarios/route.ts',
        'src/app/api/usuarios/[id]/route.ts',
        'src/app/api/roles/route.ts',
        'src/app/api/roles/[id]/route.ts',
        'src/app/api/roles/[id]/permissions/[permissionId]/route.ts',
      ]) {
        expect(read(app, route), route).toContain("import { audit } from '@/lib/audit'")
        expect(read(app, route), route).toContain('await audit(request, currentUser, {')
      }
      expect(read(app, 'src/app/api/usuarios/[id]/route.ts')).toContain("active === false ? 'DEACTIVATE'")
      expect(read(app, 'src/app/api/roles/[id]/permissions/[permissionId]/route.ts')).toContain('return toggle(request, ctx, false)')

      expect(result.nextSteps).toEqual(
        expect.arrayContaining([
          'pnpm db:migrate --name add-audit --create-only',
          expect.stringContaining('prisma/audit-log-immutable.sql'),
          'pnpm db:migrate',
        ])
      )
    })

    it('audit --tenant --subjects: tenant and subject columns, every query confined, a resolver to wire', () => {
      const result = addAdmin('audit', { cwd: app, tenant: true, subjects: ['customerId', 'orderId'] })

      expect(result.warnings).toEqual([])
      expect(result.created).toContain('src/lib/audit-tenant.ts')
      for (const file of result.created) expect(read(app, file), file).not.toMatch(LEFTOVERS)

      const schema = read(app, 'prisma/schema.prisma')
      expect(schema).toMatch(/tenantId\s+String\?/)
      expect(schema).toContain('@@index([tenantId, createdAt])')
      expect(schema).toMatch(/customerId\s+String\?/)
      expect(schema).toMatch(/orderId\s+String\?/)
      expect(schema).toContain('@@index([tenantId, customerId])')
      expect(schema).toContain('@@index([tenantId, orderId])')

      const lib = read(app, 'src/lib/audit.ts')
      expect(lib).toContain("import { auditTenantId } from '@/lib/audit-tenant'")
      expect(lib).toContain("export type AuditSubject = 'customerId' | 'orderId'")
      expect(lib).toContain("'action', 'customerId', 'orderId'] as const")
      expect(lib).toContain('tenant: auditTenantId,')
      // list, detail and export all go through these two
      expect(count(lib, 'where.tenantId = await auditTenantId()')).toBe(2)
      expect(read(app, 'src/app/api/audit/[id]/route.ts')).toContain('findAuditEntry(')
      expect(read(app, 'src/app/api/audit/route.ts')).toContain('auditWhere(')
      expect(read(app, 'src/app/api/audit/export/route.ts')).toContain('auditWhere(')
      expect(read(app, 'src/lib/audit-tenant.ts')).toContain('export async function auditTenantId(): Promise<string>')

      const client = read(app, 'src/lib/api/audit-client.ts')
      expect(client).toContain('  customerId: string | null\n  orderId: string | null\n')
      expect(client).toContain("'to', 'customerId', 'orderId']")
      // /admin/auditoria?customerId=X lists everything that touched X
      expect(read(app, 'src/app/admin/auditoria/page.tsx')).toContain("'userId', 'customerId', 'orderId']")

      expect(result.nextSteps.at(-1)).toContain('src/lib/audit-tenant.ts')
    })

    it('--tenant and --subjects on an AuditLog that already exists: kept, with a warning naming the columns', () => {
      addAdmin('audit', { cwd: app })
      const result = addAdmin('audit', { cwd: app, tenant: true, subjects: ['customerId'] })
      expect(result.warnings).toEqual([expect.stringContaining('tenantId, customerId')])
      expect(read(app, 'prisma/schema.prisma')).not.toContain('tenantId')
    })

    it('no append-only trigger outside Postgres, with a warning', () => {
      const path = join(app, 'prisma/schema.prisma')
      writeFileSync(path, read(app, 'prisma/schema.prisma').replace('provider = "postgresql"', 'provider = "mysql"'))
      const result = addAdmin('audit', { cwd: app })
      expect(result.created).not.toContain('prisma/audit-log-immutable.sql')
      expect(result.warnings).toEqual([expect.stringContaining('Postgres')])
      expect(result.nextSteps).toContain('pnpm db:migrate --name add-audit')
    })

    it('parameters: model, both permissions, menu, messages and module files; routes untouched', () => {
      const routesBefore = read(app, 'src/app/api/usuarios/route.ts')
      addAdmin('parameters', { cwd: app })

      expect(read(app, 'prisma/schema.prisma')).toMatch(/model Parameter \{[\s\S]*key\s+String\s+@unique/)
      const rbac = read(app, 'src/rbac.ts')
      expect(rbac).toContain("code: 'parameters.read'")
      expect(rbac).toContain("code: 'parameters.write'")
      expect(read(app, 'src/config/menu.ts')).toContain("permission: 'parameters.read',")
      expect(JSON.parse(read(app, 'messages/en.json')).parametros.types.BOOLEAN).toBe('Yes/No')
      // z.coerce.number() would save a cleared value as 0
      expect(read(app, 'src/app/admin/parametros/config.tsx')).toContain('valueNumber: z.number().nullish()')
      for (const file of [
        'src/lib/parameters.ts',
        'src/app/api/parameters/route.ts',
        'src/app/api/parameters/[id]/route.ts',
        'src/app/api/parameters/public/route.ts',
        'src/lib/api/parameters-client.ts',
        'src/app/admin/parametros/config.tsx',
        'src/app/admin/parametros/page.tsx',
      ]) {
        expect(existsSync(join(app, file)), file).toBe(true)
      }
      expect(read(app, 'src/app/api/usuarios/route.ts')).toBe(routesBefore)
    })

    it('invitations: model, catalog, menu, messages, mail port, public routes and the .env.example note', () => {
      const result = addAdmin('invitations', { cwd: app })

      expect(result.warnings).toEqual([])
      expect(result.created).toEqual(
        expect.arrayContaining([
          'src/lib/invitations.ts',
          'src/lib/mail.ts',
          'src/app/api/invitations/route.ts',
          'src/app/api/invitations/[id]/resend/route.ts',
          'src/app/api/invitations/[id]/revoke/route.ts',
          'src/app/api/invitations/by-token/[token]/route.ts',
          'src/app/api/invitations/accept/route.ts',
          'src/lib/api/invitations-client.ts',
          'src/app/admin/convites/config.tsx',
          'src/app/admin/convites/page.tsx',
          'src/app/(auth)/convite/[token]/page.tsx',
        ])
      )
      expect(read(app, 'prisma/schema.prisma')).toMatch(/model Invitation \{[\s\S]*tokenHash\s+String\s+@unique/)
      const rbac = read(app, 'src/rbac.ts')
      expect(rbac).toContain("code: 'invitations.read'")
      expect(rbac).toContain("code: 'invitations.write'")
      const menu = read(app, 'src/config/menu.ts')
      expect(menu).toContain("id: 'convites'")
      expect(menu).toContain("title: msg('nav.invitations'),")
      expect(menu).toContain("permission: 'invitations.read',")
      expect(JSON.parse(read(app, 'messages/pt-BR.json')).nav.invitations).toBe('Convites')
      expect(JSON.parse(read(app, 'messages/en.json')).convites.accept.expired).toContain('expired')
      expect(JSON.parse(read(app, 'messages/es.json')).convites.status.REVOKED).toBe('Revocada')
      expect(read(app, '.env.example')).toContain('NEXTAUTH_URL/convite/<token>')
      expect(read(app, '.env.example')).toContain('src/lib/mail.ts (sendMail)')
      // the public routes need no session; the admin ones check the codes
      expect(read(app, 'src/app/api/invitations/accept/route.ts')).not.toContain('requirePermission')
      expect(read(app, 'src/app/api/invitations/route.ts')).toContain("requirePermission('invitations.write')")
      expect(result.nextSteps).toContain('pnpm db:migrate --name add-invitations')
      expect(result.nextSteps.at(-1)).toContain('src/lib/mail.ts')
    })

    it('per-namespace messages (messages/<locale>/<ns>.json): merges into existing namespaces, new ones get a file', () => {
      splitMessages(app)

      addAdmin('audit', { cwd: app })

      expect(JSON.parse(read(app, 'messages/pt-BR/nav.json'))).toMatchObject({ users: 'Usuários', audit: 'Auditoria' })
      expect(JSON.parse(read(app, 'messages/en/auditoria.json')).title).toBe('Audit log')
      expect(JSON.parse(read(app, 'messages/es/auditoria.json')).columns.who).toBe('Quién')
      expect(existsSync(join(app, 'messages', 'pt-BR.json'))).toBe(false)
    })

    it('is idempotent: a second run changes nothing and duplicates nothing', () => {
      addAdmin('audit', { cwd: app })
      addAdmin('parameters', { cwd: app })
      addAdmin('invitations', { cwd: app })
      const first = snapshot(app)

      const again = addAdmin('audit', { cwd: app })
      addAdmin('parameters', { cwd: app })
      expect(addAdmin('invitations', { cwd: app }).modified).toEqual([])

      expect(again.created).toEqual([])
      expect(again.modified).toEqual([])
      expect(again.kept).toContain('src/lib/audit.ts')
      expect(snapshot(app)).toEqual(first)
      const schema = read(app, 'prisma/schema.prisma')
      expect(count(schema, 'model AuditLog')).toBe(1)
      expect(count(schema, 'model Parameter ')).toBe(1)
      expect(count(read(app, 'src/rbac.ts'), "'audit.read'")).toBe(1)
      expect(count(read(app, 'src/config/menu.ts'), "id: 'auditoria'")).toBe(1)
      expect(count(read(app, 'src/app/api/roles/[id]/route.ts'), 'await audit(')).toBe(2)
      expect(count(schema, 'model Invitation ')).toBe(1)
      expect(count(read(app, '.env.example'), 'telamonjs:admin:invitations')).toBe(1)
      expect(count(read(app, 'src/rbac.ts'), 'export async function canGrant')).toBe(1)
    })

    it('invitations: an app generated before canGrant gets it appended to src/rbac.ts', () => {
      const rbac = read(app, 'src/rbac.ts')
      const block = rbac.slice(rbac.lastIndexOf('/**', rbac.indexOf('export async function canGrant')))
      writeFileSync(join(app, 'src/rbac.ts'), rbac.replace(block, ''))

      addAdmin('invitations', { cwd: app })

      const patched = read(app, 'src/rbac.ts')
      expect(count(patched, 'export async function canGrant')).toBe(1)
      expect(patched.endsWith(`}\n\n${block}`)).toBe(true)
      expect(patched).toContain("code: 'invitations.write'")
    })

    it('invitations: an app generated before src/password.ts gets it, and is told what still hashes on its own', () => {
      for (const file of ['src/password.ts', 'src/lib/password-policy.ts']) rmSync(join(app, file))
      const result = addAdmin('invitations', { cwd: app })
      expect(result.created).toEqual(expect.arrayContaining(['src/password.ts', 'src/lib/password-policy.ts']))
      expect(result.warnings).toEqual([expect.stringContaining('src/password.ts is new in this app')])
      expect(addAdmin('invitations', { cwd: app })).toMatchObject({ created: [], modified: [], warnings: [] })
    })

    it('invitations: the email leaves out the locales the app dropped', () => {
      for (const locale of ['en', 'es']) rmSync(join(app, `messages/${locale}.json`))
      addAdmin('invitations', { cwd: app })
      const email = read(app, 'src/lib/invitation-email.ts')
      expect(email).toContain("import ptBR from '../../messages/pt-BR.json'")
      expect(email).toContain("{ 'pt-BR': ptBR.convites.email }[defaultLocale]")
      expect(email).not.toMatch(/messages\/e[ns]/)
    })

    it('invitations: the email reads its messages from the files of the app, one per locale or one per namespace', () => {
      splitMessages(app)
      addAdmin('invitations', { cwd: app })
      const split = read(app, 'src/lib/invitation-email.ts')
      expect(split).toContain("import ptBR from '../../messages/pt-BR/convites.json'")
      expect(split).toContain("{ 'pt-BR': ptBR.email, en: en.email, es: es.email }[defaultLocale]")
      expect(JSON.parse(read(app, 'messages/pt-BR/convites.json')).email.subject).toBe('Convite para {app}')

      addAdmin('invitations', { cwd: mono })
      const api = 'apps/api/src/modules/invitations'
      const [, path] = /import ptBR from '([^']+)'/.exec(read(mono, `${api}/invitation.email.ts`)) ?? []
      expect(JSON.parse(read(mono, join(api, path))).convites.email.subject).toBe('Convite para {app}')
    })

    it('keeps a module file the app already changed', () => {
      addAdmin('audit', { cwd: app })
      writeFileSync(join(app, 'src/lib/audit.ts'), '// mine\n')
      addAdmin('audit', { cwd: app })
      expect(read(app, 'src/lib/audit.ts')).toBe('// mine\n')
    })

    it('--dry-run reports the plan and writes nothing', () => {
      const before = snapshot(app)
      const result = addAdmin('audit', { cwd: app, dryRun: true })

      expect(result.created).toContain('src/lib/audit.ts')
      expect(result.modified).toEqual(
        expect.arrayContaining(['prisma/schema.prisma', 'src/rbac.ts', 'src/config/menu.ts', 'messages/pt-BR.json', 'package.json'])
      )
      expect(snapshot(app)).toEqual(before)
      expect(addAdmin('invitations', { cwd: app, dryRun: true }).modified).toContain('.env.example')
      expect(snapshot(app)).toEqual(before)
    })

    it("audits the user's update after its 409, and right after the write in an app generated before that", () => {
      const rel = 'src/app/api/usuarios/[id]/route.ts'
      const older = [
        "import { requirePermission } from '@/lib/auth'",
        '  const { password, roleIds, active, ...rest } = parsed.data',
        '  const usuario = await prisma.user.update({',
        '    include,',
        '  })',
        '',
        '  return NextResponse.json(serialize(usuario))',
        '',
      ].join('\n')
      const auditedAfter = (line: string) => expect(read(app, rel)).toContain(`${line}\n\n  await audit(request, currentUser, {`)

      addAdmin('audit', { cwd: app })
      auditedAfter('  if (!usuario) return conflict()')

      writeFileSync(join(app, rel), older)
      expect(addAdmin('audit', { cwd: app }).warnings).toEqual([])
      auditedAfter('    include,\n  })')
    })

    it('MySQL: invitations is refused before any file is written; the searches of the others have no case mode', () => {
      const schema = join(app, 'prisma/schema.prisma')
      writeFileSync(schema, readFileSync(schema, 'utf-8').replace('provider = "postgresql"', 'provider = "mysql"'))
      const before = snapshot(app)
      expect(() => addAdmin('invitations', { cwd: app })).toThrow(/PostgreSQL[\s\S]*String\[\][\s\S]*Nothing was written/)
      expect(snapshot(app)).toEqual(before)

      for (const [name, file] of [['audit', 'src/lib/audit.ts'], ['parameters', 'src/app/api/parameters/route.ts']]) {
        addAdmin(name, { cwd: app })
        expect(read(app, file), file).toContain('{ contains: search }')
        expect(read(app, file), file).not.toContain('insensitive')
      }
    })

    it('warns instead of patching a route handler that no longer matches the template', () => {
      const path = join(app, 'src/app/api/roles/route.ts')
      const edited = read(app, 'src/app/api/roles/route.ts').replace('return NextResponse.json(role, { status: 201 })', 'return Response.json(role)')
      writeFileSync(path, edited)

      const result = addAdmin('audit', { cwd: app })

      expect(readFileSync(path, 'utf-8')).toBe(edited)
      expect(result.warnings).toEqual([expect.stringContaining('src/app/api/roles/route.ts was changed')])
    })

    it("keeps the app's own model of the same name, with a warning", () => {
      const path = join(app, 'prisma/schema.prisma')
      writeFileSync(path, `${read(app, 'prisma/schema.prisma')}\nmodel AuditLog {\n  id String @id\n}\n`)

      const result = addAdmin('audit', { cwd: app })

      expect(count(readFileSync(path, 'utf-8'), 'model AuditLog')).toBe(1)
      expect(result.warnings).toEqual([expect.stringContaining('already has a model AuditLog')])
    })

    it('writes its own file in a multi-file schema folder', () => {
      mkdirSync(join(app, 'prisma/schema'))
      renameSync(join(app, 'prisma/schema.prisma'), join(app, 'prisma/schema/schema.prisma'))

      addAdmin('audit', { cwd: app })

      expect(read(app, 'prisma/schema/audit.prisma')).toContain('model AuditLog {')
      expect(read(app, 'prisma/schema/schema.prisma')).not.toContain('AuditLog')
    })
  })

  describe('monorepo', () => {
    it('audit + parameters: shared schema and catalog, web files, API modules wired into AppModule', () => {
      const audit = addAdmin('audit', { cwd: mono })
      addAdmin('parameters', { cwd: mono })

      expect(audit.layout).toBe('monorepo')
      expect(audit.warnings).toEqual([])
      expect(read(mono, 'packages/shared/prisma/schema.prisma')).toContain('model AuditLog {')
      expect(read(mono, 'packages/shared/src/rbac.ts')).toContain("code: 'parameters.write'")
      expect(read(mono, 'apps/web/src/config/menu.ts')).toContain("id: 'parametros'")
      expect(JSON.parse(read(mono, 'apps/web/messages/pt-BR.json')).nav.parameters).toBe('Parâmetros')
      for (const file of [
        'apps/web/src/app/admin/auditoria/config.tsx',
        'apps/web/src/lib/api/audit-client.ts',
        'apps/web/src/app/admin/parametros/config.tsx',
        'apps/web/src/lib/api/parameters-client.ts',
        'apps/api/src/modules/audit/audit.controller.ts',
        'apps/api/src/modules/audit/audit.interceptor.ts',
        'apps/api/src/modules/parameters/parameters.controller.ts',
        'apps/api/src/modules/parameters/parameter-value.spec.ts',
      ]) {
        expect(existsSync(join(mono, file)), file).toBe(true)
      }
      // single-app-only files stay out
      expect(existsSync(join(mono, 'apps/web/src/lib/audit.ts'))).toBe(false)
      expect(existsSync(join(mono, 'src'))).toBe(false)

      const appModule = read(mono, 'apps/api/src/app.module.ts')
      expect(appModule).toContain("import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core'")
      expect(appModule).toContain("import { AuditModule } from './modules/audit/audit.module'")
      expect(appModule).toContain(
        "import { RolesModule } from './modules/roles/roles.module'\nimport { AuditModule } from './modules/audit/audit.module'\nimport { AuditInterceptor } from './modules/audit/audit.interceptor'\nimport { ParametersModule } from './modules/parameters/parameters.module'\n\n/**"
      )
      expect(appModule).toMatch(/RolesModule,\n {4}AuditModule,\n {4}ParametersModule,\n {2}\]/)
      expect(appModule).toContain('{ provide: APP_INTERCEPTOR, useClass: AuditInterceptor },\n  ],')
      expect(audit.nextSteps[1]).toContain('pnpm db:migrate --name add-audit --create-only')
      expect(audit.nextSteps[2]).toContain('packages/shared/prisma/audit-log-immutable.sql')
      expect(existsSync(join(mono, 'packages/shared/prisma/audit-log-immutable.sql'))).toBe(true)
      expect(existsSync(join(mono, 'apps/api/src/modules/audit/audit.tenant.ts'))).toBe(false)
      // other modules inject AuditService to record reads and domain actions
      const module = read(mono, 'apps/api/src/modules/audit/audit.module.ts')
      expect(module).toContain('@Global()')
      expect(module).toContain('exports: [AuditService]')
      const controller = read(mono, 'apps/api/src/modules/audit/audit.controller.ts')
      expect(controller).toContain("@Permissions('audit.export')")
      // export is declared before :id, or Express would route it there
      expect(controller.indexOf("@Get('export')")).toBeLessThan(controller.indexOf("@Get(':id')"))
      expect(read(mono, 'apps/api/src/modules/audit/audit.interceptor.ts')).not.toContain('tenant')
    })

    it('audit --tenant --subjects: the interceptor and every query take the tenant; subjects filter the list', () => {
      const result = addAdmin('audit', { cwd: mono, tenant: true, subjects: ['customerId'] })

      expect(result.warnings).toEqual([])
      for (const file of result.created) expect(read(mono, file), file).not.toMatch(LEFTOVERS)
      expect(read(mono, 'packages/shared/prisma/schema.prisma')).toContain('@@index([tenantId, customerId])')
      expect(read(mono, 'apps/api/src/modules/audit/audit.tenant.ts')).toContain('export async function auditTenantId()')
      expect(read(mono, 'apps/api/src/modules/audit/audit.interceptor.ts')).toContain('tenant: () => auditTenantId(),')
      const service = read(mono, 'apps/api/src/modules/audit/audit.service.ts')
      expect(count(service, 'where.tenantId = await auditTenantId()')).toBe(2)
      expect(service).toContain("'action', 'customerId'] as const")
      expect(service).toContain("type AuditSubject = 'customerId'")
      expect(read(mono, 'apps/web/src/lib/api/audit-client.ts')).toContain('  customerId: string | null\n')
      expect(result.nextSteps.at(-1)).toContain('apps/api/src/modules/audit/audit.tenant.ts')
    })

    it('invitations: API module with its mail port, wired into AppModule; web client and pages', () => {
      const result = addAdmin('invitations', { cwd: mono })

      expect(result.warnings).toEqual([])
      for (const file of [
        'apps/api/src/modules/invitations/invitations.controller.ts',
        'apps/api/src/modules/invitations/invitations.service.ts',
        'apps/api/src/modules/invitations/invitations.service.spec.ts',
        'apps/api/src/modules/invitations/dto/invitation.dto.ts',
        'apps/api/src/modules/mail/mail.module.ts',
        'apps/web/src/lib/api/invitations-client.ts',
        'apps/web/src/app/admin/convites/config.tsx',
        'apps/web/src/app/(auth)/convite/[token]/page.tsx',
      ]) {
        expect(existsSync(join(mono, file)), file).toBe(true)
      }
      expect(existsSync(join(mono, 'apps/web/src/lib/mail.ts'))).toBe(false)
      expect(existsSync(join(mono, 'apps/web/src/app/api/invitations'))).toBe(false)
      expect(read(mono, 'packages/shared/prisma/schema.prisma')).toContain('model Invitation {')
      expect(read(mono, 'packages/shared/src/rbac.ts')).toContain("code: 'invitations.write'")
      expect(read(mono, '.env.example')).toContain('apps/api/src/modules/mail (MAIL_SENDER)')

      const appModule = read(mono, 'apps/api/src/app.module.ts')
      expect(appModule).toContain("import { InvitationsModule } from './modules/invitations/invitations.module'\n")
      expect(appModule).toMatch(/RolesModule,\n {4}InvitationsModule,\n {2}\]/)
      expect(read(mono, 'apps/api/src/modules/invitations/invitations.controller.ts')).toContain("@Public()\n  @Post('accept')")
      // the inviter is checked by the shared canGrant, imported under the workspace's own scope
      const service = read(mono, 'apps/api/src/modules/invitations/invitations.service.ts')
      expect(service).toContain("import { canGrant } from '@shop-mono/shared/rbac'")
      expect(service).not.toContain('{{scope}}')
      expect(count(read(mono, 'packages/shared/src/rbac.ts'), 'export async function canGrant')).toBe(1)
      expect(result.nextSteps.at(-1)).toContain('ConsoleMailSender')
    })

    it('invitations: a monorepo generated before the shared password files gets them and their exports', () => {
      const files = ['packages/shared/src/password.ts', 'packages/shared/src/domain/password-policy.ts', 'apps/web/src/lib/password-policy.ts']
      for (const file of files) rmSync(join(mono, file))
      const pkg = read(mono, 'packages/shared/package.json')
      writeFileSync(join(mono, 'packages/shared/package.json'), pkg.replace(/ {4}"\.\/(password|domain\/\*)": .*\n/g, '').replace('rbac.js",', 'rbac.js"'))
      expect(JSON.parse(read(mono, 'packages/shared/package.json')).exports).toEqual({ './prisma': './dist/lib/prisma.js', './rbac': './dist/rbac.js' })

      const result = addAdmin('invitations', { cwd: mono })

      expect(result.created).toEqual(expect.arrayContaining(files))
      expect(read(mono, files[2])).toContain("from '@shop-mono/shared/domain/password-policy'")
      expect(JSON.parse(read(mono, 'packages/shared/package.json'))).toEqual(JSON.parse(pkg))
      expect(result.warnings).toEqual([expect.stringContaining('packages/shared/src/password.ts is new in this app')])
    })

    it.each([
      ['already imports APP_INTERCEPTOR (the template) keeps a single import of it', (text: string) => text],
      [
        'has no interceptor yet (an older app) gets the import',
        (text: string) => text.replace(', APP_INTERCEPTOR }', ' }').replace(/.*currentUser\(\).*\n.*RequestUserInterceptor \},\n/, ''),
      ],
    ])('audit: an AppModule that %s', (_, before) => {
      const file = join(mono, 'apps/api/src/app.module.ts')
      writeFileSync(file, before(read(mono, 'apps/api/src/app.module.ts')))
      addAdmin('audit', { cwd: mono })
      const appModule = read(mono, 'apps/api/src/app.module.ts')
      expect(appModule.match(/import \{[^}]*\} from '@nestjs\/core'/)?.[0].match(/APP_INTERCEPTOR/g)).toHaveLength(1)
      // last, so what it writes runs inside the context RequestUserInterceptor opened
      expect(appModule).toMatch(/useClass: AuditInterceptor \},\n {2}\],/)
    })

    it('is idempotent', () => {
      addAdmin('audit', { cwd: mono })
      addAdmin('parameters', { cwd: mono })
      addAdmin('invitations', { cwd: mono })
      const first = snapshot(mono)

      expect(addAdmin('audit', { cwd: mono }).modified).toEqual([])
      expect(addAdmin('parameters', { cwd: mono }).modified).toEqual([])
      expect(addAdmin('invitations', { cwd: mono }).modified).toEqual([])
      expect(snapshot(mono)).toEqual(first)
      expect(count(read(mono, 'apps/api/src/app.module.ts'), 'AuditModule')).toBe(2)
      expect(count(read(mono, 'apps/api/src/app.module.ts'), 'InvitationsModule')).toBe(2)
    })
  })

  describe('refusals', () => {
    it('refuses an app that is not template-shaped, pointing at the runtime pieces', () => {
      const plain = join(work, 'plain')
      mkdirSync(join(plain, 'prisma'), { recursive: true })
      writeFileSync(join(plain, 'package.json'), '{}')
      writeFileSync(join(plain, 'prisma/schema.prisma'), 'model User {\n  id String @id\n}\n')

      expect(() => addAdmin('audit', { cwd: plain })).toThrow(AdminKitError)
      expect(() => addAdmin('audit', { cwd: plain })).toThrow(/src\/rbac\.ts[\s\S]*createAuditInterceptor/)
      expect(() => addAdmin('invitations', { cwd: plain })).toThrow(AdminKitError)
      expect(snapshot(plain).size).toBe(2)
    })

    it('--tenant and --subjects belong to audit; subjects must be new column names', () => {
      expect(() => addAdmin('parameters', { cwd: app, tenant: true })).toThrow(/--tenant and --subjects only apply to audit/)
      expect(() => addAdmin('audit', { cwd: app, subjects: ['customer-id'] })).toThrow(/Invalid subject "customer-id"/)
      expect(() => addAdmin('audit', { cwd: app, subjects: ['entityId'] })).toThrow(/Invalid subject "entityId"/)
      expect(() => addAdmin('audit', { cwd: app, subjects: ['customerId', 'customerId'] })).toThrow(/Invalid subject "customerId"/)
    })

    it('rejects an unknown module', () => {
      expect(() => addAdmin('billing', { cwd: app })).toThrow(/Unknown admin module "billing". Available: audit, parameters, invitations/)
    })
  })
})
