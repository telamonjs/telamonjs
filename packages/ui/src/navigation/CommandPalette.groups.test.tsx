import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { STATUS_TONE_BADGE } from '../utils/color-presets'
import { CommandPalette, type CommandPaletteItem } from './CommandPalette'

vi.unmock('../ui/dialog')

/** What is on screen, group by group: [heading, ...option names] */
const shown = () =>
  screen
    .getAllByRole('group')
    .map(g => [g.previousElementSibling?.textContent, ...within(g).getAllByRole('option').map(o => o.textContent)])
const selected = () => screen.getByRole('option', { selected: true }).textContent
const type = (q: string) => userEvent.type(screen.getByRole('combobox'), q)

const items: CommandPaletteItem[] = [
  { id: 'orders', label: 'Orders', type: 'navigation', group: 'Sales' },
  { id: 'reports', label: 'Reports', type: 'navigation', group: 'Sales' },
  { id: 'logout', label: 'Sign out', type: 'action' },
  { id: 'reports', label: 'Reports', type: 'navigation', group: 'Stock' },
  { id: 'old', label: 'Old rates delivered', type: 'navigation', group: 'Sales' },
]

describe('CommandPalette groups', () => {
  it('group is the heading instead of the one of the type, in the order they first appear', () => {
    render(<CommandPalette items={items} open />)
    expect(shown()).toEqual([
      ['Sales', 'Orders', 'Reports', 'Old rates delivered'],
      ['Ações', 'Sign out'],
      ['Stock', 'Reports'],
    ])
  })

  it('the same title and id in two groups are two options', async () => {
    const onSelect = vi.fn()
    render(<CommandPalette items={items} open onOpenChange={() => undefined} onSelect={onSelect} />)
    await type('reports')
    expect(shown()).toEqual([['Sales', 'Reports'], ['Stock', 'Reports']])
    expect(screen.getAllByRole('option', { selected: true })).toHaveLength(1)
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(onSelect).toHaveBeenCalledWith(items[3])
  })

  it('a keyword or the name of its group finds the item, its id does not', async () => {
    render(<CommandPalette items={[{ id: 'zzz', label: 'Orders', type: 'navigation', group: 'Sales', keywords: ['buy'] }]} open />)
    for (const q of ['buy', 'sales', 'sales ord']) {
      await type(q)
      expect(screen.getByRole('option')).toHaveTextContent('Orders')
      await userEvent.clear(screen.getByRole('combobox'))
    }
    await type('zzz')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('with a search the best match comes first, also from a later group, and clearing it restores the order', async () => {
    const stock: CommandPaletteItem = { id: 'ordering', label: 'Ordering', type: 'navigation', group: 'Stock' }
    render(<CommandPalette items={[items[4]!, items[2]!, stock]} open />)
    await type('orde')
    expect(shown().map(g => g[0])).toEqual(['Stock', 'Sales'])
    expect(selected()).toBe('Ordering')
    await userEvent.clear(screen.getByRole('combobox'))
    expect(shown().map(g => g[0])).toEqual(['Sales', 'Ações', 'Stock'])
  })

  it('in a search the group of the best option comes first, whatever its type', async () => {
    render(
      <CommandPalette
        items={[
          { id: 'a', label: 'Old rates delivered', type: 'navigation' },
          { id: 'c', label: 'Orders archive', type: 'navigation' },
          { id: 'b', label: 'Order', type: 'action' },
        ]}
        open
      />
    )
    await type('order')
    expect(shown()).toEqual([
      ['Ações', 'Order'],
      ['Navegação', 'Orders archive', 'Old rates delivered'],
    ])
    expect(selected()).toBe('Order')
  })

  it('on a tie the screens stay before the actions', async () => {
    render(
      <CommandPalette
        items={[
          { id: 'a', label: 'Stock', type: 'navigation' },
          { id: 'b', label: 'Orders', type: 'navigation' },
          { id: 'c', label: 'Orders', type: 'action' },
        ]}
        open
      />
    )
    await type('orders')
    expect(shown()).toEqual([
      ['Navegação', 'Orders'],
      ['Ações', 'Orders'],
    ])
  })
})

describe('CommandPalette options', () => {
  it('take the mouse, in full color: cmdk marks every option with data-disabled, "false" too', () => {
    render(<CommandPalette items={items} open />)
    for (const option of screen.getAllByRole('option')) {
      expect(option).toHaveAttribute('data-disabled', 'false')
      expect(option.className).not.toContain('data-[disabled]:')
    }
  })
})

describe('CommandPalette badge', () => {
  it('shows the badge in its tone, and it is part of the name', () => {
    render(
      <CommandPalette
        items={[
          { id: 'a', label: 'Orders', type: 'navigation', badge: '12', badgeTone: 'warning' },
          { id: 'b', label: 'Quotes', type: 'navigation', badge: 'new' },
          { id: 'c', label: 'Refunds', type: 'navigation' },
        ]}
        open
      />
    )
    expect(within(screen.getByRole('option', { name: 'Orders 12' })).getByText('12')).toHaveClass(
      ...STATUS_TONE_BADGE.warning.split(' ')
    )
    expect(within(screen.getByRole('option', { name: 'Quotes new' })).getByText('new')).toHaveAttribute('data-tone', 'neutral')
    expect(screen.getByRole('option', { name: 'Refunds' })).toBeInTheDocument()
  })
})

describe('CommandPalette pinned', () => {
  const screens: CommandPaletteItem[] = [
    { id: 'orders', label: 'Orders', type: 'navigation', group: 'Sales', href: '/orders' },
    { id: 'quotes', label: 'Quotes', type: 'navigation', group: 'Sales', href: '/quotes' },
    { id: 'stock', label: 'Stock', type: 'navigation', group: 'Inventory', href: '/stock' },
    { id: 'audit', label: 'Audit', type: 'navigation', group: 'Inventory', href: '/audit', disabled: true },
  ]

  it('is the first group, in the order given, by id or href, and does not repeat the items below', () => {
    render(<CommandPalette items={screens} pinned={['/stock', 'orders', 'stock', 'gone', 'audit']} open />)
    expect(shown()).toEqual([
      // out of its group, each says where it is from
      ['Fixados', 'Stock Inventory', 'Orders Sales'],
      ['Sales', 'Quotes'],
    ])
    expect(selected()).toBe('Stock Inventory')
  })

  it('gives way to the normal groups in a search', async () => {
    render(<CommandPalette items={screens} pinned={['stock']} open />)
    await type('s')
    expect(shown().map(g => g[0])).not.toContain('Fixados')
    expect(screen.getAllByRole('option', { name: 'Stock' })).toHaveLength(1)
    await userEvent.clear(screen.getByRole('combobox'))
    expect(shown()[0]).toEqual(['Fixados', 'Stock Inventory'])
  })

  it('shows no empty group', () => {
    render(<CommandPalette items={screens} pinned={['gone']} open />)
    expect(shown().map(g => g[0])).toEqual(['Sales', 'Inventory'])
  })
})
