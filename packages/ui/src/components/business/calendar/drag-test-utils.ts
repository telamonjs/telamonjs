/**
 * Dragging through the real dnd-kit sensors in jsdom, which has no layout: day `n` on screen is a
 * 100x100 box, seven in a row, from y = 100 on; what is in a day has a small box at its top left.
 */
import { act, fireEvent, screen } from '@testing-library/react'
import { onTestFinished, vi } from 'vitest'

function rectFor(el: HTMLElement) {
  const box = (left: number, top: number, width: number, height: number) => {
    const rect = { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height }
    return { ...rect, toJSON: () => rect }
  }
  // what follows the pointer is placed by its style, over what was picked up
  const overlay = [el, el.parentElement].find(e => e?.style.position === 'fixed')
  if (overlay) {
    const [left, top, width, height] = (['left', 'top', 'width', 'height'] as const).map(k => parseFloat(overlay.style[k]))
    return box(left!, top!, width!, height!)
  }
  const day = el.closest('[data-day]')
  if (!day) return box(0, 0, 80, 20)
  const n = [...document.querySelectorAll('[data-day]')].indexOf(day)
  const [left, top] = [(n % 7) * 100, 100 + Math.floor(n / 7) * 100]
  return el === day ? box(left, top, 100, 100) : box(left + 5, top + 5, 90, 20)
}

export const mockLayout = () =>
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return rectFor(this)
  })

/** Fires, and lets React and dnd-kit catch up. */
const step = (fire: () => unknown, ms = 0) =>
  act(async () => {
    fire()
    await new Promise(r => setTimeout(r, ms))
  })

/** A key, down and up, on what has the focus. */
export async function key(code: string) {
  const name = code === 'Space' ? ' ' : code
  const target = () => document.activeElement ?? document.body
  await step(() => fireEvent.keyDown(target(), { code, key: name }))
  await step(() => fireEvent.keyUp(target(), { code, key: name }), 20)
}

export const dayCell = (iso: string) => document.querySelector<HTMLElement>(`[data-day="${iso}"]`)!

const middleOf = (el: HTMLElement) => {
  const r = el.getBoundingClientRect()
  return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }
}

/** Presses the mouse on `from`, carries it over `to` and, unless `drop` is false, lets go. */
export async function dragTo(from: HTMLElement, to: HTMLElement, { drop = true } = {}) {
  const start = middleOf(from)
  await step(() => fireEvent.mouseDown(from, { button: 0, ...start }))
  await step(() => fireEvent.mouseMove(document, { clientX: start.clientX + 10, clientY: start.clientY }))
  await step(() => fireEvent.mouseMove(document, middleOf(to)))
  const letGo = () => step(() => fireEvent.mouseUp(document, { clientX: 0, clientY: 0, ...(drop && middleOf(to)) }), 60)
  // a drag left on would swallow the clicks of the next test
  if (drop) await letGo()
  else onTestFinished(letGo)
}

/** Every text the live region says, in order. */
export function announcements() {
  const said: string[] = []
  const region = screen.getByRole('status')
  new MutationObserver(() => said.push(region.textContent ?? '')).observe(region, {
    childList: true,
    characterData: true,
    subtree: true,
  })
  return said
}
