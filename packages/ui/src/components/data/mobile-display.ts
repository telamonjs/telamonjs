import type { ActionsDisplayConfig } from '../../types/actions'

/** `mainInline`: view (a tap on the row already opens it) and delete (too easy to hit) leave their places to the others */
export type RowActionsDisplay = ActionsDisplayConfig & { mainInline?: boolean }

/** `display` on a card, and with `mode: 'auto'` below 768px: `maxInlineMobile` actions, the others in the "⋯" menu. */
export const mobileDisplay = (display: ActionsDisplayConfig | undefined): RowActionsDisplay =>
  display?.maxInlineMobile
    ? { ...display, mode: 'inline', maxInline: display.maxInlineMobile, mainInline: true }
    : { ...display, mode: 'dropdown' }
