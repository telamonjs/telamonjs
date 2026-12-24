import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CommandPalette, type CommandPaletteItem } from './CommandPalette'

vi.unmock('../ui/dialog')

const onSelect = vi.fn()
const onOpenChange = vi.fn()
const push = vi.fn()
const open = vi.spyOn(window, 'open').mockReturnValue(null)
beforeEach(() => open.mockClear())

const show = (...items: Partial<CommandPaletteItem>[]) =>
  render(
    <CommandPalette
      items={items.map((item, i) => ({ id: `${i}`, label: `Item ${i}`, type: 'navigation', ...item }))}
      open
      onOpenChange={onOpenChange}
      onSelect={onSelect}
    />
  )
const option = (name = 'Item 0') => screen.getByRole('option', { name })
const expectNewTab = (href: string) => {
  expect(open).toHaveBeenCalledExactlyOnceWith(href, '_blank', 'noopener')
  expect(push).not.toHaveBeenCalled()
  expect(onSelect).not.toHaveBeenCalled()
  expect(onOpenChange).not.toHaveBeenCalled()
}

describe('CommandPalette: open in another tab', () => {
  it.each(['Control', 'Meta'])('%s+Enter opens the selected item and leaves the palette as it is', async key => {
    show({ href: '/a', onSelect: push }, { href: '/b?tab=x', onSelect: push })
    await userEvent.keyboard(`{ArrowDown}{${key}>}{Enter}{/${key}}`)
    expectNewTab('/b?tab=x')
    expect(option('Item 1')).toHaveAttribute('aria-selected', 'true')
  })

  it.each([{ ctrlKey: true }, { metaKey: true }])('a click with %o does too', init => {
    show({ href: 'https://example.com/docs', onSelect: push })
    fireEvent.click(option(), init)
    expectNewTab('https://example.com/docs')
  })

  it('and so does a middle click', async () => {
    show({ href: '/a', onSelect: push })
    await userEvent.pointer({ keys: '[MouseMiddle]', target: option() })
    expectNewTab('/a')
  })

  it('a right click does nothing', async () => {
    show({ href: '/a', onSelect: push })
    await userEvent.pointer({ keys: '[MouseRight]', target: option() })
    expect(open).not.toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
  })

  it.each(['key', 'click', 'middle'])('an item with only onSelect runs it as with plain Enter (%s)', async how => {
    show({ onSelect: push })
    if (how === 'key') await userEvent.keyboard('{Control>}{Enter}{/Control}')
    if (how === 'click') fireEvent.click(option(), { ctrlKey: true })
    if (how === 'middle') await userEvent.pointer({ keys: '[MouseMiddle]', target: option() })
    expect(open).not.toHaveBeenCalled()
    expect(push).toHaveBeenCalledOnce()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it.each(['javascript:alert(1)', ' java\nscript:alert(1)', 'data:text/html,x', 'blob:https://example.com/x', 'http://'])(
    'never opens %j',
    async href => {
      show({ href })
      await userEvent.keyboard('{Control>}{Enter}{/Control}')
      expect(open).not.toHaveBeenCalled()
    }
  )

  it('plain Enter and a plain click still select', async () => {
    show({ href: '/a', onSelect: push })
    await userEvent.keyboard('{Enter}')
    await userEvent.click(option())
    expect(push).toHaveBeenCalledTimes(2)
    expect(open).not.toHaveBeenCalled()
  })
})

describe('CommandPalette: footer with the keys', () => {
  it.each([
    ['Win32', 'Ctrl+Enter'],
    ['MacIntel', '⌘Enter'],
  ])('on %s says what the keys do, out of the way of screen readers and phones', (platform, keys) => {
    const spy = vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)
    show({ href: '/a' })
    const footer = screen.getByTestId('command-palette-keys')
    expect([...footer.children].map(c => c.textContent)).toEqual([
      '↑↓ escolher',
      'Enter abrir',
      `${keys} abrir em outra guia`,
      'Esc fechar',
    ])
    expect(footer).toHaveAttribute('aria-hidden', 'true')
    expect(footer).toHaveClass('hidden', 'sm:flex')
    spy.mockRestore()
  })
})
