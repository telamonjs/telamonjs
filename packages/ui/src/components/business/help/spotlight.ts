'use client'

import { useSyncExternalStore } from 'react'

/**
 * "Show on screen": dims the page around one element marked
 * `data-help-target="<id>"`, while an open `HelpDrawer` collapses to a strip.
 * Plain DOM, no React tree: a step inside the drawer and a button on the page
 * call the same function, with or without a drawer open.
 */

/** Result of `showHelpTarget`: `'shown'`, or why nothing was shown. */
export type HelpTargetResult = 'shown' | 'missing' | 'hidden'

export interface ShowHelpTargetOptions {
  /** Text under the cut-out, e.g. the step title. */
  label?: string
  /** Dismiss after this many ms. Default 6000. */
  timeoutMs?: number
  /** Focused again on dismiss (the button that asked). */
  returnFocus?: HTMLElement | null
}

const ATTR = 'data-help-target'
/** The drawer marks its own content: a target inside it is never the one on the page. */
export const HELP_DRAWER_ATTR = 'data-help-drawer'
const PAD = 8
/** Width of the collapsed drawer at the right edge. */
const STRIP = 56

/** While a spotlight is up: the drawer is a strip, or out of the way when the element sits under the strip. */
export type HelpPeek = false | 'strip' | 'hidden'

let peeking: HelpPeek = false
const listeners = new Set<() => void>()
const setPeeking = (next: HelpPeek) => {
  if (peeking === next) return
  peeking = next
  if (typeof document !== 'undefined') document.body.toggleAttribute('data-help-peek', next !== false)
  listeners.forEach(l => l())
}

/** The drawer's state while a spotlight is up (`false` when none). */
export function useHelpPeek(): HelpPeek {
  return useSyncExternalStore(
    l => (listeners.add(l), () => listeners.delete(l)),
    () => peeking,
    (): HelpPeek => false
  )
}

let current: (() => void) | null = null

/** Ends the current spotlight, if any (also what a click on the drawer strip does). */
export function dismissHelpTarget(): void {
  if (current) current()
  else setPeeking(false)
}

/** `{ 'data-help-target': id }`, to mark an element a help step can point at. */
export function useHelpTarget(id: string): { 'data-help-target': string } {
  return { [ATTR]: id } as { 'data-help-target': string }
}

/** Not laid out, empty, or inside something closed (an inactive tab, a closed panel). */
function isHidden(el: HTMLElement): boolean {
  if (el.getClientRects().length === 0) return true
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return true
  return el.closest('[hidden], [inert], [data-state="inactive"], [data-state="closed"]') !== null
}

function findTarget(target: string): { el: HTMLElement | null; hidden: boolean } {
  const all = Array.from(
    document.querySelectorAll<HTMLElement>(`[${ATTR}="${CSS.escape(target)}"]`)
  ).filter(el => !el.closest(`[${HELP_DRAWER_ATTR}]`))
  const visible = all.find(el => !isHidden(el))
  return { el: visible ?? null, hidden: !visible && all.length > 0 }
}

const reducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Points at `[data-help-target="<target>"]` outside the help drawer: scrolls it
 * into view, dims the page around it (8 px padding, accent ring), shows
 * `label` under it and collapses an open `HelpDrawer` to a strip. Dismissed by
 * a click, Esc or the timeout; then the drawer comes back and `returnFocus`
 * gets the focus. Returns `'missing'`/`'hidden'` (and shows nothing) when the
 * element is not on screen. Never throws.
 */
export function showHelpTarget(target: string, options: ShowHelpTargetOptions = {}): HelpTargetResult {
  if (typeof document === 'undefined') return 'missing'
  let found: ReturnType<typeof findTarget>
  try {
    found = findTarget(target)
  } catch {
    return 'missing'
  }
  if (!found.el) return found.hidden ? 'hidden' : 'missing'
  const el = found.el
  dismissHelpTarget()

  const motion = !reducedMotion()
  const rect0 = el.getBoundingClientRect()
  const outY = rect0.top < 0 || rect0.bottom > window.innerHeight
  // the drawer's strip covers the right edge: bring a sideways-scrolled element out from under it
  const outX = rect0.left < 0 || rect0.right > window.innerWidth - STRIP - PAD
  if (outY || outX) {
    el.scrollIntoView({
      block: outY ? 'center' : 'nearest',
      inline: outX ? 'center' : 'nearest',
      behavior: motion ? 'smooth' : 'auto',
    })
  }

  const layer = document.createElement('div')
  layer.setAttribute('data-help-spotlight', target)
  layer.setAttribute('role', 'presentation')
  // above the drawer's sheet (z-50); body has pointer-events:none under a modal sheet
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '100',
    pointerEvents: 'auto',
    cursor: 'pointer',
    opacity: motion ? '0' : '1',
    transition: motion ? 'opacity 150ms ease-out' : '',
  })
  const hole = document.createElement('div')
  Object.assign(hole.style, {
    position: 'fixed',
    borderRadius: '10px',
    boxShadow: '0 0 0 2px hsl(var(--primary)), 0 0 0 9999px rgb(0 0 0 / 0.55)',
    transition: motion ? 'top 150ms, left 150ms, width 150ms, height 150ms' : '',
  })
  layer.appendChild(hole)
  let tag: HTMLDivElement | null = null
  if (options.label) {
    tag = document.createElement('div')
    tag.textContent = options.label
    Object.assign(tag.style, {
      position: 'fixed',
      maxWidth: 'min(320px, calc(100vw - 16px))',
      padding: '6px 10px',
      borderRadius: '8px',
      font: '600 13px/1.3 inherit',
      fontFamily: 'inherit',
      background: 'hsl(var(--popover))',
      color: 'hsl(var(--popover-foreground))',
      border: '1px solid hsl(var(--border))',
      boxShadow: '0 4px 12px rgb(0 0 0 / 0.2)',
    })
    layer.appendChild(tag)
  }

  const place = () => {
    const r = el.getBoundingClientRect()
    setPeeking(r.right + PAD > window.innerWidth - STRIP ? 'hidden' : 'strip')
    Object.assign(hole.style, {
      top: `${r.top - PAD}px`,
      left: `${r.left - PAD}px`,
      width: `${r.width + PAD * 2}px`,
      height: `${r.height + PAD * 2}px`,
    })
    if (tag) {
      const below = r.bottom + PAD + 8
      const top = below + 40 > window.innerHeight ? Math.max(8, r.top - PAD - 44) : below
      const left = Math.min(Math.max(8, r.left - PAD), window.innerWidth - tag.offsetWidth - 8)
      Object.assign(tag.style, { top: `${top}px`, left: `${Math.max(8, left)}px` })
    }
  }
  let frame = 0
  const onMove = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(place)
  }

  let done = false
  const timer = window.setTimeout(() => close(), options.timeoutMs ?? 6000)
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    // before the drawer's own Esc (on document): this one only ends the spotlight
    e.preventDefault()
    e.stopImmediatePropagation()
    close()
  }
  function close() {
    if (done) return
    done = true
    window.clearTimeout(timer)
    cancelAnimationFrame(frame)
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('scroll', onMove, true)
    window.removeEventListener('resize', onMove)
    layer.remove()
    if (current === close) current = null
    setPeeking(false)
    const back = options.returnFocus
    if (back?.isConnected) requestAnimationFrame(() => back.focus({ preventScroll: true }))
  }
  layer.addEventListener('click', close)
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('scroll', onMove, true)
  window.addEventListener('resize', onMove)
  current = close

  document.body.appendChild(layer)
  place()
  if (motion) requestAnimationFrame(() => (layer.style.opacity = '1'))
  // a smooth scroll moves the element for a while: follow it
  if (motion) for (const ms of [120, 300, 600]) window.setTimeout(() => !done && place(), ms)
  return 'shown'
}
