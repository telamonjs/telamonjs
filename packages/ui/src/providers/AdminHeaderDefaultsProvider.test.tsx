import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import '../test/ui-mocks'
import { AdminHeaderDefaultsProvider } from './AdminHeaderDefaultsProvider'
import type { AdminHeaderTitleAddonContext } from './AdminHeaderDefaultsProvider'
import { AdminHeader } from '../layouts/shell/AdminHeader'
import { ShellPage } from '../layouts/shell/ShellPage'
import { SectionProvider } from '../layouts/shell/SectionProvider'
import { AdminTabs } from '../layouts/shell/AdminTabs'
import { DetailHeader } from '../components/dialog/DetailHeader'

expect.extend(axeMatchers as unknown as Parameters<typeof expect.extend>[0])
declare module 'vitest' {
  interface Assertion extends AxeMatchers {}
}

let mockIsMobile = false
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))

beforeEach(() => {
  mockIsMobile = false
})

const pin = vi.fn((ctx: AdminHeaderTitleAddonContext) => (
  <button aria-label={`Pin ${ctx.title}`}>★</button>
))

function withDefaults(ui: React.ReactNode, includeNested?: boolean) {
  return render(
    <AdminHeaderDefaultsProvider titleAddon={pin} includeNested={includeNested}>
      {ui}
    </AdminHeaderDefaultsProvider>
  )
}

const pins = () => screen.queryAllByRole('button', { name: /^Pin / })

describe('AdminHeaderDefaultsProvider', () => {
  describe('Rendering', () => {
    it('renders the addon right after the title of a page-level header', () => {
      pin.mockClear()
      withDefaults(<AdminHeader title='Orders' badges={<span>Badge</span>} />)
      const heading = screen.getByRole('heading', { name: 'Orders' })
      const addon = screen.getByRole('button', { name: 'Pin Orders' })
      // title, then addon, then badges
      expect(heading.compareDocumentPosition(addon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(addon.compareDocumentPosition(screen.getByText('Badge')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(pin).toHaveBeenLastCalledWith({ title: 'Orders', density: 'default', nested: false })
    })

    it('tells the compact density', () => {
      withDefaults(<AdminHeader title='Orders' density='compact' />)
      expect(pin).toHaveBeenLastCalledWith(expect.objectContaining({ density: 'compact' }))
      expect(pins()).toHaveLength(1)
    })

    it('without the provider nothing changes', () => {
      render(<AdminHeader title='Orders' />)
      expect(pins()).toHaveLength(0)
    })

    it('DetailHeader gets it too', () => {
      withDefaults(<DetailHeader config={{ title: 'Order 42' }} item={{}} />)
      expect(screen.getByRole('button', { name: 'Pin Order 42' })).toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it("a header's own titleAddon replaces the default", () => {
      withDefaults(<AdminHeader title='Orders' titleAddon={<span>Own</span>} />)
      expect(screen.getByText('Own')).toBeInTheDocument()
      expect(pins()).toHaveLength(0)
    })

    it('titleAddon={null} opts the header out', () => {
      withDefaults(<AdminHeader title='Orders' titleAddon={null} />)
      expect(pins()).toHaveLength(0)
    })

    it('DetailHeader passes titleAddon through', () => {
      withDefaults(<DetailHeader config={{ title: 'Order 42' }} item={{}} titleAddon={null} />)
      expect(pins()).toHaveLength(0)
    })
  })

  describe('Edge Cases', () => {
    it('a page with a full header inside a section shows the addon once (page header only)', () => {
      withDefaults(
        <ShellPage>
          <AdminHeader title='Customer 7' inSection='full' />
          <AdminTabs
            value='a'
            tabs={[{ value: 'a', label: 'A', content: <AdminHeader title='Sub' inSection='full' /> }]}
          />
        </ShellPage>
      )
      expect(pins().map(b => b.getAttribute('aria-label'))).toEqual(['Pin Customer 7'])
    })

    it('a header inside SectionProvider is nested: no addon', () => {
      withDefaults(
        <SectionProvider>
          <AdminHeader title='Sub' inSection='full' />
        </SectionProvider>
      )
      expect(pins()).toHaveLength(0)
    })

    it('includeNested asks for nested headers too, with nested: true', () => {
      pin.mockClear()
      withDefaults(
        <SectionProvider>
          <AdminHeader title='Sub' inSection='full' />
        </SectionProvider>,
        true
      )
      expect(pins()).toHaveLength(1)
      expect(pin).toHaveBeenLastCalledWith(expect.objectContaining({ nested: true }))
    })

    it('fullscreen keeps the addon', async () => {
      const user = userEvent.setup()
      withDefaults(
        <ShellPage>
          <AdminHeader title='Orders' />
        </ShellPage>
      )
      await user.click(screen.getByRole('button', { name: /maximizar|fullscreen/i }))
      expect(screen.getByRole('heading').closest('.fixed')).not.toBeNull()
      expect(pins()).toHaveLength(1)
      await user.keyboard('{Escape}')
      expect(pins()).toHaveLength(1)
    })

    it('on a phone the addon stays on the title line and the title truncates', () => {
      mockIsMobile = true
      withDefaults(<AdminHeader title='A very long page title that does not fit' />)
      const heading = screen.getByRole('heading')
      const line = heading.parentElement as HTMLElement
      expect(line).toHaveClass('flex', 'min-w-0', 'items-center')
      expect(line).not.toHaveClass('flex-wrap')
      expect(heading).toHaveClass('truncate', 'min-w-0')
      expect(within(line).getByRole('button', { name: /^Pin / }).parentElement).toHaveClass('shrink-0')
    })
  })

  describe('Accessibility', () => {
    it('axe: a header with the addon has no violations', async () => {
      const { container } = withDefaults(<AdminHeader title='Orders' />)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})

describe('AdminHeaderDefaultsProvider eyebrow', () => {
  const show = (ui: React.ReactNode) =>
    render(<AdminHeaderDefaultsProvider eyebrow='Sales · Setup' includeNested>{ui}</AdminHeaderDefaultsProvider>)

  it('goes above the title of a page-level header, DetailHeader included', () => {
    show(<AdminHeader title='Orders' />)
    const heading = screen.getByRole('heading', { name: 'Orders' })
    expect(screen.getByText('Sales · Setup').compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    show(<DetailHeader config={{ title: 'Order 42' }} item={{}} />)
    expect(screen.getAllByText('Sales · Setup')).toHaveLength(2)
  })

  it("the header's own eyebrow wins, and null hides the default", () => {
    show(<AdminHeader title='Orders' eyebrow='Work' />)
    expect(screen.getByText('Work')).toBeInTheDocument()
    show(<AdminHeader title='Orders' eyebrow={null} />)
    show(<DetailHeader config={{ title: 'Order 42' }} item={{}} eyebrow={null} />)
    expect(screen.queryByText('Sales · Setup')).not.toBeInTheDocument()
  })

  it('a nested header does not repeat it, with includeNested too, but keeps its own', () => {
    show(
      <SectionProvider>
        <AdminHeader title='Orders' inSection='full' />
        <AdminHeader title='Items' inSection='full' eyebrow='Own' />
      </SectionProvider>
    )
    expect(screen.queryByText('Sales · Setup')).not.toBeInTheDocument()
    expect(screen.getByText('Own')).toBeInTheDocument()
  })
})
