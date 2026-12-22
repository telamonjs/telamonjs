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
    area: { type: 'decimal', label: 'Área', optional: true, precision: 10, scale: 3 },
    latitude: { type: 'coordinate', axis: 'lat', optional: true, label: 'Latitude' },
  },
  unique: [{ fields: ['territory', 'name'], message: 'Já existe uma comunidade com este nome no território' }],
  list: { sort: { by: 'name', order: 'asc' }, filters: ['territory', 'kind'] },
  // the sections on a vertical rail with icons (the other hubs keep the default horizontal tabs),
  // opening on the data section ("All sections" stays on the rail)
  detail: { tabs: [{ id: 'data', label: 'Dados', order: 10 }], layout: 'rail', defaultTab: 'data' },
  // its sub-resources (no menu of their own) take this icon and color in their dialogs
  menu: { icon: 'Home' },
  color: 'teal',
})
