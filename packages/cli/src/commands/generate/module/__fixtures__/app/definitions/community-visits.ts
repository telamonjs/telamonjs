import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'community-visits',
  model: 'CommunityVisit',
  label: { one: 'Visita', other: 'Visitas' },
  parent: { field: 'community', tab: { label: 'Visitas', order: 30 }, standalone: false },
  fields: {
    community: { type: 'ref', module: 'communities', label: 'Comunidade' },
    visitedBy: { type: 'ref', module: 'users', model: 'User', client: 'usuariosApi', display: 'name', label: 'Visitante' },
    visitedOn: { type: 'date', label: 'Data' },
    notes: { type: 'text', label: 'Observações', optional: true },
  },
  list: { columns: ['visitedOn', 'visitedBy'], filters: ['community'] },
  permissions: { read: 'communities.read', write: 'communities.write' },
})
