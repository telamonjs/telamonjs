import { render } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { describe, expect, it } from 'vitest'
import { ScrollArea } from './scroll-area'

expect.extend(axeMatchers)

const viewportOf = (container: HTMLElement) =>
  container.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement

describe('ScrollArea', () => {
  describe('Rendering', () => {
    it('renders its children inside the viewport', () => {
      const { getByText, container } = render(
        <ScrollArea className='h-64'>
          <p>content</p>
        </ScrollArea>
      )
      expect(viewportOf(container)).toContainElement(getByText('content'))
    })
  })

  describe('Edge Cases', () => {
    it('keeps the table layout by default (content may scroll sideways)', () => {
      const { container } = render(<ScrollArea>x</ScrollArea>)
      expect(viewportOf(container).className).not.toContain('[&>div]:!block')
    })

    it('orientation="vertical" lets items truncate: the content box is a block with min-width 0', () => {
      const { container } = render(
        <ScrollArea orientation='vertical'>
          <ul>
            <li className='truncate'>a very long line</li>
          </ul>
        </ScrollArea>
      )
      const viewport = viewportOf(container)
      expect(viewport.className).toContain('[&>div]:!block')
      expect(viewport.className).toContain('[&>div]:!min-w-0')
    })

    it('does not pass orientation down to the Radix root as an unknown attribute', () => {
      const { container } = render(<ScrollArea orientation='vertical'>x</ScrollArea>)
      expect(container.firstElementChild?.getAttribute('orientation')).toBeNull()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = render(
        <ScrollArea orientation='vertical' className='h-32'>
          <ul>
            <li>one</li>
            <li>two</li>
          </ul>
        </ScrollArea>
      )
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
