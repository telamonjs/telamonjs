import { describe, expect, it } from 'vitest'
import { cardColors, cardColorStyles } from './colors'
import type { CardColor } from './types'

describe('cardColorStyles', () => {
  it('returns the palette entry of a known color', () => {
    expect(cardColorStyles('accent', 'green')).toBe(cardColors.accent.green)
    expect(cardColorStyles('tinted', 'red')).toBe(cardColors.tinted.red)
  })

  it('falls back to blue for a color outside the palette (an untyped config) or none', () => {
    expect(cardColorStyles('accent', 'teal' as CardColor)).toBe(cardColors.accent.blue)
    expect(cardColorStyles('outlined', undefined)).toBe(cardColors.outlined.blue)
  })
})
