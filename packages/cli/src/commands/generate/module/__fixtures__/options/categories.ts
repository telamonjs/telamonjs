import { defineModule } from '@telamonjs/cli/module'

// A self reference: a category inside another one.
export default defineModule({
  name: 'categories',
  model: 'Category',
  label: { one: 'Category', other: 'Categories' },
  fields: {
    name: { type: 'text', label: 'Name' },
    parent: { type: 'ref', module: 'categories', label: 'Parent category', optional: true },
  },
  list: { filters: ['parent'] },
})
