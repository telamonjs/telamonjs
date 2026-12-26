/**
 * Initial focus of a dialog whose header has controls (a help button, stats that scroll): the first focusable
 * element after them, as if they were not there. They come first in the DOM, so Radix would
 * open every form on the help button. Same walk as Radix otherwise (links skipped, a text
 * field selected); without header controls, or with the event already handled, does nothing.
 *
 * @internal
 */
export function skipHeaderActionsFocus(event: Event) {
  const content = event.currentTarget
  if (event.defaultPrevented || !(content instanceof HTMLElement)) return
  const skipped = [
    content.querySelector('[data-slot="dialog-header-actions"]'),
    content.querySelector('[data-slot="dialog-navigation"]'),
    content.querySelector('[data-slot="dialog-maximize"]'),
    content.querySelector('[data-slot^="dialog-header-stats"]'),
  ]
  if (!skipped.some(Boolean)) return
  for (const el of content.querySelectorAll<HTMLElement>('*')) {
    if (el.tabIndex < 0 || el.tagName === 'A' || skipped.some(s => s?.contains(el))) continue
    el.focus({ preventScroll: true })
    // a disabled or hidden element does not take it: try the next
    if (document.activeElement !== el) continue
    if (el instanceof HTMLInputElement) el.select()
    event.preventDefault()
    return
  }
}
