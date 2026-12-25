import { useLayoutEffect, useState } from 'react'

/**
 * The control of the last click. Safari does not focus a button on click: the focus goes to what is
 * around it that takes it (the list), or nowhere.
 */
let clicked: Element | null = null
if (typeof document !== 'undefined') {
  document.addEventListener(
    'click',
    e => {
      const el = e.target instanceof Element ? e.target : null
      clicked = el?.closest('button, a[href], input, select, textarea, summary, [tabindex]') ?? null
    },
    true
  )
}

/** What had the focus, or the control clicked inside it that did not take it. */
function opener(): Element | null {
  const active = document.activeElement
  return clicked && active?.contains(clicked) ? clicked : active
}

/** The openers of each dialog on screen, the last opened at the end. */
const onScreen: HTMLElement[][] = []

/**
 * `el`, and then what to focus when it is gone by the time the dialog closes: a menu item goes
 * with its menu (the menu's button), "Edit" goes with the view dialog (what opened that one), a
 * deleted row goes from its list (the list, when it is a region that takes the focus).
 */
function openersFrom(el: Element | null): HTMLElement[] {
  if (!(el instanceof HTMLElement)) return []
  // nowhere: a dialog that opens in place of another one mounts just after that one is gone
  if (el === document.body) return onScreen.at(-1) ?? []
  const layer = el.closest('[role="menu"], [role="dialog"], [role="alertdialog"]')
  const trigger = layer?.id ? document.querySelector(`[aria-controls=${JSON.stringify(layer.id)}]`) : null
  if (trigger && !layer?.contains(trigger)) return [el, ...openersFrom(trigger)]
  if (layer) return [el, ...(onScreen.at(-1) ?? [])]
  const region = el.parentElement?.closest<HTMLElement>('[role="region"][tabindex]')
  return region ? [el, region] : [el]
}

/**
 * Draws nothing. Inside the content of a dialog it mounts when the dialog opens, and tells what had
 * the focus (or was clicked) before anything inside takes it (`autoFocus` included). See `useReturnFocus`.
 * @internal
 */
export function OpenerMarker({ onOpen }: { onOpen: (openers: HTMLElement[]) => void }) {
  const [openers] = useState(() => openersFrom(opener()))
  useLayoutEffect(() => {
    onOpen(openers)
    onScreen.push(openers)
    // a moment later, for the dialog that opens in place of this one
    return () => void setTimeout(() => onScreen.splice(onScreen.indexOf(openers), 1))
  }, [onOpen, openers])
  return null
}
