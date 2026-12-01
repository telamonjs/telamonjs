import { defineModule } from '@telamonjs/cli/module'

// A status enum drawn as buttons with counts: a default group, a rare value in the panel, a ref in the panel
export default defineModule({
  name: 'orders',
  model: 'Order',
  label: { one: 'Pedido', other: 'Pedidos' },
  description: 'Pedidos feitos pelas comunidades',
  display: 'reference',
  fields: {
    reference: { type: 'text', label: 'Referência', maxLength: 40 },
    community: { type: 'ref', module: 'communities', label: 'Comunidade' },
    status: {
      type: 'enum',
      label: 'Situação',
      values: { draft: 'Rascunho', sent: 'Enviado', opened: 'Aberto', accepted: 'Aceito', void: 'Anulado' },
      default: 'draft',
    },
    total: { type: 'money', label: 'Total', min: 0 },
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
  },
  menu: { icon: 'Grid', order: 40 },
  // the dialog headers: icon color and the stat cards of the view
  color: 'emerald',
  view: { stats: ['total'] },
})
