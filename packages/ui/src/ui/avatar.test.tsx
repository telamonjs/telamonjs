/**
 * Avatar: Radix preloads every AvatarImage with `new Image()` (eager, whatever
 * `loading` says) and renders the <img> only once loaded. `loading='lazy'`
 * switches to a native lazy <img> layered over the fallback.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { Avatar, AvatarFallback, AvatarImage } from './avatar'

expect.extend(axeMatchers)

afterEach(() => vi.restoreAllMocks())

const renderAvatar = (loading?: 'lazy' | 'eager', onLoadingStatusChange?: (s: string) => void) =>
  render(
    <Avatar>
      <AvatarImage src='/a.png' alt='Ann' loading={loading} onLoadingStatusChange={onLoadingStatusChange} />
      <AvatarFallback>AN</AvatarFallback>
    </Avatar>
  )

describe('Avatar', () => {
  describe('Rendering', () => {
    it("loading='lazy' renders a native lazy <img> right away, over the fallback", () => {
      renderAvatar('lazy')
      const img = screen.getByRole('img', { name: 'Ann' })
      expect(img).toHaveAttribute('loading', 'lazy')
      expect(img).toHaveAttribute('src', '/a.png')
      expect(img).toHaveClass('absolute', 'inset-0')
      expect(screen.getByText('AN')).toBeInTheDocument()
    })

    it('default: the Radix path (no <img> until the preload finishes)', () => {
      renderAvatar()
      expect(screen.queryByRole('img')).toBeNull()
      expect(screen.getByText('AN')).toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it("loading='lazy' does not preload with new Image()", () => {
      const ImageSpy = vi.spyOn(window, 'Image')
      renderAvatar('lazy')
      expect(ImageSpy).not.toHaveBeenCalled()
    })

    it('the default path still preloads (what lazy avoids)', () => {
      const ImageSpy = vi.spyOn(window, 'Image')
      renderAvatar()
      expect(ImageSpy).toHaveBeenCalled()
    })
  })

  describe('Edge Cases', () => {
    it('a lazy image that fails is removed, leaving the fallback, and reports the status', () => {
      const onStatus = vi.fn()
      renderAvatar('lazy', onStatus)
      fireEvent.error(screen.getByRole('img'))
      expect(screen.queryByRole('img')).toBeNull()
      expect(screen.getByText('AN')).toBeInTheDocument()
      expect(onStatus).toHaveBeenCalledWith('error')
    })

    it('a lazy image reports loaded', () => {
      const onStatus = vi.fn()
      renderAvatar('lazy', onStatus)
      fireEvent.load(screen.getByRole('img'))
      expect(onStatus).toHaveBeenCalledWith('loaded')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = renderAvatar('lazy')
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
