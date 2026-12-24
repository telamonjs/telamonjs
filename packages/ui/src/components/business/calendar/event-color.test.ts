import { describe, it, expect } from 'vitest'
import { TEXT_SHARE, TINT_SHARE, eventColor } from './event-color'

type Rgb = [number, number, number]
const mix = (a: Rgb, b: Rgb, share: number) => a.map((v, i) => v * share + b[i]! * (1 - share)) as Rgb
const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe('eventColor', () => {
  it('named colors take classes with a dark variant, no style', () => {
    for (const name of ['blue', 'green', 'gray', 'orange', 'red', 'yellow', 'purple']) {
      const { className, style } = eventColor(name)
      expect(className).toMatch(/\bbg-\w+-100 text-\w+-800 .*dark:bg-\w+-[89]00 .*dark:text-\w+-100/)
      expect(style).toBeUndefined()
    }
  })

  it('any other CSS color is mixed with the theme, whatever its notation', () => {
    for (const color of ['#3b82f6', '#38f', 'rgb(0 0 0 / 50%)', 'var(--brand)', 'teal']) {
      const { style } = eventColor(color)
      expect(style?.backgroundColor).toBe(`color-mix(in srgb, ${color} ${TINT_SHARE}%, hsl(var(--background)))`)
      expect(style?.color).toBe(`color-mix(in srgb, ${color} ${TEXT_SHARE}%, hsl(var(--foreground)))`)
    }
  })

  it('without a color it is the primary one', () => {
    expect(eventColor(undefined)).toEqual({ className: 'bg-primary/20 text-primary' })
  })

  it('the text is readable (AA) on the tint of any color, in the light and the dark theme', () => {
    const light: [Rgb, Rgb] = [[255, 255, 255], [2, 8, 23]]
    const dark: [Rgb, Rgb] = [[2, 8, 23], [248, 250, 252]]
    let worst = Infinity
    for (const [background, foreground] of [light, dark]) {
      for (let r = 0; r <= 255; r += 51) {
        for (let g = 0; g <= 255; g += 51) {
          for (let b = 0; b <= 255; b += 51) {
            const color: Rgb = [r, g, b]
            const pair = contrast(mix(color, foreground, TEXT_SHARE / 100), mix(color, background, TINT_SHARE / 100))
            worst = Math.min(worst, pair)
          }
        }
      }
    }
    expect(worst).toBeGreaterThanOrEqual(4.5)
  })
})
