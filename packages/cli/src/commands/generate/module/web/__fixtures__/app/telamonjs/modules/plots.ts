import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'plots',
  model: 'Plot',
  label: { one: 'Lote', other: 'Lotes' },
  fields: {
    community: { type: 'ref', module: 'communities', label: 'Comunidade', optional: true },
    code: { type: 'text', label: 'Código', pattern: '^[A-Z0-9-]+$', maxLength: 20, transform: 'upper' },
    households: { type: 'int', label: 'Famílias', optional: true, description: 'Famílias que vivem no lote', min: 0, max: 500 },
    status: { type: 'enum', label: 'Situação', values: { open: 'Aberto', closed: 'Fechado' }, default: 'open' },
    registeredOn: { type: 'date', label: 'Registrado em', optional: true },
    price: { type: 'decimal', label: 'Valor', precision: 10, scale: 2 },
    visitAt: { type: 'datetime', label: 'Visita', optional: true },
    crops: { type: 'enum', multiple: true, label: 'Culturas', values: { corn: 'Milho', beans: 'Feijão' } },
    fee: { type: 'money', label: 'Taxa', min: 0, default: 1500 },
    deposit: { type: 'money', label: 'Caução', optional: true, currency: 'USD' },
    features: { type: 'json', label: 'Atributos', optional: true },
    internal: { type: 'text', label: 'Nota interna', optional: true, hidden: ['list', 'form'] },
  },
  list: { search: [], filters: ['status', 'crops'] },
  // the data tab shows every field type of the fixture
  detail: { tabs: [{ id: 'data', label: 'Dados', order: 10 }] },
  menu: { icon: 'Grid', order: 30 },
  view: { stats: ['fee', 'deposit', 'registeredOn', 'status'] },
})
