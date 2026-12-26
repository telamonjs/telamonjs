import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { OPEN_ROW_CLASS } from '../data/row-expand'
import { SELECTED_ROW_CLASS } from '../data/row-click'
import { STATUS_TONE_BADGE } from '../utils/color-presets'
import { GREY_ON_TINT, GREY_ON_TINT_HOVER } from '../utils/grey-on-tint'

type Rgb = [number, number, number]
const rgb = (channels: string): Rgb => {
  const [h = 0, s = 0, l = 0] = channels.split(' ').map(parseFloat)
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const at = (n: number) => {
    const k = (n + h / 30) % 12
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [at(0), at(8), at(4)]
}
const luminance = (color: Rgb) =>
  color
    .map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i]!, 0)
const contrast = (a: Rgb, b: Rgb) => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const SHEETS = { library: '../index.css', 'new app': '../../../cli/templates/app/src/styles/globals.css' }
const tokens = (sheet: string, mode: 'light' | 'dark') => {
  const css = readFileSync(join(__dirname, sheet), 'utf8')
  const block = css.split(mode === 'light' ? ':root {' : '.dark {')[1]!.split('}')[0]!
  return (name: string) => rgb(new RegExp(`--${name}: ([^;]+);`).exec(block)![1]!)
}

describe('contrast of the text', () => {
  describe.each(Object.entries(SHEETS))('tokens of the %s', (_, sheet) => {
    it.each(['light', 'dark'] as const)('%s: 4.5:1 for the pairs the components use', mode => {
      const color = tokens(sheet, mode)
      for (const [text, background] of [
        ['muted-foreground', 'background'],
        ['muted-foreground', 'muted'],
        ['destructive-foreground', 'destructive'],
        ['primary-foreground', 'primary'],
      ] as const)
        expect(contrast(color(text), color(background)), `${text} on ${background}`).toBeGreaterThanOrEqual(4.5)
    })
  })

  // `:where()` adds nothing to the specificity: a grey button or link in the row keeps its own hover color
  it('the darker grey of a row weighs one class, as the utilities it stands beside', () => {
    for (const rule of [GREY_ON_TINT, GREY_ON_TINT_HOVER])
      expect(rule.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, '')).toBe('[&_]:text-foreground/70')
  })

  // An app keeps its own tokens: where grey stands on grey, the classes do not count on them
  it('grey text on a tinted row and in a neutral badge comes from the foreground', () => {
    for (const row of [OPEN_ROW_CLASS, SELECTED_ROW_CLASS])
      expect(row).toContain('[&_:where(.text-muted-foreground)]:text-foreground/70')
    expect(STATUS_TONE_BADGE.neutral).toContain('text-foreground/70')
  })
})
