import type { KeyboardEvent, MouseEvent } from 'react'

/** Clicks on these keep their own meaning; they never also trigger the row. */
const INTERACTIVE = 'button, a[href], input, textarea, select'

/**
 * Whether a click on a clickable row (or card) is a click on the row itself.
 *
 * React bubbles synthetic events through the component tree, not the DOM:
 * a click inside content a cell renders in a portal (a row action's confirm
 * dialog, the "..." menu, a popover) still reaches the row's `onClick`. Only
 * targets inside the row's own DOM count, minus interactive elements.
 */
export function isOwnRowClick(event: MouseEvent<Element>): boolean {
  const target = event.target
  if (!(target instanceof Element)) return false
  if (!event.currentTarget.contains(target)) return false
  return !target.closest(INTERACTIVE)
}

/** Focus ring that also shows on a `<tr>` (box-shadow rings do not). */
export const ROW_FOCUS_CLASS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/**
 * Keyboard access for a clickable row (or card): in the tab order, Enter or
 * Space does what the click does, and `label` names it ("Abrir EX-26").
 * Keys pressed on a control inside the row (checkbox, buttons, the "..." menu)
 * keep their own meaning. Without `onActivate` the row is not focusable.
 */
export function rowKeyboardProps(onActivate: (() => void) | undefined, label?: string) {
  if (!onActivate) return {}
  return {
    tabIndex: 0,
    'aria-label': label || undefined,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      onActivate()
    },
  }
}
