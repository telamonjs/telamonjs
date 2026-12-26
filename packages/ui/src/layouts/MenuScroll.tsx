'use client'

import { useEffect, useRef, type HTMLAttributes } from 'react'

/**
 * The scrolling box of a menu. Brings the active item into view when the menu appears and when
 * another item becomes the active one (or another area or level is shown); does nothing when the
 * item is already in sight, when it is the one the person just clicked, or while they scroll.
 *
 * Scrolls only the box: `scrollIntoView` would scroll the window too (see `content-portal`).
 *
 * @internal
 */
export function MenuScroll({ as: Tag = 'div', ...props }: HTMLAttributes<HTMLElement> & { as?: 'div' | 'nav' }) {
  const ref = useRef<HTMLElement>(null)
  const shown = useRef<Element | null>(null)
  const clicked = useRef<Element | null>(null)
  const scroll = useRef({ at: -Infinity, own: -1 })

  // Every render: what is active is read from the DOM, and the same item twice is nothing new
  useEffect(() => {
    const box = ref.current
    // No height: hidden by CSS at this width, there is nothing to measure yet
    if (!box?.clientHeight) return
    const item =
      box.querySelector('[aria-current="page"], [data-active="item"]') ?? box.querySelector('[data-active="section"]')
    if (item === shown.current) return
    shown.current = item
    const own = clicked.current
    clicked.current = null
    // Inertia included: it sends an event per frame
    if (!item || item === own || performance.now() - scroll.current.at < 150) return
    const { top, height } = item.getBoundingClientRect()
    const offset = top - box.getBoundingClientRect().top
    if (offset >= 0 && offset + height <= box.clientHeight) return
    box.scrollTop += offset - (box.clientHeight - height) / 2
    scroll.current.own = box.scrollTop
  })

  return (
    <Tag
      {...props}
      ref={ref as React.RefObject<never>}
      onScroll={e => {
        if (e.currentTarget.scrollTop !== scroll.current.own) scroll.current.at = performance.now()
      }}
      onClickCapture={e => {
        clicked.current = (e.target as Element).closest('a, button')
      }}
    />
  )
}
