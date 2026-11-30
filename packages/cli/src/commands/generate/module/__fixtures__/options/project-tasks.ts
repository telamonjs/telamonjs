import { defineModule } from '@telamonjs/cli/module'

// A join module: no text field (display names a ref), a tab on each parent.
export default defineModule({
  name: 'project-tasks',
  model: 'ProjectTask',
  label: { one: 'Project task', other: 'Project tasks' },
  display: 'task',
  fields: {
    project: { type: 'ref', module: 'projects', label: 'Project' },
    task: { type: 'ref', module: 'tasks', label: 'Task' },
  },
  unique: [{ fields: ['project', 'task'], message: 'The task is already in this project' }],
  list: { filters: ['project', 'task'] },
  parent: [
    { field: 'project', tab: { label: 'Tasks', order: 20 }, standalone: false },
    { field: 'task', tab: { label: 'Projects', order: 20 } },
  ],
})
