import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'projects',
  model: 'Project',
  label: { one: 'Project', other: 'Projects' },
  fields: {
    name: { type: 'text', label: 'Name' },
  },
  detail: { tabs: [{ id: 'data', label: 'Data', order: 10 }] },
})
