import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'territories',
  model: 'Territory',
  label: { one: 'Território', other: 'Territórios' },
  fields: {
    active: { type: 'boolean', label: 'Ativo', default: true },
    name: { type: 'text', label: 'Nome' },
    code: { type: 'text', label: 'Código', transform: 'upper', hidden: ['list'] },
  },
  // a boolean status: Ativo / Inativo / Todos, opening on the active ones
  list: { filters: ['active'], status: { field: 'active', labels: { true: 'Ativo', false: 'Inativo' }, default: 'true', tones: { true: 'success', false: 'neutral' } } },
  detail: { tabs: [{ id: 'data', label: 'Dados', order: 10 }] },
  menu: { icon: 'Map', group: 'registry', order: 10 },
})
