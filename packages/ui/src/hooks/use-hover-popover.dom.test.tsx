import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { useHoverPopover } from './use-hover-popover'

vi.mock('../ui/dropdown-menu', async () => {
  return await vi.importActual<typeof import('../ui/dropdown-menu')>(
    new URL('../ui/dropdown-menu.tsx', import.meta.url).pathname
  )
})
vi.unmock('../ui/popover')

/** With the real primitives: one click on a trigger asks for the close more than once. */
function Menu({ onSelect }: { onSelect?: () => void }) {
  const { open, setOpen, triggerProps, contentProps } = useHoverPopover()
  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger {...triggerProps}>More</DropdownMenuTrigger>
      <DropdownMenuContent {...contentProps}>
        <DropdownMenuItem onSelect={onSelect}>Export</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Pop() {
  const { open, setOpen, triggerProps, contentProps } = useHoverPopover()
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger {...triggerProps}>More</PopoverTrigger>
      <PopoverContent {...contentProps}>content</PopoverContent>
    </Popover>
  )
}

const trigger = () => screen.getByText('More')
const isOpen = () => trigger().getAttribute('aria-expanded') === 'true'
/** The dismissable layer listens for outside presses only after a timeout. */
const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 20)))
const pointer = { pointerType: 'mouse', button: 0, ctrlKey: false }

async function hover() {
  fireEvent.pointerEnter(trigger(), pointer)
  fireEvent.mouseEnter(trigger())
  await settle()
}

/** A mouse click as the browser sends it: press, focus, release, click. */
async function click(el: HTMLElement = trigger()) {
  fireEvent.pointerDown(el, pointer)
  fireEvent.mouseDown(el)
  act(() => el.focus())
  fireEvent.pointerUp(el, pointer)
  fireEvent.mouseUp(el)
  fireEvent.click(el)
  await settle()
}

afterEach(cleanup)

describe.each([
  ['DropdownMenu', Menu],
  ['Popover', Pop],
])('useHoverPopover with a real %s', (_name, Component) => {
  it('hover opens, the first click keeps it open, the second closes', async () => {
    render(<Component />)
    await hover()
    expect(isOpen()).toBe(true)
    await click()
    expect(isOpen()).toBe(true)
    await click()
    expect(isOpen()).toBe(false)
  })

  it('a press outside right after that click closes', async () => {
    render(<Component />)
    await hover()
    await click()
    fireEvent.pointerDown(document.body, pointer)
    fireEvent.click(document.body)
    await settle()
    expect(isOpen()).toBe(false)
  })

  it('Esc right after that click closes', async () => {
    render(<Component />)
    await hover()
    await click()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await settle()
    expect(isOpen()).toBe(false)
  })
})

it('choosing an item right after the click runs it and closes the menu', async () => {
  const onSelect = vi.fn()
  render(<Menu onSelect={onSelect} />)
  await hover()
  await click()
  await click(screen.getByRole('menuitem', { name: 'Export' }))
  expect(onSelect).toHaveBeenCalledTimes(1)
  expect(isOpen()).toBe(false)
})
