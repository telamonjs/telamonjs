import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { describe, expect, it, vi } from 'vitest'
import { TabToolbar, type FilterSelectOption } from './TabToolbar'

expect.extend(axeMatchers)
vi.unmock('../../ui/popover')
vi.unmock('../../ui/input')
vi.unmock('../../ui/button')

const STATUS: FilterSelectOption[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open', dot: 'bg-blue-500', count: 4 },
  { value: 'paid', label: 'Paid' },
  { value: 'pending', label: 'Pending' },
]
const MANY = [{ value: 'all', label: 'All' }, ...Array.from({ length: 12 }, (_, i) => ({ value: `c${i}`, label: `Client ${i}` }))]

type Props = Partial<Parameters<typeof TabToolbar.FilterSelect>[0]>

function setup({ value: initial = 'all', ...props }: Props = {}) {
  const onChange = vi.fn()
  function Harness(extra: Props) {
    const [value, setValue] = useState(initial)
    return (
      <>
        <input aria-label='Other field' />
        <TabToolbar.FilterSelect
          label='Status'
          filterKey='status'
          options={STATUS}
          value={value}
          onChange={next => {
            onChange(next)
            setValue(next)
          }}
          {...props}
          {...extra}
        />
      </>
    )
  }
  const view = render(<Harness />)
  return { user: userEvent.setup(), onChange, update: (extra: Props) => view.rerender(<Harness {...extra} />), ...view }
}

const trigger = () => screen.getByTestId('filter-select-trigger-status')
const option = (name: RegExp | string) => screen.getByRole('option', { name })

describe('TabToolbar.FilterSelect as a list', () => {
  describe('Rendering', () => {
    it('`filterIcon={false}` leaves the funnel out when there is a label, the loading icon stays', () => {
      const icons = () => [...trigger().querySelectorAll('svg')].map(svg => svg.getAttribute('data-icon'))
      const { update } = setup()
      expect(icons()).toEqual(['Filter', 'ChevronDown'])
      update({ filterIcon: false })
      expect(icons()).toEqual(['ChevronDown'])
      update({ filterIcon: false, loading: true })
      expect(icons()).toHaveLength(2)
      update({ filterIcon: false, label: undefined })
      expect(icons()).toEqual(['Filter', 'ChevronDown'])
    })

    it('names the trigger with the label and the value, and the list with the label', async () => {
      const { user } = setup({ value: 'open' })
      expect(screen.getByRole('button', { name: 'Status: Open' })).toBe(trigger())
      expect(trigger()).toHaveAttribute('aria-haspopup', 'listbox')
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      await user.click(trigger())
      const list = screen.getByRole('listbox', { name: 'Status' })
      expect(trigger()).toHaveAttribute('aria-controls', list.id)
      expect(screen.getAllByRole('option').map(o => o.getAttribute('aria-selected'))).toEqual([
        'false',
        'true',
        'false',
        'false',
      ])
    })

    it('still answers to the shared test id', async () => {
      const { user } = setup()
      expect(screen.getByTestId('toolbar-filter-select-trigger')).toHaveTextContent('Status:All')
      await user.click(screen.getByTestId('toolbar-filter-select-trigger'))
      expect(screen.getByRole('listbox')).toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it.each(['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}'])('opens with "%s" on the selected option', async key => {
      const { user } = setup({ value: 'paid' })
      trigger().focus()
      await user.keyboard(key)
      expect(option('Paid')).toHaveFocus()
    })

    it('walks with the arrows, Home and End, and picks with Enter; focus is back on the trigger', async () => {
      const { user, onChange } = setup()
      trigger().focus()
      await user.keyboard('{ArrowDown}')
      expect(option('All')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(option('All')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(option(/Open/)).toHaveFocus()
      await user.keyboard('{End}')
      expect(option('Pending')).toHaveFocus()
      await user.keyboard('{Home}{ArrowDown}{ArrowDown}{Enter}')
      expect(onChange.mock.calls).toEqual([['paid']])
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      await waitFor(() => expect(trigger()).toHaveFocus())
      expect(trigger()).toHaveAccessibleName('Status: Paid')
    })

    it('typing jumps to the option that starts like it', async () => {
      const { user } = setup()
      trigger().focus()
      await user.keyboard('{Enter}pe')
      expect(option('Pending')).toHaveFocus()
    })

    it('the same letter again goes to the next one', async () => {
      const { user } = setup()
      trigger().focus()
      await user.keyboard('{Enter}p')
      expect(option('Paid')).toHaveFocus()
      await user.keyboard('p')
      expect(option('Pending')).toHaveFocus()
    })

    it('Escape closes without choosing, focus back on the trigger', async () => {
      const { user, onChange } = setup({ value: 'open' })
      trigger().focus()
      await user.keyboard('{Enter}{ArrowDown}{Escape}')
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      await waitFor(() => expect(trigger()).toHaveFocus())
      expect(onChange).not.toHaveBeenCalled()
    })

    it('Enter on the selected option keeps it; a click still turns it off', async () => {
      const { user, onChange } = setup({ value: 'open' })
      trigger().focus()
      await user.keyboard('{Enter}{Enter}')
      expect(onChange).not.toHaveBeenCalled()
      await user.click(trigger())
      await user.click(option(/Open/))
      expect(onChange).toHaveBeenLastCalledWith('all')
    })

    it('opens on hover, and the click that follows keeps it open', async () => {
      const { user } = setup()
      await user.hover(trigger())
      expect(await screen.findByRole('listbox')).toBeInTheDocument()
      await user.click(trigger())
      expect(screen.getByRole('listbox')).toBeInTheDocument()
    })

    it('a pointer that passes over it does not take the focus of someone typing elsewhere', async () => {
      const { user } = setup()
      const field = screen.getByRole('textbox', { name: 'Other field' })
      field.focus()
      await user.hover(trigger())
      await screen.findByRole('listbox')
      expect(field).toHaveFocus()
      await user.unhover(trigger())
      await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
      expect(field).toHaveFocus()
    })
  })

  describe('With a search field', () => {
    it('starts on the selected option; a letter goes to the search, Enter takes the first match', async () => {
      const { user, onChange } = setup({ options: MANY, value: 'c3', searchable: true })
      trigger().focus()
      await user.keyboard('{Enter}')
      expect(option('Client 3')).toHaveFocus()
      await user.keyboard('11')
      const search = screen.getByRole('textbox', { name: 'Buscar opções' })
      expect(search).toHaveFocus()
      expect(search).toHaveValue('11')
      await user.keyboard('{Enter}')
      expect(onChange.mock.calls).toEqual([['c11']])
    })

    it('ArrowDown leaves the search for the list, ArrowUp on the first option goes back', async () => {
      const { user } = setup({ options: MANY, searchable: true })
      await user.click(trigger())
      const search = screen.getByRole('textbox', { name: 'Buscar opções' })
      await user.type(search, 'client')
      await user.keyboard('{ArrowDown}')
      expect(option('Client 0')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(search).toHaveFocus()
    })
  })

  describe('Edge Cases', () => {
    it('clears a value that has no option', async () => {
      const { user, onChange } = setup({ value: 'gone' })
      await user.click(trigger())
      await user.click(option('All'))
      expect(onChange.mock.calls).toEqual([['all']])
    })

    it('goes to the selected option when the options arrive with the list open', async () => {
      const { user, update } = setup({ value: 'late', loading: true })
      trigger().focus()
      await user.keyboard('{Enter}')
      expect(option('All')).toHaveFocus()
      update({ loading: false, options: [...STATUS, { value: 'late', label: 'Late' }] })
      expect(option('Late')).toHaveFocus()
    })

    it('keeps the focus in the list after a retry', async () => {
      const { user, update } = setup({ error: true, onRetry: vi.fn() })
      await user.click(trigger())
      await user.click(screen.getByTestId('filter-select-retry'))
      update({ error: false, loading: true })
      expect(option('All')).toHaveFocus()
    })

    it('a modifier shortcut is not a typed letter', async () => {
      const { user } = setup()
      trigger().focus()
      await user.keyboard('{Enter}')
      fireEvent.keyDown(document.activeElement!, { key: 'p', ctrlKey: true })
      expect(option('All')).toHaveFocus()
    })
  })

  describe('Accessibility', () => {
    it.each([
      ['a short list', { value: 'open' }],
      ['a search field', { options: MANY, searchable: true }],
      ['an error', { error: true, onRetry: () => {} }],
    ])('has no violations with %s', async (_, props) => {
      const { user, container } = setup(props)
      await user.click(trigger())
      const menu = screen.getByRole('listbox').parentElement!
      expect(await axe(menu)).toHaveNoViolations()
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
