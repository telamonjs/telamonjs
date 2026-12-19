import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, renderHook, screen, fireEvent } from '@testing-library/react'
import { useUrlState } from './use-url-state'
import { useUrlSync } from './useUrlSync'
import { TabToolbar } from '../components/toolbar/TabToolbar'

const nav = vi.hoisted(() => ({
  search: new URLSearchParams(),
  replace: vi.fn(),
  push: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push, refresh: vi.fn() }),
  usePathname: () => '/admin/map',
  useSearchParams: () => nav.search,
}))

const layer = { parse: (v: string) => (['traffic', 'satellite'].includes(v) ? v : null), default: 'traffic' }

beforeEach(() => {
  nav.search = new URLSearchParams()
  nav.replace.mockClear()
  nav.push.mockClear()
})

describe('useUrlState', () => {
  describe('State Management', () => {
    it('reads the param; absent or invalid is the default', () => {
      expect(renderHook(() => useUrlState('layer', layer)).result.current[0]).toBe('traffic')
      nav.search = new URLSearchParams('layer=satellite')
      expect(renderHook(() => useUrlState('layer', layer)).result.current[0]).toBe('satellite')
      nav.search = new URLSearchParams('layer=bogus')
      expect(renderHook(() => useUrlState('layer', layer)).result.current[0]).toBe('traffic')
      nav.search = new URLSearchParams('n=x')
      const throwing = { parse: () => { throw new Error('bad') }, default: 5 }
      expect(renderHook(() => useUrlState('n', throwing)).result.current[0]).toBe(5)
    })

    it('writes with replace by default, and leaves the default out of the URL', () => {
      nav.search = new URLSearchParams('layer=satellite&zoom=4')
      const { result } = renderHook(() => useUrlState('layer', layer))
      act(() => result.current[1]('traffic'))
      expect(nav.replace).toHaveBeenLastCalledWith('/admin/map?zoom=4', { scroll: false })
    })

    it("history: 'push' adds a history entry; serialize and an updater work", () => {
      const { result } = renderHook(() =>
        useUrlState('zoom', { parse: Number, serialize: (n: number) => n.toFixed(0), default: 1, history: 'push' })
      )
      act(() => result.current[1](n => n + 2))
      expect(nav.push).toHaveBeenLastCalledWith('/admin/map?zoom=3', { scroll: false })
    })
  })

  describe('Edge Cases', () => {
    it('two setters in the same tick compose instead of overwriting each other', () => {
      const { result } = renderHook(() => ({
        layer: useUrlState('layer', layer),
        sync: useUrlSync(),
      }))
      act(() => {
        result.current.layer[1]('satellite')
        result.current.sync.setParam('zoom', 4, { replace: true })
      })
      expect(nav.replace).toHaveBeenLastCalledWith('/admin/map?layer=satellite&zoom=4', { scroll: false })
    })
  })
})

describe('TabToolbar.Search urlParam', () => {
  it('starts from the URL and writes the typed text with replace after the debounce', () => {
    vi.useFakeTimers()
    nav.search = new URLSearchParams('q=old&page=2')
    render(<TabToolbar.Search placeholder='Search' urlParam='q' debounceMs={200} />)
    const input = screen.getByPlaceholderText('Search')
    expect(input).toHaveValue('old')
    fireEvent.change(input, { target: { value: 'truck' } })
    expect(nav.replace).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(200))
    expect(nav.replace).toHaveBeenLastCalledWith('/admin/map?q=truck&page=2', { scroll: false })
    fireEvent.change(input, { target: { value: '' } })
    act(() => vi.advanceTimersByTime(200))
    expect(nav.replace).toHaveBeenLastCalledWith('/admin/map?page=2', { scroll: false })
    vi.useRealTimers()
  })

  it('keeps the controlled mode', () => {
    const onChange = vi.fn()
    render(<TabToolbar.Search placeholder='Search' value='' onChange={onChange} />)
    fireEvent.change(screen.getByPlaceholderText('Search'), { target: { value: 'a' } })
    expect(onChange).toHaveBeenCalledWith('a')
  })
})
