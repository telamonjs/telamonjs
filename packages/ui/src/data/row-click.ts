import type { KeyboardEvent, MouseEvent } from 'react'
import { GREY_ON_TINT } from '../utils/grey-on-tint'

/** Clicks on these keep their own meaning; they never also trigger the row. */
const INTERACTIVE = 'button, a[href], input, textarea, select'

/**
 * Whether a click on a clickable row (or card) is a click on the row itself.
 *
 * React bubbles synthetic events through the component tree, not the DOM:
 * a click inside content a cell renders in a portal (a row action's confirm
 * dialog, the "..." menu, a popover) still reaches the row's `onClick`. Only
 * targets inside the row's own DOM count, minus interactive elements and the
 * content an open row shows inside its card (`expand`).
 */
export function isOwnRowClick(event: MouseEvent<Element>): boolean {
  const target = event.target
  if (!(target instanceof Element)) return false
  if (!event.currentTarget.contains(target)) return false
  // the content of an open row, inside its card; a sub-row in there is a row of its own
  const content = target.closest('[data-row-content]')
  if (content && content !== event.currentTarget && event.currentTarget.contains(content)) return false
  return !target.closest(INTERACTIVE)
}

/** Focus ring that also shows on a `<tr>` (box-shadow rings do not). */
export const ROW_FOCUS_CLASS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/** Background of the row shown as selected (`isRowSelected`), over the striping and the hover; the grey text in it is darker, to be read on it */
export const SELECTED_ROW_CLASS = `bg-primary/10 even:bg-primary/10 hover:bg-primary/15 ${GREY_ON_TINT}`

/**
 * Keyboard access for a clickable row (or card): in the tab order, Enter or
 * Space does what the click does, and `label` names it ("Open INV-42").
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

/**
 * A row (or card) that opens `href`, with what a link does: click or Enter
 * navigates; Ctrl/Cmd/Shift + click, Ctrl/Cmd + Enter or a middle click open
 * a new tab. Spread after the row's own click/keyboard props: these win.
 * Pair it with `RowLinkAnchor` in the first cell so screen readers find a link.
 */
export function rowLinkProps(href: string, navigate: (href: string) => void, label?: string) {
  const openTab = () => window.open(href, '_blank', 'noopener,noreferrer')
  const follow = (e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) =>
    e.ctrlKey || e.metaKey || e.shiftKey ? openTab() : navigate(href)
  return {
    tabIndex: 0,
    'aria-label': label || undefined,
    'data-href': href,
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (isOwnRowClick(event)) follow(event)
    },
    onAuxClick: (event: MouseEvent<HTMLElement>) => {
      if (event.button !== 1 || !isOwnRowClick(event)) return
      event.preventDefault()
      openTab()
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget || event.key !== 'Enter') return
      event.preventDefault()
      follow(event)
    },
  }
}
