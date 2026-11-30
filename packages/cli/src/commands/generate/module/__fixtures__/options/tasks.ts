import { defineModule } from '@telamonjs/cli/module'

// A server-only column (written by the owned service), partial uniques and indexes.
export default defineModule({
  name: 'tasks',
  model: 'Task',
  label: { one: 'Task', other: 'Tasks' },
  display: 'title',
  fields: {
    title: { type: 'text', label: 'Title' },
    code: { type: 'text', label: 'Code' },
    status: { type: 'enum', label: 'Status', values: { active: 'Active', archived: 'Archived' }, default: 'active' },
    category: { type: 'ref', module: 'categories', label: 'Category', optional: true },
  },
  server: { fields: [{ name: 'codeHash', type: 'String?' }] },
  unique: [
    { fields: ['codeHash'], message: 'An active task already has this code', where: { status: 'active' } },
    { fields: ['category', 'title'], message: 'This category already has an active task with this title', where: { status: 'active' } },
  ],
  index: [['status', 'createdAt'], ['codeHash', 'status']],
  list: { filters: ['status'] },
  detail: { tabs: [{ id: 'data', label: 'Data', order: 10 }] },
})
