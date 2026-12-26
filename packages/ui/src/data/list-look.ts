import { GREY_ON_TINT_HOVER } from '../utils/grey-on-tint'

/**
 * The look of a list, shared by `InfiniteList` and the reorderable table of `ListPage`.
 * @internal
 */
export const LIST_LOOK = {
  /** The scroll box: header and columns scroll in it, the status bar stays */
  box: 'flex-1 min-h-0 overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
  /** border-separate fixes position:sticky on thead in Chrome (border-collapse breaks it) */
  table: 'border-separate border-spacing-0',
  header: 'sticky top-0 z-10 bg-background [&_tr]:border-b-0',
  head: 'h-8 px-3 text-xs font-medium text-muted-foreground border-b border-border/50',
  headUppercase: 'uppercase tracking-wider',
  row: `border-0 transition-colors hover:bg-primary/5 ${GREY_ON_TINT_HOVER}`,
  zebra: 'even:bg-muted/40',
  cell: 'py-1.5 px-3 text-xs whitespace-nowrap tabular-nums',
} as const
