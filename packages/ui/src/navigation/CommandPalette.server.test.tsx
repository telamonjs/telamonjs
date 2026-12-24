import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import { CommandPalette, type CommandPaletteItem, type CommandPaletteProps } from './CommandPalette'

expect.extend(axeMatchers)
declare module 'vitest' {
  interface Assertion<T = any> extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}

vi.unmock('../ui/dialog')
const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

type Load = NonNullable<CommandPaletteProps['search']>['load']
const record = (id: string, extra: Partial<CommandPaletteItem> = {}): CommandPaletteItem => ({
  id,
  label: `Record ${id}`,
  type: 'search',
  group: 'Orders',
  href: `/orders/${id}`,
  ...extra,
})
const screens: CommandPaletteItem[] = [
  { id: 'orders', label: 'Orders', type: 'navigation', href: '/orders', onSelect: vi.fn() },
  { id: 'order-types', label: 'Order types', type: 'navigation', href: '/types', onSelect: vi.fn() },
  { id: 'stock', label: 'Stock', type: 'navigation', href: '/stock' },
]

/** A `load` answered by hand, by query. */
function byHand() {
  const calls: Record<string, { signal: AbortSignal; answer: (items: CommandPaletteItem[]) => void; fail: () => void }> = {}
  const load = vi.fn<Load>(
    (query, signal) =>
      new Promise((resolve, reject) => {
        calls[query] = { signal, answer: resolve, fail: () => reject(new Error('down')) }
      })
  )
  return { load, calls }
}

const show = (load: Load, props: Partial<CommandPaletteProps> = {}) => {
  // an app may keep the previous data by default: the palette must not
  const client = new QueryClient({ defaultOptions: { queries: { placeholderData: (prev: unknown) => prev } } })
  const ui = (extra: Partial<CommandPaletteProps> = {}) => (
    <QueryClientProvider client={client}>
      <CommandPalette items={screens} open onOpenChange={() => undefined} search={{ load }} {...props} {...extra} />
    </QueryClientProvider>
  )
  const view = render(ui())
  return { ...view, update: (extra: Partial<CommandPaletteProps>) => view.rerender(ui(extra)) }
}
const type = (q: string) => userEvent.type(screen.getByRole('combobox'), q)
const shown = () =>
  screen
    .queryAllByRole('group')
    .map(g => [g.previousElementSibling?.textContent, ...within(g).getAllByRole('option').map(o => o.textContent)])
const selected = () => screen.getByRole('option', { selected: true }).textContent
const status = () => screen.getByRole('status').textContent

beforeEach(() => vi.clearAllMocks())

describe('CommandPalette search on the server', () => {
  describe('Request', () => {
    it('one request after the last key, trimmed', async () => {
      const { load, calls } = byHand()
      show(load)
      await type(' orde ')
      expect(load).not.toHaveBeenCalled()
      await waitFor(() => expect(load).toHaveBeenCalledExactlyOnceWith('orde', expect.any(AbortSignal)))
      expect(calls.orde!.signal.aborted).toBe(false)
    })

    it('from minLength letters on, 2 by default', async () => {
      const { load } = byHand()
      const { update } = show(load)
      await type('o ')
      await new Promise(r => setTimeout(r, 300))
      expect(load).not.toHaveBeenCalled()
      expect(status()).toBe('')
      update({ search: { load, minLength: 1 } })
      await waitFor(() => expect(load).toHaveBeenCalledWith('o', expect.any(AbortSignal)))
    })

    it('typing on aborts the previous one, and its late answer is never shown', async () => {
      const { load, calls } = byHand()
      show(load)
      await type('or')
      await waitFor(() => expect(calls.or).toBeDefined())
      await type('de')
      expect(calls.or!.signal.aborted).toBe(true)
      await waitFor(() => expect(calls.orde).toBeDefined())
      calls.orde!.answer([record('new')])
      await screen.findByRole('option', { name: 'Record new' })
      calls.or!.answer([record('old')])
      await new Promise(r => setTimeout(r, 20))
      expect(screen.queryByText('Record old')).not.toBeInTheDocument()
      // nor is the answer to `orde` shown for what is written next
      await type('r')
      expect(screen.queryByText('Record new')).not.toBeInTheDocument()
    })

    it('closing aborts it', async () => {
      const { load, calls } = byHand()
      const { update } = show(load)
      await type('orde')
      await waitFor(() => expect(calls.orde).toBeDefined())
      update({ open: false })
      await waitFor(() => expect(calls.orde!.signal.aborted).toBe(true))
    })
  })

  describe('Results', () => {
    it('come before the screens, in their groups, in the order received and not filtered', async () => {
      const load: Load = async () => [
        record('9', { label: 'Zzz' }),
        record('c1', { label: 'Acme', group: 'Customers' }),
        record('1', { label: 'Orde' }),
        record('off', { disabled: true }),
      ]
      show(load)
      await type('orde')
      await screen.findByText('Zzz')
      expect(shown()).toEqual([
        ['Orders', 'Zzz', 'Orde'],
        ['Customers', 'Acme'],
        ['Navegação', 'Orders', 'Order types'],
      ])
    })

    it('the first option is the selected one when they arrive', async () => {
      const { load, calls } = byHand()
      show(load)
      await type('orde')
      expect(selected()).toBe('Orders')
      await waitFor(() => expect(calls.orde).toBeDefined())
      calls.orde!.answer([record('1'), record('2')])
      await screen.findByText('Record 1')
      expect(selected()).toBe('Record 1')
      const input = screen.getByRole('combobox')
      expect(input).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { selected: true }).id)
      expect(input).toHaveFocus()
    })

    it('unless the person already moved', async () => {
      const { load, calls } = byHand()
      show(load)
      await type('orde')
      await userEvent.keyboard('{ArrowDown}')
      expect(selected()).toBe('Order types')
      await waitFor(() => expect(calls.orde).toBeDefined())
      // the same id as a screen: still two options
      calls.orde!.answer([record('orders'), record('order-types')])
      await screen.findByText('Record orders')
      expect(selected()).toBe('Order types')
    })

    it('an href navigates and closes; an onSelect runs instead', async () => {
      const run = vi.fn()
      const onOpenChange = vi.fn()
      show(async () => [record('1'), record('2', { onSelect: run })], { onOpenChange })
      await type('orde')
      await userEvent.click(await screen.findByText('Record 1'))
      expect(push).toHaveBeenCalledExactlyOnceWith('/orders/1')
      expect(onOpenChange).toHaveBeenCalledWith(false)
      await userEvent.click(screen.getByText('Record 2'))
      expect(run).toHaveBeenCalledOnce()
      expect(push).toHaveBeenCalledOnce()
    })

    it("with the palette's own onSelect, navigation is the app's, as for any item", async () => {
      const onSelect = vi.fn()
      show(async () => [record('1')], { onSelect })
      await type('orde')
      await userEvent.click(await screen.findByText('Record 1'))
      expect(onSelect).toHaveBeenCalledWith(record('1'))
      expect(push).not.toHaveBeenCalled()
    })

    it('an href that is not http(s) or a path goes nowhere', async () => {
      const onSelect = vi.fn()
      const open = vi.spyOn(window, 'open').mockReturnValue(null)
      const load: Load = async () => [record('1', { href: 'javascript:alert(1)' })]
      const { update } = show(load)
      await type('orde')
      await screen.findByText('Record 1')
      await userEvent.keyboard('{Control>}{Enter}{/Control}{Enter}')
      expect(open).not.toHaveBeenCalled()
      expect(push).not.toHaveBeenCalled()
      update({ onSelect })
      await userEvent.click(screen.getByText('Record 1'))
      expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: '1', href: undefined }))
    })
  })

  describe('States', () => {
    it('says it is searching, and "no results" only when it is over and no screen matches', async () => {
      const { load, calls } = byHand()
      show(load)
      await type('zzz')
      expect(status()).toBe('Buscando…')
      await waitFor(() => expect(calls.zzz).toBeDefined())
      expect(status()).toBe('Buscando…')
      calls.zzz!.answer([])
      await waitFor(() => expect(status()).toBe('Nenhum resultado encontrado.'))
    })

    it('says nothing when it is over and a screen matches', async () => {
      show(async () => [])
      await type('orde')
      await waitFor(() => expect(status()).toBe(''))
      expect(shown()).toEqual([['Navegação', 'Orders', 'Order types']])
    })

    it('a failure is said, the screens still work, and typing on tries again', async () => {
      const load = vi.fn<Load>().mockRejectedValueOnce(new Error('down')).mockResolvedValue([record('1')])
      show(load)
      await type('orde')
      await waitFor(() => expect(status()).toBe('Não foi possível buscar agora.'))
      expect(load).toHaveBeenCalledOnce()
      await userEvent.keyboard('{Enter}')
      expect(screens[0]!.onSelect).toHaveBeenCalledOnce()
      await type('r')
      expect(await screen.findByText('Record 1')).toBeInTheDocument()
      expect(status()).toBe('')
    })

    it('a failure with no screen that matches is not "no results"', async () => {
      show(() => Promise.reject(new Error('down')))
      await type('zzz')
      await waitFor(() => expect(status()).toBe('Não foi possível buscar agora.'))
    })
  })

  describe('Rendering', () => {
    it('description is a second text, cut when it does not fit, for screens too', async () => {
      show(async () => [record('1', { description: 'Acme, 3 items' })], {
        items: [{ id: 'a', label: 'Orders', type: 'navigation', description: 'What was sold' }],
      })
      expect(screen.getByText('What was sold')).toHaveClass('truncate', 'text-muted-foreground')
      await type('orde')
      expect(await screen.findByRole('option', { name: 'Record 1 Acme, 3 items' })).toBeInTheDocument()
    })

    it('has no accessibility violations with results', async () => {
      show(async () => [record('1', { description: 'Acme', badge: '3' })])
      await type('orde')
      await screen.findByText('Record 1')
      expect(await axe(document.body, { rules: { region: { enabled: false } } })).toHaveNoViolations()
    })
  })
})
