import type { ActionsDisplayConfig, DataTableActionsConfig } from '../../types/actions'

/** `mainInline`: view (a tap on the row already opens it) and delete (too easy to hit) leave their places to the others */
export type RowActionsDisplay = ActionsDisplayConfig & { mainInline?: boolean }

/** `display` on a card, and with `mode: 'auto'` below 768px: `maxInlineMobile` actions, the others in the "⋯" menu. */
export const mobileDisplay = (display: ActionsDisplayConfig | undefined): RowActionsDisplay =>
  display?.maxInlineMobile
    ? { ...display, mode: 'inline', maxInline: display.maxInlineMobile, mainInline: true }
    : { ...display, mode: 'dropdown' }

/** The actions that never take a visible place on a phone while there are others */
export const MENU_FIRST = ['view', 'delete']

/**
 * A card with `maxInlineMobile` shows a button, not only the "⋯": one action besides view and
 * delete, or a single one. Read from the config, so every card of the list has the same layout.
 */
export const showsMainAction = <TData,>({ standard, custom = [] }: DataTableActionsConfig<TData>): boolean =>
  !!standard?.edit ||
  custom.some(action => action.position !== 'dropdown' && !MENU_FIRST.includes(action.id)) ||
  (custom.length === 0 && !!standard?.view !== !!standard?.delete)
