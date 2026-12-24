import type { ActionsDisplayConfig } from '../../types/actions'

/** `viewInMenu`: the view action leaves its place to the others (a tap on the row already opens it) */
export type RowActionsDisplay = ActionsDisplayConfig & { viewInMenu?: boolean }

/** `display` on a card, and with `mode: 'auto'` below 768px: `maxInlineMobile` actions, the others in the "⋯" menu. */
export const mobileDisplay = (display: ActionsDisplayConfig | undefined): RowActionsDisplay =>
  display?.maxInlineMobile
    ? { ...display, mode: 'inline', maxInline: display.maxInlineMobile, viewInMenu: true }
    : { ...display, mode: 'dropdown' }
