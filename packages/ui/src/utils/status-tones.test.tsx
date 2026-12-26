import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { STATUS_TONE_CARD_COLOR } from '../components/cards/colors'
import { StatusBadge } from '../components/base/StatusBadge'
import { STATUS_TONE_BADGE, STATUS_TONE_DOT } from './color-presets'
import { defineStatus } from './define-status'

vi.unmock('../ui/badge')

describe('the purple tone', () => {
  it('has its own color in every map of the tones', () => {
    expect(STATUS_TONE_DOT.purple).toBe('bg-purple-500')
    expect(STATUS_TONE_CARD_COLOR.purple).toBe('purple')
    for (const map of [STATUS_TONE_DOT, STATUS_TONE_BADGE, STATUS_TONE_CARD_COLOR])
      expect(new Set(Object.values(map)).size).toBe(6)
  })

  it('colors a badge and a status defined once', () => {
    const { container } = render(<StatusBadge tone='purple' label='In review' />)
    expect(container.querySelector('.bg-purple-100')).toHaveTextContent('In review')
    expect(
      defineStatus({ field: 'status', labels: { review: 'In review' }, tones: { review: 'purple' } }).toneOf('review')
    ).toBe('purple')
  })
})
