import { expect } from 'vitest'
import { PAGE_CHROME } from '../layouts/shell/page-chrome'

/** Every chrome band in document order: header, tab strip, toolbars */
export function chromeBands(root: ParentNode = document): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('[data-slot^="page-"]'))
}

/** One 1px bottom border per band, never a top one: stacked bands never double the line */
export function expectSingleBorder(band: HTMLElement) {
  const classes = band.className.split(/\s+/)
  expect(classes).toContain('border-b')
  for (const c of classes) expect(c).not.toMatch(/^border(-[ty])?(-\d+)?$|^border-b-(0|2|4|8)$/)
}

/** The band casts the chrome shadow and shares the stacking order */
export function expectChrome(band: HTMLElement) {
  for (const c of PAGE_CHROME.split(' ')) expect(band).toHaveClass(c)
}
