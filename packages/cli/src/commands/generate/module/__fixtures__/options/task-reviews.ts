import { defineModule } from '@telamonjs/cli/module'

// Points at the join module: its selects and cells show the task's title.
export default defineModule({
  name: 'task-reviews',
  model: 'TaskReview',
  label: { one: 'Review', other: 'Reviews' },
  fields: {
    projectTask: { type: 'ref', module: 'project-tasks', label: 'Project task' },
    note: { type: 'text', label: 'Note' },
  },
  list: { filters: ['projectTask'] },
})
