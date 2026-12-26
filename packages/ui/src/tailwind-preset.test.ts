import postcss from 'postcss'
import tailwindcss, { type Config } from 'tailwindcss'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain JS file, shipped as it is
import preset from '../tailwind-preset.js'

const compile = async (classes: string, config: Partial<Config> = { presets: [preset as Config] }) =>
  (await postcss([tailwindcss({ ...config, content: [{ raw: classes }] })]).process('@tailwind utilities', { from: undefined })).css

describe('the sidebar colours', () => {
  it('follow the theme in an app that sets no `--sidebar-*`, with an opacity too', async () => {
    const css = await compile('bg-sidebar bg-sidebar-accent/30')
    expect(css).toContain('var(--sidebar-background,var(--background))')
    expect(css).toMatch(/hsl\(var\(--sidebar-accent,var\(--accent\)\) \/ 0?\.3\)/)
  })

  // The phone drawer has both: the second covers it, the first when the app's Tailwind has no `sidebar`
  it('`bg-sidebar` comes after `bg-background`', async () => {
    const css = await compile('bg-sidebar bg-background')
    expect(css.indexOf('.bg-background')).toBeGreaterThan(-1)
    expect(css.indexOf('.bg-sidebar')).toBeGreaterThan(css.indexOf('.bg-background'))
  })
})
