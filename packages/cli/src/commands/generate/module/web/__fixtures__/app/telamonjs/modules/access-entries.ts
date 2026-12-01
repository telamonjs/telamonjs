import { defineModule } from '@telamonjs/cli/module'

// Rows only the server writes: a list, a tab of its parent, no form nor mutations
export default defineModule({
  name: 'access-entries',
  model: 'AccessEntry',
  label: { one: 'Acesso', other: 'Acessos' },
  readOnly: true,
  parent: { field: 'community', tab: { label: 'Acessos', order: 40 } },
  fields: {
    community: { type: 'ref', module: 'communities', label: 'Comunidade' },
    visitedOn: { type: 'date', label: 'Data' },
    outcome: { type: 'enum', label: 'Resultado', values: { granted: 'Concedido', denied: 'Negado' } },
    notes: { type: 'text', label: 'Observações', optional: true },
  },
  list: { columns: ['visitedOn', 'outcome'], filters: ['community', 'outcome'] },
  permissions: { read: 'communities.read' },
})
