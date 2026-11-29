import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'communities',
  model: 'Community',
  label: { one: 'Comunidade', other: 'Comunidades' },
  display: 'name',
  fields: {
    territory: { type: 'ref', module: 'territories', label: 'Território' },
    origin: { type: 'ref', module: 'territories', label: 'Território de origem', optional: true },
    name: { type: 'text', label: 'Nome' },
    kind: { type: 'enum', label: 'Tipo', values: { settlement: 'Assentamento', quilombo: 'Quilombo', other: 'Outro' } },
    city: { type: 'text', label: 'Município', optional: true, transform: 'lower' },
    area: { type: 'decimal', label: 'Área', optional: true, precision: 10, scale: 3 },
    latitude: { type: 'coordinate', axis: 'lat', optional: true, label: 'Latitude' },
    longitude: { type: 'coordinate', axis: 'lng', optional: true, label: 'Longitude' },
  },
  unique: [{ fields: ['territory', 'name'], message: 'Já existe uma comunidade com este nome no território' }],
  list: { search: ['name', 'city'], sort: { by: 'name', order: 'asc' }, filters: ['territory', 'kind'] },
  detail: { tabs: [{ id: 'data', label: 'Dados', order: 10 }, { id: 'history', label: 'Histórico', order: 20 }] },
})
