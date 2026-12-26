/**
 * Section headings of AdminForm: stacked sections show their label (with an
 * optional icon) as a heading, tabs use `section.icon` instead of the generic one.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { configureAxe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'

expect.extend(axeMatchers)

declare module 'vitest' {
  interface Assertion<T = any> extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}

// axe sees the production markup, not the simplified global mocks
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/label')
vi.unmock('@radix-ui/react-slot')
vi.unmock('@radix-ui/react-label')

import { AdminForm, type FormSection } from './AdminForm'

const runAxe = configureAxe({
  rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
})

const sections: FormSection[] = [
  {
    label: 'Identificação',
    description: 'Como o registro aparece nas listas',
    icon: 'IdCard',
    fields: [{ name: 'name', label: 'Nome', type: 'text' }],
  },
  {
    label: 'Endereço',
    icon: 'MapPin',
    fields: [{ name: 'zip', label: 'CEP', type: 'text' }],
  },
  {
    label: 'Contato',
    fields: [{ name: 'email', label: 'E-mail', type: 'email' }],
  },
]

const action = vi.fn().mockResolvedValue({ success: true })

describe('AdminForm — section headings', () => {
  describe('Rendering (stacked)', () => {
    it('renders each section label as a heading, with its description', () => {
      render(<AdminForm sections={sections} action={action} />)
      const headings = screen.getAllByRole('heading', { level: 3 })
      expect(headings.map(h => h.textContent)).toEqual(['Identificação', 'Endereço', 'Contato'])
      expect(screen.getByText('Como o registro aparece nas listas')).toBeInTheDocument()
    })

    it.each([undefined, 'auto', 'always'] as const)('a single section with sectionTitles=%s', async sectionTitles => {
      const one = sections.slice(0, 1)
      const { container } = render(<AdminForm sections={one} action={action} sectionTitles={sectionTitles} />)
      const shown = sectionTitles === 'always'
      expect(screen.queryAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(shown ? ['Identificação'] : [])
      expect(screen.queryAllByRole('region', { name: 'Identificação' })).toHaveLength(shown ? 1 : 0)
      expect((await runAxe(container)).violations).toEqual([])
    })

    it('`always` shows the title of a single section with `useTabs` too, which makes no tab of it', () => {
      render(<AdminForm sections={sections.slice(0, 1)} action={action} useTabs sectionTitles='always' />)
      expect(screen.getByRole('heading', { name: 'Identificação' })).toBeInTheDocument()
    })

    it('resolves a string icon by name next to the label, decorative', () => {
      render(<AdminForm sections={sections} action={action} />)
      const heading = screen.getByRole('heading', { name: 'Endereço' })
      const icon = within(heading).getByTestId('icon-mappin')
      expect(icon.closest('[aria-hidden="true"]')).not.toBeNull()
      // no icon set: no icon rendered
      expect(within(screen.getByRole('heading', { name: 'Contato' })).queryByTestId(/^icon-/)).toBeNull()
    })

    it('names each section group by its heading', () => {
      render(<AdminForm sections={sections} action={action} />)
      expect(screen.getByRole('region', { name: 'Endereço' })).toContainElement(screen.getByLabelText('CEP'))
    })
  })

  describe('Edge Cases', () => {
    it('a single section shows no heading: the dialog or page title already names the form', () => {
      render(<AdminForm sections={[sections[0]]} action={action} />)
      expect(screen.queryByRole('heading', { name: 'Identificação' })).toBeNull()
      // its description stays
      expect(screen.getByText('Como o registro aparece nas listas')).toBeInTheDocument()
    })

    it('a section without a label renders no empty heading', () => {
      render(<AdminForm sections={[{ ...sections[0], label: '' }, sections[1]]} action={action} />)
      expect(screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(['Endereço'])
    })

    it('keeps an element icon as given', () => {
      render(
        <AdminForm
          sections={[{ ...sections[0], icon: <span data-testid='custom-icon' /> }, sections[1]]}
          action={action}
        />
      )
      expect(within(screen.getByRole('heading', { name: 'Identificação' })).getByTestId('custom-icon')).toBeInTheDocument()
    })
  })

  describe('Tabs mode', () => {
    it('each tab shows its section icon, the generic one only without', () => {
      render(<AdminForm sections={sections} action={action} useTabs />)
      expect(within(screen.getByRole('tab', { name: 'Identificação' })).getByTestId('icon-idcard')).toBeInTheDocument()
      expect(within(screen.getByRole('tab', { name: 'Endereço' })).getByTestId('icon-mappin')).toBeInTheDocument()
      expect(within(screen.getByRole('tab', { name: 'Contato' })).getByTestId('icon-filetext')).toBeInTheDocument()
    })

    it('renders no section headings: the tab names the section', () => {
      render(<AdminForm sections={sections} action={action} useTabs />)
      expect(screen.queryAllByRole('heading', { level: 3 })).toEqual([])
    })
  })

  describe('Accessibility', () => {
    it('stacked sections with headings and icons have no axe violations', async () => {
      const { container } = render(<AdminForm sections={sections} action={action} />)
      expect(await runAxe(container)).toHaveNoViolations()
    })
  })
})
