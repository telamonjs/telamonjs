'use client'

import { useCallback, useRef, type ReactNode } from 'react'
import { OpenerMarker } from './OpenerMarker'

/**
 * Focus on close for a Radix dialog opened without its trigger (a row click, a URL, state): back to
 * the element that had it (or was clicked: Safari does not focus a button on click), where Radix
 * would leave it on `<body>`. A dialog with a trigger still returns to it, and an `onCloseAutoFocus`
 * that prevents the default decides by itself.
 *
 * `Dialog`, `Sheet` and `AlertDialog` do this by themselves. It is for a window built directly on
 * Radix: pass `onCloseAutoFocus` to its `Content` and render `openerMarker` (it draws nothing)
 * inside the content or the overlay.
 *
 * @example
 * ```tsx
 * const { openerMarker, onCloseAutoFocus } = useReturnFocus()
 *
 * <DialogPrimitive.Content onCloseAutoFocus={onCloseAutoFocus}>
 *   {openerMarker}
 *   …
 * </DialogPrimitive.Content>
 * ```
 *
 * @category Hooks
 */
export function useReturnFocus(onCloseAutoFocus?: (event: Event) => void): {
  openerMarker: ReactNode
  onCloseAutoFocus: (event: Event) => void
} {
  const openersRef = useRef<HTMLElement[]>([])
  const remember = useCallback((openers: HTMLElement[]) => {
    openersRef.current = openers
  }, [])
  return {
    openerMarker: <OpenerMarker onOpen={remember} />,
    onCloseAutoFocus: event => {
      onCloseAutoFocus?.(event)
      if (event.defaultPrevented) return
      // Not prevented here: Radix runs next, and focuses the trigger when there is one
      for (const el of openersRef.current) {
        // the focus is already elsewhere: another dialog opened, or the person clicked a field
        if (!el.isConnected || !(document.activeElement ?? document.body).contains(el)) continue
        el.focus()
        if (document.activeElement === el) return
      }
    },
  }
}
