import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import '../../test/ui-mocks'
import { ShellPage } from './ShellPage'
import { AdminHeader } from './AdminHeader'
import { AdminTabs } from './AdminTabs'
import { SectionProvider } from './SectionProvider'
import { ContentTabs } from '../content-tabs'
import { TabToolbar } from '../../components/toolbar/TabToolbar'
import { chromeBands, expectChrome, expectSingleBorder } from '../../test/page-chrome'

describe('page chrome', () => {
  describe('Rendering', () => {
    it('ShellPage + AdminHeader + TabToolbar: header then toolbar, one border each', () => {
      render(
        <ShellPage>
          <AdminHeader title='Orders' />
          <TabToolbar>
            <TabToolbar.Spacer />
          </TabToolbar>
        </ShellPage>
      )
      const bands = chromeBands()
      expect(bands.map(b => b.dataset.slot)).toEqual(['page-header', 'page-toolbar'])
      bands.forEach(expectSingleBorder)
      bands.forEach(expectChrome)
    })

    it('AdminHeader compact density keeps its bottom border', () => {
      render(<AdminHeader title='Orders' density='compact' />)
      const header = screen.getByRole('heading', { name: 'Orders' }).closest<HTMLElement>('[data-slot]')!
      expect(header.dataset.slot).toBe('page-header')
      expect(header).toHaveAttribute('data-density', 'compact')
      expectSingleBorder(header)
      expectChrome(header)
    })

    it('a compact in-section header (actions only) is a band too', () => {
      render(
        <SectionProvider>
          <AdminHeader title='Orders' actions={<button>New</button>} />
        </SectionProvider>
      )
      const row = screen.getByRole('button', { name: 'New' }).closest<HTMLElement>('[data-slot]')!
      expect(row.dataset.slot).toBe('page-header')
      expectSingleBorder(row)
      expectChrome(row)
      expect(row).toHaveClass('bg-background')
    })

    it('detail layout: header, AdminTabs strip, then a toolbar inside the tab content', () => {
      render(
        <ShellPage>
          <AdminHeader title='Order 42' inSection='full' />
          <AdminTabs
            value='items'
            tabs={[
              {
                value: 'items',
                label: 'Items',
                content: (
                  <TabToolbar>
                    <TabToolbar.Spacer />
                  </TabToolbar>
                ),
              },
            ]}
          />
        </ShellPage>
      )
      const bands = chromeBands()
      expect(bands.map(b => b.dataset.slot)).toEqual(['page-header', 'page-tabs', 'page-toolbar'])
      bands.forEach(expectSingleBorder)
      bands.forEach(expectChrome)
    })
  })

  describe('State Management', () => {
    it('every band after the first is opaque, so it paints over the shadow of the band above', () => {
      render(
        <ShellPage>
          <AdminHeader title='Orders' />
          <AdminTabs
            value='a'
            tabs={[{ value: 'a', label: 'A', content: <TabToolbar>x</TabToolbar> }]}
          />
        </ShellPage>
      )
      const [, ...below] = chromeBands()
      expect(below).toHaveLength(2)
      for (const band of below) expect(band).toHaveClass('bg-background', 'relative', 'z-20')
    })

    it('ShellPage chromeShadow={false} marks the page, and the bands drop the shadow under it', () => {
      const { container } = render(
        <ShellPage chromeShadow={false}>
          <AdminHeader title='Map' />
        </ShellPage>
      )
      const page = container.firstElementChild as HTMLElement
      expect(page).toHaveAttribute('data-chrome-shadow', 'off')
      // the opt-out variant lives on the band and matches that ancestor attribute
      expect(chromeBands()[0]).toHaveClass('[[data-chrome-shadow=off]_&]:!shadow-none')
      // the border stays
      expectSingleBorder(chromeBands()[0])
    })

    it('the shadow is on by default (no attribute)', () => {
      const { container } = render(
        <ShellPage>
          <AdminHeader title='Orders' />
        </ShellPage>
      )
      expect(container.firstElementChild).not.toHaveAttribute('data-chrome-shadow')
    })
  })

  describe('Edge Cases', () => {
    it('a ContentTabs outside AdminTabs (e.g. in a dialog) is not page chrome', () => {
      render(<ContentTabs flush tabs={[{ value: 'a', label: 'A', content: 'x' }]} />)
      expect(chromeBands()).toHaveLength(0)
    })

    it('a ContentTabs nested in an AdminTabs panel is not page chrome', () => {
      render(
        <AdminTabs
          value='a'
          tabs={[
            {
              value: 'a',
              label: 'A',
              content: <ContentTabs tabs={[{ value: 'b', label: 'B', content: 'inner' }]} />,
            },
          ]}
        />
      )
      expect(chromeBands().map(b => b.dataset.slot)).toEqual(['page-tabs'])
    })

    it('a consumer className still merges (e.g. a sticky toolbar keeps the shadow)', () => {
      render(
        <TabToolbar className='sticky top-0'>
          <TabToolbar.Spacer />
        </TabToolbar>
      )
      const toolbar = chromeBands()[0]
      expect(toolbar).toHaveClass('sticky', 'top-0', 'z-20')
      expect(toolbar).not.toHaveClass('relative')
    })
  })
})
