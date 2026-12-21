/**
 * TriageQueue against the REAL Button and Dialog primitives.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { TriageQueue, type TriageAction, type TriageQueueProps } from './TriageQueue'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/dialog')

const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }))

type Receipt = { id: string; vendor: string }

const receipts: Receipt[] = [
  { id: 'r1', vendor: 'Taxi' },
  { id: 'r2', vendor: 'Hotel' },
  { id: 'r3', vendor: 'Lunch' },
]

function deferred() {
  let resolve!: () => void
  let reject!: (e: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const wrapper = withAppMessages({})

function setup(props: Partial<TriageQueueProps<Receipt>> = {}) {
  const approve = vi.fn((_r: Receipt) => Promise.resolve())
  const unapprove = vi.fn((_r: Receipt) => Promise.resolve())
  const reject = vi.fn((_r: Receipt) => Promise.resolve())
  const actions: TriageAction<Receipt>[] = [
    { id: 'approve', label: 'Approve', key: 'a', tone: 'success', onAct: approve, undo: unapprove },
    { id: 'reject', label: 'Reject', key: 'r', tone: 'danger', onAct: reject },
  ]
  const base: TriageQueueProps<Receipt> = {
    items: receipts,
    getId: r => r.id,
    renderItem: r => <p>Receipt {r.vendor}</p>,
    renderListItem: r => <span>{r.vendor}</span>,
    actions,
  }
  const utils = render(<TriageQueue {...base} {...props} />, { wrapper })
  const root = screen.getByRole('region', { name: 'Triage queue' })
  root.focus()
  const rerender = (next: Partial<TriageQueueProps<Receipt>>) =>
    utils.rerender(<TriageQueue {...base} {...props} {...next} />)
  return { ...utils, rerender, root, approve, unapprove, reject }
}

const press = async (key: string, init: Partial<KeyboardEventInit> = {}) => {
  await act(async () => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key, ...init })
  })
}
const flush = () => act(async () => {})
const focused = (vendor: string) => expect(screen.getByText(`Receipt ${vendor}`)).toBeInTheDocument()
const counter = () => screen.getByTestId('triage-counter').textContent
const rows = () => within(screen.getByRole('list', { name: 'Queue items' })).getAllByRole('button').map(b => b.textContent)
const live = () => screen.getByRole('status').textContent

beforeEach(() => toastError.mockClear())

describe('TriageQueue', () => {
  describe('Rendering', () => {
    it('renders the focused item, the counter and the side list', () => {
      setup()
      focused('Taxi')
      expect(counter()).toBe('1 of 3')
      expect(rows()).toEqual(['Taxi', 'Hotel', 'Lunch'])
      expect(screen.getByRole('button', { name: 'Taxi' })).toHaveAttribute('aria-current', 'true')
      expect(screen.getByRole('button', { name: 'Hotel' })).not.toHaveAttribute('aria-current')
    })

    it('renders every action as a button with its shortcut', () => {
      setup()
      const approve = screen.getByRole('button', { name: 'Approve' })
      expect(approve).toHaveAttribute('aria-keyshortcuts', 'A')
      expect(approve).toHaveAttribute('title', 'Approve (A)')
      expect(screen.getByRole('button', { name: 'Reject' })).toHaveAttribute('aria-keyshortcuts', 'R')
    })

    it('has no side list without renderListItem', () => {
      setup({ renderListItem: undefined })
      expect(screen.queryByRole('list')).not.toBeInTheDocument()
    })

    it('fill: the queue takes its parent height and the focused item the rest of it, each side scrolling', () => {
      const { root } = setup({ fill: true })
      expect(root).toHaveClass('h-full', 'min-h-0')
      const card = screen.getByText('Receipt Taxi').parentElement!
      expect(card).toHaveClass('flex', 'flex-col', 'flex-1', 'min-h-0', 'overflow-auto')
      expect(card.parentElement).toHaveClass('min-h-0')
      expect(screen.getByRole('list', { name: 'Queue items' })).toHaveClass('min-h-0', 'overflow-y-auto')
    })

    it('without fill the focused item keeps the height of its content', () => {
      const { root } = setup()
      expect(root).not.toHaveClass('h-full')
      expect(screen.getByText('Receipt Taxi').parentElement).not.toHaveClass('flex-1')
    })
  })

  describe('Interactions', () => {
    it('J/K and the arrows move the focus, clamped at the ends', async () => {
      setup()
      await press('j')
      focused('Hotel')
      expect(counter()).toBe('2 of 3')
      await press('ArrowDown')
      await press('ArrowDown')
      focused('Lunch')
      await press('k')
      focused('Hotel')
      await press('ArrowUp')
      await press('ArrowUp')
      focused('Taxi')
      expect(counter()).toBe('1 of 3')
    })

    it("an action's key acts on the focused item and moves to the next", async () => {
      const { approve } = setup()
      await press('a')
      expect(approve).toHaveBeenCalledWith(receipts[0])
      focused('Hotel')
      expect(counter()).toBe('1 of 2')
      expect(rows()).toEqual(['Hotel', 'Lunch'])
    })

    it('acting on the last item moves to the previous one', async () => {
      const { reject } = setup()
      await press('j')
      await press('j')
      await press('r')
      expect(reject).toHaveBeenCalledWith(receipts[2])
      focused('Hotel')
      expect(counter()).toBe('2 of 2')
    })

    it('a button click acts and returns the focus to the queue', async () => {
      const { approve, root } = setup()
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
      })
      expect(approve).toHaveBeenCalledWith(receipts[0])
      focused('Hotel')
      expect(document.activeElement).toBe(root)
    })

    it('a click on a row of the side list focuses that item', async () => {
      setup()
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Lunch' }))
      })
      focused('Lunch')
      expect(counter()).toBe('3 of 3')
    })

    it('? toggles the shortcuts help', async () => {
      setup()
      await press('?', { shiftKey: true })
      const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' })
      expect(within(dialog).getByText('Approve')).toBeInTheDocument()
      expect(within(dialog).getByText('Next item')).toBeInTheDocument()
      expect(within(dialog).getByText('Undo the last decision')).toBeInTheDocument()
      await press('?', { shiftKey: true })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('action keys still work after the shortcuts help is closed with Escape', async () => {
      const { reject } = setup()
      await press('?', { shiftKey: true })
      expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
      await press('Escape')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      // Radix moves the focus on close in a timeout
      await act(() => new Promise(r => setTimeout(r, 0)))
      expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Triage queue' }))
      await press('j')
      await press('r')
      expect(reject).toHaveBeenCalledTimes(1)
    })

    it('ignores keys while typing in a field', async () => {
      const { approve } = setup({ renderItem: r => <input aria-label={`Note for ${r.vendor}`} /> })
      screen.getByRole('textbox', { name: 'Note for Taxi' }).focus()
      await press('a')
      await press('j')
      expect(approve).not.toHaveBeenCalled()
      expect(counter()).toBe('1 of 3')
    })

    it('ignores keys with other modifiers', async () => {
      const { approve } = setup()
      await press('a', { ctrlKey: true })
      await press('a', { metaKey: true })
      await press('a', { altKey: true })
      await press('A', { shiftKey: true })
      await press('j', { altKey: true })
      expect(approve).not.toHaveBeenCalled()
      expect(counter()).toBe('1 of 3')
    })
  })

  describe('State Management', () => {
    it('a rejected onAct puts the item back in its place, focuses it and toasts', async () => {
      const d = deferred()
      const approve = vi.fn(() => d.promise)
      setup({ actions: [{ id: 'approve', label: 'Approve', key: 'a', onAct: approve }] })
      await press('j')
      await press('a')
      expect(rows()).toEqual(['Taxi', 'Lunch'])
      await act(async () => d.reject(new Error('Receipt is locked')))
      expect(rows()).toEqual(['Taxi', 'Hotel', 'Lunch'])
      focused('Hotel')
      expect(counter()).toBe('2 of 3')
      expect(toastError).toHaveBeenCalledWith('Receipt is locked')
    })

    it('toasts a localized fallback when the rejection carries no message', async () => {
      setup({ actions: [{ id: 'approve', label: 'Approve', key: 'a', onAct: () => Promise.reject(new Error('')) }] })
      await press('a')
      await flush()
      expect(toastError).toHaveBeenCalledWith('Could not complete the action')
    })

    it('Z undoes the last action and puts the item back where it was', async () => {
      const { unapprove } = setup()
      await press('j')
      await press('a')
      expect(rows()).toEqual(['Taxi', 'Lunch'])
      await press('z')
      expect(unapprove).toHaveBeenCalledWith(receipts[1])
      expect(rows()).toEqual(['Taxi', 'Hotel', 'Lunch'])
      focused('Hotel')
      expect(counter()).toBe('2 of 3')
    })

    it('Ctrl+Z, Cmd+Z and the Undo button undo too, last action first', async () => {
      const { unapprove } = setup()
      await press('a')
      await press('a')
      await press('a')
      await press('z', { ctrlKey: true })
      expect(unapprove).toHaveBeenLastCalledWith(receipts[2])
      await press('Z', { metaKey: true, shiftKey: false })
      expect(unapprove).toHaveBeenLastCalledWith(receipts[1])
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
      })
      expect(unapprove).toHaveBeenLastCalledWith(receipts[0])
      expect(rows()).toEqual(['Taxi', 'Hotel', 'Lunch'])
    })

    it('an action without undo cannot be undone', async () => {
      setup()
      await press('r')
      await press('z')
      expect(rows()).toEqual(['Hotel', 'Lunch'])
      expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    })

    it('a rejected undo toasts and keeps the item out', async () => {
      const { unapprove } = setup()
      unapprove.mockImplementation(() => Promise.reject(new Error('Too late')))
      await press('a')
      await press('z')
      await flush()
      expect(toastError).toHaveBeenCalledWith('Too late')
      expect(rows()).toEqual(['Hotel', 'Lunch'])
      focused('Hotel')
    })

    it('does not act twice on an item whose onAct is in flight', async () => {
      const d = deferred()
      const approve = vi.fn(() => d.promise)
      setup({ actions: [{ id: 'approve', label: 'Approve', key: 'a', onAct: approve }] })
      const button = screen.getByRole('button', { name: 'Approve' })
      await act(async () => {
        button.click()
        button.click()
      })
      expect(approve).toHaveBeenCalledTimes(1)
      await act(async () => d.resolve())
    })

    it('does not act on an item while its undo is in flight', async () => {
      const d = deferred()
      const { approve, unapprove } = setup()
      unapprove.mockImplementation(() => d.promise)
      await press('a')
      await press('z')
      focused('Taxi')
      expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
      await press('a')
      expect(approve).toHaveBeenCalledTimes(1)
      await act(async () => d.resolve())
      await press('a')
      expect(approve).toHaveBeenCalledTimes(2)
    })

    it('reconciles a refetch: pending items stay hidden, missing ids drop, new ids show', async () => {
      const d = deferred()
      const approve = vi.fn(() => d.promise)
      const { rerender } = setup({ actions: [{ id: 'approve', label: 'Approve', key: 'a', onAct: approve }] })
      await press('a') // r1 in flight
      const r4 = { id: 'r4', vendor: 'Train' }
      rerender({ items: [receipts[0], receipts[2], r4] }) // r2 resolved elsewhere, r4 arrived
      expect(rows()).toEqual(['Lunch', 'Train'])
      await act(async () => d.resolve())
      // resolved but the refetch still lists it: stays hidden until the next refetch drops it
      expect(rows()).toEqual(['Lunch', 'Train'])
      rerender({ items: [receipts[2], r4] })
      expect(rows()).toEqual(['Lunch', 'Train'])
    })

    it('undo brings an item back even after the refetch dropped it', async () => {
      const { rerender } = setup()
      await press('j')
      await press('a')
      rerender({ items: [receipts[0], receipts[2]] })
      await press('z')
      expect(rows()).toEqual(['Taxi', 'Hotel', 'Lunch'])
      focused('Hotel')
      rerender({ items: receipts }) // the refetch after undo lists it again: no duplicate
      expect(rows()).toEqual(['Taxi', 'Hotel', 'Lunch'])
    })
  })

  describe('Edge Cases', () => {
    it('shows the default empty state when there are no items', () => {
      setup({ items: [] })
      expect(screen.getByText('All caught up')).toBeInTheDocument()
      expect(screen.queryByTestId('triage-counter')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    })

    it('shows the custom empty node once every item is resolved', async () => {
      setup({ items: [receipts[0]], empty: <p>No receipts to review</p> })
      await press('a')
      expect(screen.getByText('No receipts to review')).toBeInTheDocument()
    })

    it('keys still work once empty, so the last decision can be undone', async () => {
      const { root } = setup({ items: [receipts[0]] })
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
      })
      expect(document.activeElement).toBe(root)
      await press('z')
      focused('Taxi')
    })
  })

  describe('autoFocus', () => {
    const base = (items: Receipt[], autoFocus?: boolean) => (
      <TriageQueue
        items={items}
        getId={r => r.id}
        renderItem={r => <p>Receipt {r.vendor}</p>}
        actions={[{ id: 'approve', label: 'Approve', key: 'a', onAct: () => Promise.resolve() }]}
        autoFocus={autoFocus}
      />
    )

    it('focuses the queue when its first items arrive, so the keys work at once', () => {
      const { rerender } = render(base([], true), { wrapper })
      const root = screen.getByRole('region', { name: 'Triage queue' })
      expect(document.activeElement).not.toBe(root)
      rerender(base(receipts, true))
      expect(document.activeElement).toBe(root)
    })

    it('never takes the focus from a field the user is typing in, and is off by default', () => {
      const input = document.createElement('input')
      document.body.appendChild(input)
      input.focus()
      render(base(receipts, true), { wrapper })
      expect(document.activeElement).toBe(input)
      input.remove()
      render(base(receipts), { wrapper })
      expect(document.activeElement).toBe(document.body)
    })
  })

  describe('Accessibility', () => {
    it('announces the action and the next item, never arbitrary nodes', async () => {
      setup()
      await press('a')
      expect(live()).toBe('Approve: r1. Item 1 of 2.')
      await press('j')
      await press('a')
      expect(live()).toBe('Approve: r3. Item 1 of 1.')
      await press('a')
      expect(live()).toBe('Approve: r2. Queue done.')
      await press('z')
      expect(live()).toBe('Undone: r2.')
    })

    it('the root is focusable with a visible focus ring', () => {
      const { root } = setup()
      expect(root).toHaveAttribute('tabindex', '0')
      expect(root.className).toContain('focus-visible:ring-2')
    })

    it('has no axe violations', async () => {
      const { container } = setup()
      expect(await axe(container)).toHaveNoViolations()
    })

    it('has no axe violations when empty', async () => {
      const { container } = setup({ items: [] })
      expect(await axe(container)).toHaveNoViolations()
    })

    it('has no axe violations with the help open', async () => {
      setup()
      await press('?', { shiftKey: true })
      expect(await axe(document.body)).toHaveNoViolations()
    })
  })
})
