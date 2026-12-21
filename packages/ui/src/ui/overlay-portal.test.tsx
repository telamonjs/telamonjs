/**
 * Floating content (tooltip, hover card, dropdown submenu) renders in a portal
 * under document.body, so a clipping (`overflow-hidden`) or stacking (`z-20`
 * header) ancestor of the trigger cannot cut it off or cover it.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'
import { HoverCard, HoverCardContent, HoverCardTrigger } from './hover-card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from './dropdown-menu'

vi.unmock('./dropdown-menu')

const outsideClip = (content: HTMLElement) => {
  const clip = screen.getByTestId('clip')
  expect(clip.contains(content)).toBe(false)
  expect(document.body.contains(content)).toBe(true)
}

describe('floating content is portaled out of the trigger’s ancestors', () => {
  it('TooltipContent', () => {
    render(
      <div data-testid='clip' className='overflow-hidden'>
        <TooltipProvider>
          <Tooltip open>
            <TooltipTrigger>Info</TooltipTrigger>
            <TooltipContent data-testid='content'>The hint</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    )
    const content = screen.getByTestId('content')
    outsideClip(content)
    expect(content).toHaveClass('z-[110]')
  })

  it('HoverCardContent', () => {
    render(
      <div data-testid='clip' className='overflow-hidden'>
        <HoverCard open>
          <HoverCardTrigger>Card</HoverCardTrigger>
          <HoverCardContent data-testid='content'>Details</HoverCardContent>
        </HoverCard>
      </div>
    )
    outsideClip(screen.getByTestId('content'))
  })

  it('DropdownMenuSubContent leaves the parent menu (overflow-hidden)', () => {
    render(
      <DropdownMenu open>
        <DropdownMenuContent data-testid='clip'>
          <DropdownMenuSub open>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent data-testid='content'>Sub item</DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    outsideClip(screen.getByTestId('content'))
  })
})
