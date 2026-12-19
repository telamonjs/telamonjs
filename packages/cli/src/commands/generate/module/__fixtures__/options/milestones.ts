import { defineModule } from '@telamonjs/cli/module'

// Rows ordered by dragging, inside each project: a list page of its own (dragging
// once filtered by a project) and a tab on the project's detail page.
export default defineModule({
  name: 'milestones',
  model: 'Milestone',
  label: { one: 'Milestone', other: 'Milestones' },
  display: 'title',
  fields: {
    project: { type: 'ref', module: 'projects', label: 'Project' },
    title: { type: 'text', label: 'Title' },
    position: { type: 'int', label: 'Order', min: 0 },
  },
  list: { filters: ['project'], reorder: { field: 'position', within: 'project' } },
  parent: { field: 'project', tab: { label: 'Milestones', order: 30 } },
})
