/**
 * A tenant-style TEST preset (design §4.4, generic names): a relation to the
 * hand-written Tenant model on every model (its other side inserted there), a
 * composite `[id, tenantId]` unique that children reference with a composite
 * foreign key, every unique per tenant, a `/// @scope` line from `meta.scope`,
 * the tenant set on every create and scoping every query and parent lookup, a
 * per-module permissions file with one export line in an index instead of the
 * catalog lines, an `afterGenerate` step that records it ran, and a spec case:
 * tenant B cannot reach tenant A's row.
 */
import { definePreset } from '@telamonjs/cli/module'

declare module '@telamonjs/cli/module' {
  interface ModuleMeta {
    scope?: 'tenant' | 'global'
  }
}

const camel = (name: string) => name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())

export const tenantPreset = definePreset({
  name: 'test-tenant',
  reserved: ['tenant', 'tenantId'],
  meta: (meta) => (meta.scope === 'tenant' || meta.scope === 'global' ? undefined : "scope is required: 'tenant' or 'global'"),
  model: {
    fields: () => [
      { name: 'tenant', type: 'Tenant', attributes: '@relation(fields: [tenantId], references: [id], onDelete: Restrict)' },
      { name: 'tenantId', type: 'String' },
    ],
    // the hand-written Tenant model gets the other side of that relation
    inverse: () => [{ model: 'Tenant' }],
    attributes: () => ['@@unique([id, tenantId])', '@@index([tenantId])'],
    docComments: (mod) => [`@scope ${mod.meta.scope}`],
    // a unique holds per tenant
    unique: (columns) => ['tenantId', ...columns],
    // a hand-written parent has no tenant column: keep the default relation
    relation: (field) =>
      field.ref.generated
        ? `@relation(${field.ref.relationName ? `"${field.ref.relationName}", ` : ''}fields: [${field.column}, tenantId], references: [id, tenantId], onDelete: Restrict)`
        : undefined,
  },
  // a parent of another tenant is not found (a hand-written parent has no tenant column)
  parentWhere: (field) => (field.ref.meta?.scope === 'tenant' ? 'tenantId: requireTenant(),' : undefined),
  fragments: {
    'service.imports':"import { requireTenant } from '../../../common/tenant'",
    'service.createData': 'tenantId: requireTenant(),',
    'service.where': 'tenantId: requireTenant(),',
    'controller.imports': "import { TenantScoped } from '../../../common/tenant'",
    'controller.decorators': '@TenantScoped()',
    // the spec runs as tenant A; tenant B must not see A's rows
    'spec.imports': "import { tenantToken } from '../../../../test/tenant'",
    'spec.setup': `let otherTenant = ''
beforeAll(async () => {
  tokens.writer = await tenantToken(api, 'tenant-a', PERMISSIONS.all)
  tokens.reader = await tenantToken(api, 'tenant-a', [PERMISSIONS.read])
  otherTenant = await tenantToken(api, 'tenant-b', PERMISSIONS.all)
})`,
    'spec.cases': `it("another tenant cannot read, update or delete the row (404)", async () => {
  const row = await create(MODULE, await bodies[MODULE]())
  const as = { token: otherTenant }
  expect((await api.request('GET', \`/\${MODULE}/\${row.id}\`, as)).status).toBe(404)
  expect((await api.request('PATCH', \`/\${MODULE}/\${row.id}\`, { ...as, body: {} })).status).toBe(404)
  expect((await api.request('DELETE', \`/\${MODULE}/\${row.id}\`, as)).status).toBe(404)
})`,
  },
  files: (mod) => [
    {
      path: `packages/shared/src/permissions/${mod.name}.ts`,
      content: `export const ${camel(mod.name)}Permissions = [
  { code: '${mod.permissions.read}', module: '${mod.name}' },
  { code: '${mod.permissions.write}', module: '${mod.name}' },
]
`,
    },
  ],
  sharedLines: (mod, lines) => [
    ...lines.filter((line) => line.id !== 'permissions'),
    {
      id: 'permissions',
      path: 'packages/shared/src/permissions/index.ts',
      item: /^export \* from '\.\/([\w-]+)'$/,
      line: `export * from './${mod.name}'`,
    },
  ],
  afterGenerate: ({ run }) => run(`node -e "require('fs').appendFileSync('after-generate.log', 'ran\\n')"`),
})
