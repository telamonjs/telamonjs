/**
 * SortableList against the real Button primitive. Pointer drags go through
 * dnd-kit and are not reproduced in jsdom; the keyboard, the move helpers and
 * the optimistic order are.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../test/intl'
import { SortableList, type SortableListProps } from './SortableList'

expect.extend(axeMatchers)

vi.unmock('../ui/button')

const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }))

type Step = { id: string; name: string }
const steps: Step[] = [
  { id: 's1', name: 'Call' },
  { id: 's2', name: 'Email' },
  { id: 's3', name: 'Visit' },
]

const wrapper = withAppMessages({})

function setup(props: Partial<SortableListProps<Step>> = {}) {
  const onReorder = vi.fn((_ids: string[]) => Promise.resolve())
  const base: SortableListProps<Step> = {
    items: steps,
    getId: s => s.id,
    getLabel: s => s.name,
    onReorder,
    label: 'Cadence steps',
    renderItem: (s, { handle }) => (
      <div>
        {handle}
        <span>{s.name}</span>
      </div>
    ),
  }
  const utils = render(<SortableList {...base} {...props} />, { wrapper })
  const rerender = (next: Partial<SortableListProps<Step>>) =>
    utils.rerender(<SortableList {...base} {...props} {...next} />)
  return { ...utils, rerender, onReorder: (props.onReorder as typeof onReorder | undefined) ?? onReorder }
}

const names = () => screen.getAllByRole('listitem').map(li => li.textContent)
const handle = (name: string) => screen.getByRole('button', { name: `Move ${name}` })
const flush = () => act(async () => {})
const key = async (name: string, k: string) => {
  await act(async () => {
    fireEvent.keyDown(handle(name), { key: k })
  })
}

beforeEach(() => toastError.mockClear())

describe('SortableList', () => {
  describe('Rendering', () => {
    it('renders the items in order, each with a named drag handle, in a named list', () => {
      setup()
      expect(screen.getByRole('list', { name: 'Cadence steps' })).toBeInTheDocument()
      expect(names()).toEqual(['Call', 'Email', 'Visit'])
      expect(handle('Email')).toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('ArrowDown on a handle moves the item one place down and saves the new order', async () => {
      const { onReorder } = setup()
      await key('Call', 'ArrowDown')
      expect(names()).toEqual(['Email', 'Call', 'Visit'])
      expect(onReorder).toHaveBeenCalledWith(['s2', 's1', 's3'])
    })

    it('ArrowUp moves it up; the focus stays on its handle', async () => {
      setup()
      handle('Visit').focus()
      await key('Visit', 'ArrowUp')
      expect(names()).toEqual(['Call', 'Visit', 'Email'])
      expect(handle('Visit')).toHaveFocus()
    })

    it('a move past either end does nothing', async () => {
      const { onReorder } = setup()
      await key('Call', 'ArrowUp')
      await key('Visit', 'ArrowDown')
      expect(onReorder).not.toHaveBeenCalled()
      expect(names()).toEqual(['Call', 'Email', 'Visit'])
    })

    it('renderItem gets moveUp and moveDown, for buttons of its own', async () => {
      const { onReorder } = setup({
        renderItem: (s, { moveUp, moveDown, isFirst, isLast }) => (
          <div>
            <span>{s.name}</span>
            <button type='button' disabled={isFirst} onClick={moveUp}>
              up {s.name}
            </button>
            <button type='button' disabled={isLast} onClick={moveDown}>
              down {s.name}
            </button>
          </div>
        ),
      })
      expect(screen.getByRole('button', { name: 'up Call' })).toBeDisabled()
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'down Email' }))
      })
      expect(onReorder).toHaveBeenCalledWith(['s1', 's3', 's2'])
    })
  })

  describe('State Management', () => {
    it('a rejected save puts the server order back and shows the error', async () => {
      setup({ onReorder: vi.fn(() => Promise.reject(new Error('No permission'))) })
      await key('Call', 'ArrowDown')
      await flush()
      expect(names()).toEqual(['Call', 'Email', 'Visit'])
      expect(toastError).toHaveBeenCalledWith('No permission')
    })

    it('new items from the parent replace the local order', async () => {
      const { rerender } = setup()
      await key('Call', 'ArrowDown')
      rerender({ items: [steps[2], steps[0], steps[1]] })
      expect(names()).toEqual(['Visit', 'Call', 'Email'])
    })
  })

  describe('Edge Cases', () => {
    it('disabled: the handles do not move anything and say why', async () => {
      const { onReorder } = setup({ disabled: 'Clear the search to reorder' })
      expect(handle('Call')).toHaveAttribute('aria-disabled', 'true')
      expect(handle('Call')).toHaveAttribute('title', 'Clear the search to reorder')
      await key('Call', 'ArrowDown')
      expect(onReorder).not.toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it('announces each keyboard move with the new position', async () => {
      setup()
      await key('Call', 'ArrowDown')
      // dnd-kit keeps a live region of its own for pointer drags
      const live = screen.getAllByRole('status').map(s => s.textContent)
      expect(live).toContain('Call: position 2 of 3')
    })

    it('has no axe violations', async () => {
      const { container } = setup()
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
