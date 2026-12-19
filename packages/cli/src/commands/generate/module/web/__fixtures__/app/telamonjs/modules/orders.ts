import { defineModule } from '@telamonjs/cli/module'

// A status enum drawn as buttons with counts: a default group, a rare value in the panel, a ref in the panel
export default defineModule({
  name: 'orders',
  model: 'Order',
  // new: the create dialog's title (gender varies by language)
  label: { one: 'Pedido', other: 'Pedidos', new: 'Novo pedido' },
  description: 'Pedidos feitos pelas comunidades',
  display: 'reference',
  fields: {
    reference: { type: 'text', label: 'Referência', maxLength: 40, placeholder: 'PED-0001' },
    community: { type: 'ref', module: 'communities', label: 'Comunidade' },
    status: {
      type: 'enum',
      label: 'Situação',
      values: { draft: 'Rascunho', sent: 'Enviado', opened: 'Aberto', accepted: 'Aceito', void: 'Anulado' },
      default: 'draft',
    },
    total: { type: 'money', label: 'Total', min: 0 },
    // the place in the queue of its community: set by dragging the rows (list.reorder), never typed
    position: { type: 'int', label: 'Posição' },
  },
  list: {
    columns: ['reference', 'community', 'status', 'total'],
    filters: ['status', 'community'],
    status: {
      field: 'status',
      groups: { 'in-progress': { label: 'Em andamento', values: ['draft', 'sent', 'opened'] } },
      default: 'in-progress',
      more: ['void'],
      tones: { 'in-progress': 'info', accepted: 'success', void: 'neutral' },
    },
    // the empty state: the module's own text and an icon of its own (default: the menu icon)
    empty: { title: 'Nenhum pedido ainda', description: 'Os pedidos das comunidades aparecem aqui.', icon: 'Inbox' },
    // the rows of one community are ordered by dragging them
    reorder: { field: 'position', within: 'community' },
  },
  // the form: titled sections with icons (every form field in one), a tab each
  form: {
    sections: [
      { label: 'Identificação', description: 'Como o pedido aparece nas listas', icon: 'Hash', fields: ['reference', 'community'] },
      { label: 'Situação e valores', icon: 'Wallet', fields: ['total', 'status'] },
    ],
    tabs: true,
  },
  menu: { icon: 'Grid', order: 40 },
  // the dialog headers: icon color and the stat cards of the view
  color: 'emerald',
  view: { stats: ['total'] },
})
