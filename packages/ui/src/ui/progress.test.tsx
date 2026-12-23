import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { STATUS_TONE_DOT } from '../utils/color-presets'
import { Progress } from './progress'

expect.extend(axeMatchers)

const indicator = () => screen.getByRole('progressbar').firstElementChild

describe('Progress', () => {
  it('is primary by default', () => {
    render(<Progress value={40} aria-label='Quota' />)
    expect(indicator()).toHaveClass('bg-primary')
  })

  it.each(['neutral', 'info', 'success', 'warning', 'danger'] as const)('tone %s paints the bar like the status dot', tone => {
    render(<Progress value={40} tone={tone} aria-label='Quota' />)
    expect(indicator()).toHaveClass(STATUS_TONE_DOT[tone])
    expect(indicator()).not.toHaveClass('bg-primary')
  })

  it('indicatorClassName wins over tone', () => {
    render(<Progress value={40} tone='danger' indicatorClassName='bg-pink-500' aria-label='Quota' />)
    expect(indicator()).toHaveClass('bg-pink-500')
    expect(indicator()).not.toHaveClass('bg-red-500')
  })

  it('has no axe violations', async () => {
    const { container } = render(<Progress value={40} tone='warning' aria-label='Quota' />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
