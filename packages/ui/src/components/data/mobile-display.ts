import type { ActionsDisplayConfig } from '../../types/actions'

/** `display` on a card, and with `mode: 'auto'` below 768px: `maxInlineMobile` actions, the others in the "⋯" menu. */
export const mobileDisplay = (display: ActionsDisplayConfig | undefined): ActionsDisplayConfig =>
  display?.maxInlineMobile
    ? { ...display, mode: 'inline', maxInline: display.maxInlineMobile }
    : { ...display, mode: 'dropdown' }
