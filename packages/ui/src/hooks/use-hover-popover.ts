import { useState, useCallback, useEffect, useRef, type PointerEvent } from 'react'

const CLOSE_DELAY = 300
/** How long a press on the trigger may last and still count as the click behind onOpenChange */
const CLICK_WINDOW_MS = 1000

interface UseHoverPopoverOptions {
  disabled?: boolean
  onOpenChange?: (open: boolean) => void
  /** Checked when the close delay ends: true cancels the close (Esc and outside clicks still work). */
  keepOpen?: () => boolean
}

/**
 * Open on hover, close shortly after the pointer leaves trigger and content.
 * Works with Popover and DropdownMenu (spread `triggerProps` on the Trigger,
 * `contentProps` on the Content and any SubContent).
 *
 * The click that naturally follows the hover used to reach Radix as a toggle
 * and close what the hover had just opened ("opens every other click"). Now a
 * click on a hover-opened trigger keeps it open; a click on a click-opened
 * one still toggles. Touch has no hover, so it keeps the plain toggle.
 *
 * One click may ask for the close more than once: a DropdownMenu trigger toggles
 * on pointerdown, then the dismissable layer sees the same press (and the focus
 * it moves) as outside the content. All of them are ignored until the click ends.
 */
export function useHoverPopover(options: UseHoverPopoverOptions = {}) {
  const { disabled = false, onOpenChange, keepOpen } = options
  const [open, setOpenState] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const openedByHover = useRef(false)
  /** When the press that must not close a hover-opened popover began; 0: none */
  const keepingPress = useRef(0)
  const lastPointerType = useRef<string | undefined>(undefined)
  const keepOpenRef = useRef(keepOpen)
  useEffect(() => {
    keepOpenRef.current = keepOpen
  })

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const setOpen = useCallback(
    (next: boolean) => {
      clearTimer()
      if (!next && Date.now() - keepingPress.current < CLICK_WINDOW_MS) return
      if (!next) openedByHover.current = false
      setOpenState(next)
      onOpenChange?.(next)
    },
    [clearTimer, onOpenChange]
  )

  const handleEnter = useCallback(() => {
    if (disabled) return
    // Only a mouse hovers. A tap fires a compatibility mouseenter after the
    // touch: treated as hover it opened the popover with no click and fought the
    // tap's own toggle. pointerenter, which precedes mouseenter, says which.
    if (lastPointerType.current !== 'mouse') return
    clearTimer()
    setOpenState(prev => {
      if (!prev) openedByHover.current = true
      return true
    })
    onOpenChange?.(true)
  }, [disabled, clearTimer, onOpenChange])

  const handleLeave = useCallback(() => {
    // a tap elsewhere sends a mouseleave too: what a tap opened, a tap closes
    if (lastPointerType.current !== 'mouse') return
    clearTimer()
    timerRef.current = setTimeout(() => {
      if (keepOpenRef.current?.()) return
      openedByHover.current = false
      setOpenState(false)
      onOpenChange?.(false)
    }, CLOSE_DELAY)
  }, [clearTimer, onOpenChange])

  const trackPointer = useCallback((event: PointerEvent) => {
    lastPointerType.current = event.pointerType
  }, [])

  const triggerProps = {
    onPointerEnter: trackPointer,
    onMouseEnter: handleEnter,
    onMouseLeave: handleLeave,
    onPointerDown: (event?: PointerEvent) => {
      lastPointerType.current = event?.pointerType
      keepingPress.current = openedByHover.current ? Date.now() : 0
      // from here on it is open by click: the next press toggles
      openedByHover.current = false
      if (!keepingPress.current) return
      // After the click's own handlers (Popover toggles there), a close is a close again
      // (an item chosen, Esc). Capture: a stopPropagation in the app does not hide the click.
      document.addEventListener(
        'click',
        () => setTimeout(() => (keepingPress.current = 0)),
        { once: true, capture: true }
      )
    }
  }

  const contentProps = {
    onPointerEnter: trackPointer,
    onMouseEnter: handleEnter,
    onMouseLeave: handleLeave
  }

  return { open, setOpen, triggerProps, contentProps } as const
}
