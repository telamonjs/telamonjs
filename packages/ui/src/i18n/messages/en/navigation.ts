import type { MessagesShape } from '../shape'
import type { navigation as base } from '../pt-BR/navigation'

export const navigation = {
  navigationGroupLabel: 'Navigation',
  searchGroupLabel: 'Search',
  pinnedGroupLabel: 'Pinned',
  beta: 'Beta',
  commandPaletteTitle: 'Command palette',
  searching: 'Searching…',
  searchFailed: 'Could not search now.',
  keyChoose: 'choose',
  keyOpen: 'open',
  keyNewTab: 'open in another tab',
  keyClose: 'close',
  itemDisabled: '{title} (disabled)',
  childrenCount: '{count, plural, one {# item} other {# items}}',
  hiddenSegments: 'View hidden segments',
  breadcrumbNav: 'Breadcrumb',
  idLabel: 'ID: {value}',
  creating: 'Creating',
  editing: 'Editing',
  viewing: 'Viewing',
} satisfies MessagesShape<typeof base>
