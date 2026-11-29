import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { DialogHeaderContent } from './DialogHeaderContent'
import type { DialogHeaderConfig } from '../../types/dialog-header'

expect.extend(axeMatchers)

type U = { name: string }
const base: DialogHeaderConfig<U> = { icon: 'User', iconColor: 'blue', title: 'T' }

describe('DialogHeaderContent actions', () => {
  describe('Rendering', () => {
    it('renders a ReactNode in the header', () => {
      render(
        <DialogHeaderContent<U>
          item={{ name: 'Ana' }}
          mode='view'
          config={{ ...base, actions: <button type='button'>Help</button> }}
        />
      )
      expect(screen.getByRole('button', { name: 'Help' })).toBeInTheDocument()
    })

    it('the function form receives the item, or null in a create dialog', () => {
      const actions = vi.fn((u: U | null) => <span>{u ? `help ${u.name}` : 'help new'}</span>)
      const { rerender } = render(
        <DialogHeaderContent<U> item={{ name: 'Ana' }} mode='edit' config={{ ...base, actions }} />
      )
      expect(screen.getByText('help Ana')).toBeInTheDocument()
      rerender(<DialogHeaderContent<U> item={null} mode='create' config={{ ...base, actions }} />)
      expect(screen.getByText('help new')).toBeInTheDocument()
    })

    it('renders no actions container without actions', () => {
      const { container } = render(<DialogHeaderContent<U> item={{ name: 'Ana' }} mode='view' config={base} />)
      expect(container.querySelector('[data-slot="dialog-header-actions"]')).toBeNull()
    })
  })

  describe('Interactions', () => {
    it('an action button is clickable', async () => {
      const onClick = vi.fn()
      render(
        <DialogHeaderContent<U>
          item={{ name: 'Ana' }}
          mode='view'
          config={{
            ...base,
            actions: (
              <button type='button' onClick={onClick}>
                Help
              </button>
            ),
          }}
        />
      )
      await userEvent.click(screen.getByRole('button', { name: 'Help' }))
      expect(onClick).toHaveBeenCalledOnce()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = render(
        <DialogHeaderContent<U>
          item={{ name: 'Ana' }}
          mode='view'
          config={{ ...base, actions: <button type='button'>Help</button> }}
        />
      )
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
