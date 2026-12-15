import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { Dialog, DialogContent, DialogTitle } from './dialog'
import { Sheet, SheetContent, SheetTitle } from './sheet'

// setup's ui-mocks replace these globally; this file tests the real ones.
vi.unmock('./popover')
vi.unmock('./dialog')

const pop = (modal?: boolean) => (
  <Popover open modal={modal}>
    <PopoverTrigger>t</PopoverTrigger>
    <PopoverContent data-testid='pc'>content</PopoverContent>
  </Popover>
)

// A modal popover hides everything but itself from assistive tech (aria-hidden),
// the Dialog it sits in included — the observable sign that it went modal.
const dialogHidden = () =>
  (document.querySelector('[role="dialog"]') as HTMLElement).getAttribute('aria-hidden') === 'true'

// jsdom drops plain objects passed as `touches` on TouchEvent init, and
// react-remove-scroll reads `touches[0].clientX` in its document listener.
// A drag needs movement: a touchmove at the touchstart position is never cancelled.
const touch = (type: string, clientY: number) => {
  const ev = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(ev, 'touches', { value: [{ clientX: 0, clientY }] })
  Object.defineProperty(ev, 'changedTouches', { value: [{ clientX: 0, clientY }] })
  return ev
}

const inDialog = (node: React.ReactNode) =>
  render(
    <Dialog open>
      <DialogContent>
        <DialogTitle>T</DialogTitle>
        {node}
      </DialogContent>
    </Dialog>
  )

describe('Popover inside modals', () => {
  it('outside a modal it is non-modal and portalled to body', () => {
    render(pop())
    expect(document.body.style.pointerEvents).not.toBe('none')
    expect(screen.getByTestId('pc').parentElement?.parentElement).toBe(document.body)
  })

  // Modal popovers inside a Dialog/Sheet left body{pointer-events:none} behind on
  // touch devices: the page stopped responding with nothing visible open.
  it('inside a Dialog it stays non-modal, portalled to body (not clipped)', () => {
    inDialog(pop())
    expect(dialogHidden()).toBe(false)
    expect(document.querySelector('[role="dialog"]')).not.toContainElement(screen.getByTestId('pc'))
  })

  it('inside a Sheet it stays non-modal', () => {
    render(
      <Sheet open>
        <SheetContent side='bottom'>
          <SheetTitle>T</SheetTitle>
          {pop()}
        </SheetContent>
      </Sheet>
    )
    expect(dialogHidden()).toBe(false)
  })

  it('an explicit modal prop still wins inside a Dialog', () => {
    inDialog(pop(true))
    expect(dialogHidden()).toBe(true)
  })

  // The Dialog's scroll lock (react-remove-scroll, on document) cancels wheel and
  // touchmove on body-portalled content: the content stops them first, so the
  // list scrolls by mouse and by touch.
  it('wheel and touch scrolling inside the content reach the list, not the Dialog lock', () => {
    inDialog(pop())
    const el = screen.getByTestId('pc')
    expect(fireEvent.wheel(el, { deltaY: 10 })).toBe(true)
    expect(fireEvent(el, touch('touchstart', 5))).toBe(true)
    expect(fireEvent(el, touch('touchmove', 40))).toBe(true)
  })
})
