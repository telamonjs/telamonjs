import { expect, vi } from 'vitest'

/**
 * Test helpers for the queue tabs' toolbars: the toolbar row of a search
 * field, a fake row width per collapse stage, and the height rule every
 * control must follow (40 px on phones, 32 px from `md`).
 */
export function toolbarOf(search: HTMLElement): HTMLElement {
  const row = search.closest<HTMLElement>('.border-b.grid')
  if (!row) throw new Error('toolbar row not found')
  return row
}

export function expectToolbarHeights(row: HTMLElement): void {
  const controls = row.querySelectorAll<HTMLElement>('button, input, [role="group"]')
  expect(controls.length).toBeGreaterThan(0)
  controls.forEach(control => {
    expect(control, control.outerHTML.slice(0, 120)).toHaveClass('h-10', 'md:h-8')
  })
}

/** `scrollWidth` per stage (`data-collapsed`, `none` when whole) against a fixed `clientWidth` */
export function fakeRowWidths(byStage: Record<string, number>, client: number): void {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (!this.matches('.border-b.grid')) return 0
    return byStage[this.dataset.collapsed ?? 'none'] ?? 0
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.matches('.border-b.grid') ? client : 0
  })
}
