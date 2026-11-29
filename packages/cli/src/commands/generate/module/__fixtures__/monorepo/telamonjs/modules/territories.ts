import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'territories',
  model: 'Territory',
  label: { one: 'Território', other: 'Territórios' },
  fields: {
    active: { type: 'boolean', label: 'Ativo', default: true },
    name: { type: 'text', label: 'Nome', maxLength: 120 },
    code: { type: 'text', label: 'Código', transform: 'upper', pattern: '^[A-Z]{2,4}$', hidden: ['list'] },
  },
  unique: [{ fields: ['code'], message: 'Já existe um território com este código' }],
  menu: { icon: 'Map', group: 'registry', order: 10 },
})
