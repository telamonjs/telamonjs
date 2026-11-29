import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'plots',
  model: 'Plot',
  label: { one: 'Lote', other: 'Lotes' },
  fields: {
    community: { type: 'ref', module: 'communities', label: 'Comunidade', optional: true },
    code: { type: 'text', label: 'Código', pattern: '^[A-Z0-9-]+$', maxLength: 20, transform: 'upper' },
    households: { type: 'int', label: 'Famílias', optional: true, description: 'Famílias que vivem no lote' },
    status: { type: 'enum', label: 'Situação', values: { open: 'Aberto', closed: 'Fechado' }, default: 'open' },
    registeredOn: { type: 'date', label: 'Registrado em', optional: true },
    price: { type: 'decimal', label: 'Valor', precision: 10, scale: 2 },
    internal: { type: 'text', label: 'Nota interna', optional: true, hidden: ['list', 'form'] },
  },
  list: { search: [], filters: ['status'] },
  menu: { icon: 'Grid', order: 30 },
})
