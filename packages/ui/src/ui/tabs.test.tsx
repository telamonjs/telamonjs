import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

// Real Radix Tabs (the global mock replaces them with plain divs)
vi.unmock('./tabs')

import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs'

expect.extend(axeMatchers)

// The classes the default variant shipped with before the pill variant: they must not change.
const DEFAULT_LIST =
  'inline-flex h-11 items-center justify-center rounded-t-md bg-border p-1 pb-0 text-muted-foreground'
const DEFAULT_TRIGGER =
  'inline-flex h-10 items-center justify-center whitespace-nowrap rounded-t-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground'

function PillTabs({ size }: { size?: 'sm' | 'md' }) {
  return (
    <Tabs defaultValue='mine'>
      <TabsList variant='pill' size={size} aria-label='Inbox'>
        <TabsTrigger value='mine' count={9}>
          Mine
        </TabsTrigger>
        <TabsTrigger value='queue' count={17} highlight>
          Queue
        </TabsTrigger>
        <TabsTrigger value='done' count={0}>
          Done
        </TabsTrigger>
        <TabsTrigger value='archived' disabled>
          Archived
        </TabsTrigger>
      </TabsList>
      <TabsContent value='mine'>Mine panel</TabsContent>
      <TabsContent value='queue'>Queue panel</TabsContent>
      <TabsContent value='done'>Done panel</TabsContent>
      <TabsContent value='archived'>Archived panel</TabsContent>
    </Tabs>
  )
}

describe('Tabs', () => {
  describe('Rendering', () => {
    it('default variant keeps its classes unchanged', () => {
      render(
        <Tabs defaultValue='a'>
          <TabsList>
            <TabsTrigger value='a'>A</TabsTrigger>
          </TabsList>
        </Tabs>
      )
      expect(screen.getByRole('tablist').className).toBe(DEFAULT_LIST)
      expect(screen.getByRole('tab').className).toBe(DEFAULT_TRIGGER)
    })

    it('default variant still merges a custom className', () => {
      render(
        <Tabs defaultValue='a'>
          <TabsList className='justify-start'>
            <TabsTrigger value='a' className='gap-2'>
              A
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )
      expect(screen.getByRole('tablist')).toHaveClass('justify-start', 'bg-border')
      expect(screen.getByRole('tablist')).not.toHaveClass('justify-center')
      expect(screen.getByRole('tab')).toHaveClass('gap-2', 'rounded-t-sm')
    })

    it('pill list has no background bar', () => {
      render(<PillTabs />)
      const list = screen.getByRole('tablist')
      expect(list).not.toHaveClass('bg-border')
      expect(list).not.toHaveClass('bg-muted')
    })

    it('pill triggers are rounded-full, with the active tone and inactive text only', () => {
      render(<PillTabs />)
      const active = screen.getByRole('tab', { name: /Mine/ })
      const inactive = screen.getByRole('tab', { name: /Queue/ })
      for (const tab of [active, inactive]) {
        expect(tab).toHaveClass(
          'rounded-full',
          'text-muted-foreground',
          'data-[state=active]:bg-primary/10',
          'data-[state=active]:text-primary',
          'data-[state=active]:border-primary/20',
          'focus-visible:ring-2',
          'disabled:opacity-50'
        )
        expect(tab).not.toHaveClass('rounded-t-sm')
      }
      expect(active).toHaveAttribute('data-state', 'active')
      expect(inactive).toHaveAttribute('data-state', 'inactive')
      expect(inactive).toHaveClass('data-[state=inactive]:hover:bg-muted')
    })

    it("size defaults to 'md' and 'sm' makes the pills smaller", () => {
      const { unmount } = render(<PillTabs />)
      expect(screen.getByRole('tab', { name: /Mine/ })).toHaveClass('h-9', 'text-sm')
      unmount()
      render(<PillTabs size='sm' />)
      expect(screen.getByRole('tab', { name: /Mine/ })).toHaveClass('h-7', 'text-xs')
    })

    it('a trigger can override the variant and size of its list', () => {
      render(
        <Tabs defaultValue='a'>
          <TabsList variant='pill' size='sm'>
            <TabsTrigger value='a' size='md'>
              A
            </TabsTrigger>
            <TabsTrigger value='b' variant='default'>
              B
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )
      expect(screen.getByRole('tab', { name: 'A' })).toHaveClass('h-9', 'rounded-full')
      expect(screen.getByRole('tab', { name: 'B' }).className).toBe(DEFAULT_TRIGGER)
    })
  })

  describe('Count', () => {
    it('is part of the accessible name', () => {
      render(<PillTabs />)
      expect(screen.getByRole('tab', { name: 'Mine 9' })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'Queue 17' })).toBeInTheDocument()
    })

    it('renders 0 and is left out when undefined', () => {
      render(<PillTabs />)
      expect(screen.getByRole('tab', { name: 'Done 0' })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'Archived' })).toBeInTheDocument()
    })

    it('highlight emphasizes the count; otherwise it is muted', () => {
      render(<PillTabs />)
      expect(screen.getByText('17')).toHaveClass('bg-primary', 'text-primary-foreground')
      expect(screen.getByText('9')).toHaveClass('bg-muted', 'text-muted-foreground')
      expect(screen.getByText('9')).not.toHaveClass('bg-primary')
    })

    it('follows the size', () => {
      render(<PillTabs size='sm' />)
      expect(screen.getByText('9')).toHaveClass('h-4')
    })
  })

  describe('Interactions', () => {
    it('Radix arrow keys still move between pill tabs and skip disabled ones', async () => {
      const user = userEvent.setup()
      render(<PillTabs />)
      await user.tab()
      expect(screen.getByRole('tab', { name: 'Mine 9' })).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(screen.getByRole('tab', { name: 'Queue 17' })).toHaveFocus()
      expect(screen.getByRole('tab', { name: 'Queue 17' })).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByText('Queue panel')).toBeVisible()
      await user.keyboard('{End}')
      expect(screen.getByRole('tab', { name: 'Done 0' })).toHaveFocus()
    })

    it('controlled value and onValueChange work with counts', async () => {
      const user = userEvent.setup()
      const onValueChange = vi.fn()
      render(
        <Tabs value='mine' onValueChange={onValueChange}>
          <TabsList variant='pill'>
            <TabsTrigger value='mine' count={1}>
              Mine
            </TabsTrigger>
            <TabsTrigger value='queue' count={2}>
              Queue
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )
      await user.click(screen.getByRole('tab', { name: 'Queue 2' }))
      expect(onValueChange).toHaveBeenCalledWith('queue')
    })
  })

  describe('Accessibility', () => {
    it('pill tabs with counts have no axe violations', async () => {
      const { container } = render(<PillTabs size='sm' />)
      expect(await axe(container)).toHaveNoViolations()
    })

    it('default tabs have no axe violations', async () => {
      const { container } = render(
        <Tabs defaultValue='a'>
          <TabsList aria-label='Sections'>
            <TabsTrigger value='a'>A</TabsTrigger>
            <TabsTrigger value='b'>B</TabsTrigger>
          </TabsList>
          <TabsContent value='a'>Panel A</TabsContent>
          <TabsContent value='b'>Panel B</TabsContent>
        </Tabs>
      )
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
