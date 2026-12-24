import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useHoverPopover } from './use-hover-popover'

type Hook = { current: ReturnType<typeof useHoverPopover> }

/** Radix calls onOpenChange(!open) on a trigger click, right after pointerdown */
const click = (h: Hook, pointerType: string | undefined = 'mouse') =>
  act(() => {
    h.current.triggerProps.onPointerDown({ pointerType } as React.PointerEvent)
    h.current.setOpen(!h.current.open)
  })

/** A mouse hover: pointerenter (pointerType mouse), then mouseenter — no click before it */
const hover = (h: Hook) =>
  act(() => {
    h.current.triggerProps.onPointerEnter({ pointerType: 'mouse' } as React.PointerEvent)
    h.current.triggerProps.onMouseEnter()
  })

/**
 * A tap: pointerenter/pointerdown with pointerType touch, then the browser's
 * compatibility mouseenter, then the click
 */
const tap = (h: Hook) =>
  act(() => {
    h.current.triggerProps.onPointerEnter({ pointerType: 'touch' } as React.PointerEvent)
    h.current.triggerProps.onPointerDown({ pointerType: 'touch' } as React.PointerEvent)
    h.current.triggerProps.onMouseEnter()
    h.current.setOpen(!h.current.open)
  })

describe('useHoverPopover (hover + click)', () => {
  it('hover opens, the click that follows keeps it open, the next one closes', () => {
    const { result } = renderHook(() => useHoverPopover())
    hover(result)
    expect(result.current.open).toBe(true)
    click(result)
    expect(result.current.open).toBe(true)
    click(result)
    expect(result.current.open).toBe(false)
  })

  it('a mouse hover opens before any click on the trigger', () => {
    const { result } = renderHook(() => useHoverPopover())
    hover(result)
    expect(result.current.open).toBe(true)
  })

  it("a tap's compatibility mouseenter is not a hover: the tap opens, the next one closes", () => {
    const { result } = renderHook(() => useHoverPopover())
    tap(result)
    expect(result.current.open).toBe(true)
    tap(result)
    expect(result.current.open).toBe(false)
  })

  it("the compatibility mouseleave of a tap elsewhere does not close what a tap opened", () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useHoverPopover())
    tap(result)
    act(() => {
      result.current.triggerProps.onMouseLeave()
      vi.advanceTimersByTime(1000)
    })
    expect(result.current.open).toBe(true)
    vi.useRealTimers()
  })

  it('mouseenter without a pointerenter (no pointer type known) does not open', () => {
    const { result } = renderHook(() => useHoverPopover())
    act(() => result.current.triggerProps.onMouseEnter())
    expect(result.current.open).toBe(false)
  })

  it('opened by touch (no hover): click toggles', () => {
    const { result } = renderHook(() => useHoverPopover())
    click(result)
    expect(result.current.open).toBe(true)
    click(result)
    expect(result.current.open).toBe(false)
  })

  it('closing away from the trigger (Esc, outside click, selection) closes even when hover-opened', () => {
    const { result } = renderHook(() => useHoverPopover())
    hover(result)
    expect(result.current.open).toBe(true)
    act(() => result.current.setOpen(false))
    expect(result.current.open).toBe(false)
  })

  it('disabled ignores hover', () => {
    const { result } = renderHook(() => useHoverPopover({ disabled: true }))
    hover(result)
    expect(result.current.open).toBe(false)
  })
})
