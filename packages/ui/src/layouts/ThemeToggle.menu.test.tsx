/**
 * ThemeToggle `mode='menu'`: Light / Dark / System, against the REAL Radix
 * DropdownMenu and Button.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'next-themes'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { ThemeToggle } from './ThemeToggle'

expect.extend(axeMatchers)

vi.unmock('../ui/button')
vi.unmock('@radix-ui/react-slot')
// dropdown-menu is swapped by a resolve.alias in vitest.config.ts; point the
// specifier back at the real module through an absolute path.
vi.mock('../ui/dropdown-menu', async () => {
  return await vi.importActual<typeof import('../ui/dropdown-menu')>(
    new URL('../ui/dropdown-menu.tsx', import.meta.url).pathname
  )
})

function renderMenu(defaultTheme = 'light') {
  const user = userEvent.setup()
  const utils = render(
    <ThemeProvider attribute='class' defaultTheme={defaultTheme} enableSystem>
      <ThemeToggle mode='menu' />
    </ThemeProvider>
  )
  const open = () => user.click(screen.getByRole('button', { name: 'Alternar tema' }))
  return { ...utils, user, open }
}

const html = () => document.documentElement

describe('ThemeToggle (menu)', () => {
  beforeEach(() => {
    localStorage.clear()
    html().className = ''
  })

  describe('Rendering', () => {
    it('opens a menu with Light / Dark / System, the current theme checked', async () => {
      const { open } = renderMenu('light')
      await open()
      const items = screen.getAllByRole('menuitemradio')
      expect(items.map(i => i.textContent)).toEqual(['Claro', 'Escuro', 'Sistema'])
      expect(items[0]).toHaveAttribute('aria-checked', 'true')
    })
  })

  describe('Interactions', () => {
    it('picks dark, then system (next-themes setTheme), persisting the choice', async () => {
      const { open, user } = renderMenu('light')
      await open()
      await user.click(screen.getByRole('menuitemradio', { name: 'Escuro' }))
      expect(html()).toHaveClass('dark')
      expect(localStorage.getItem('theme')).toBe('dark')

      await open()
      await user.click(screen.getByRole('menuitemradio', { name: 'Sistema' }))
      expect(localStorage.getItem('theme')).toBe('system')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations (closed and open)', async () => {
      const { container, open } = renderMenu()
      expect(await axe(container)).toHaveNoViolations()
      await open()
      expect(await axe(screen.getByRole('menu'))).toHaveNoViolations()
    })
  })
})
