import { describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { AdminForm, type FormSection } from './AdminForm'
import { computeAutoDialogSize, resolveUseTabs, withWideFormGrid } from '../../utils/spacing'

vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/label')

const sec = (label: string, column?: 1 | 2, extra: Partial<FormSection> = {}): FormSection => ({
  label,
  column,
  fields: [{ name: label.toLowerCase(), label: `${label} name`, type: 'text' }],
  ...extra,
})
const show = (sections: FormSection[], props: { useTabs?: boolean; data?: Record<string, unknown> } = {}) =>
  render(<AdminForm sections={sections} onSubmitValues={vi.fn()} {...props} />)
/** Every block of columns, as the labels of each column */
const blocks = () =>
  [...document.querySelectorAll('[data-slot=form-columns]')].map(block =>
    [...block.children].map(column => [...column.querySelectorAll('h3')].map(h => h.textContent))
  )
const headings = () => screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)

describe('AdminForm section.column', () => {
  describe('Rendering', () => {
    it('puts neighbours with column 1 and 2 side by side, the others stay full width where they are', () => {
      show([sec('Intro'), sec('A', 1), sec('B', 1), sec('C', 2), sec('End')])
      expect(blocks()).toEqual([[['A', 'B'], ['C']]])
      expect(headings()).toEqual(['Intro', 'A', 'B', 'C', 'End'])
    })

    it('a column 1 after a column 2 starts another pair, so the order is always the one defined', () => {
      show([sec('A', 1), sec('B', 2), sec('C', 1), sec('D', 2), sec('E', 1)])
      expect(blocks()).toEqual([[['A'], ['B']], [['C'], ['D']]])
      expect(headings()).toEqual(['A', 'B', 'C', 'D', 'E'])
    })

    it('changes nothing without columns, or when only one of them is used', () => {
      const { container } = show([sec('A'), sec('B')])
      const plain = container.innerHTML.replace(/«\w+»|_r_\w+_|:r\w+:/g, '')
      expect(blocks()).toEqual([])
      const other = show([sec('A', 2), sec('B', 2)])
      expect(other.container.innerHTML.replace(/«\w+»|_r_\w+_|:r\w+:/g, '')).toBe(plain)
    })

    it('fields without a `grid` follow the width of the column, and a span takes the row', () => {
      show([sec('A', 1, { fields: [{ name: 'a', label: 'A', type: 'text', span: '2' }] }), sec('B', 2, { grid: '2' })])
      const a = screen.getByRole('group', { name: 'A' })
      expect(a.className).toContain('grid-cols-1 [@container')
      expect(a.firstElementChild).toHaveClass('col-span-full')
      expect(a.firstElementChild!.className).not.toContain('sm:col-span-2')
      expect(screen.getByRole('group', { name: 'B' })).toHaveClass('sm:grid-cols-2')
    })
  })

  describe('Interactions', () => {
    it('Tab goes through column 1, then column 2', async () => {
      const user = userEvent.setup()
      show([sec('A', 1), sec('B', 1), sec('C', 2)])
      const seen: (string | null)[] = []
      for (let i = 0; i < 3; i++) {
        await user.tab()
        seen.push(document.activeElement!.getAttribute('name'))
      }
      expect(seen).toEqual(['a', 'b', 'c'])
    })
  })

  describe('State Management', () => {
    it('a column emptied by visibleWhen leaves nothing behind, and comes back', async () => {
      const user = userEvent.setup()
      show([sec('A', 1), sec('B', 2, { visibleWhen: v => v.a !== 'x' })], { data: { a: '' } })
      const second = document.querySelector('[data-slot=form-columns]')!.children[1]
      expect(second).not.toBeEmptyDOMElement()
      await user.type(screen.getByRole('textbox', { name: 'A name' }), 'x')
      // `empty:hidden`: the other column then takes the width
      expect(second).toBeEmptyDOMElement()
      expect(second).toHaveClass('empty:hidden')
      await act(() => user.clear(screen.getByRole('textbox', { name: 'A name' })))
      expect(second).not.toBeEmptyDOMElement()
    })
  })

  describe('Edge Cases', () => {
    it('is ignored with tabs, and says so in development', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      show([sec('A', 1), sec('B', 2)], { useTabs: true })
      expect(blocks()).toEqual([])
      expect(screen.getAllByRole('tab')).toHaveLength(2)
      expect(screen.getByRole('group', { name: 'A' })).toHaveClass('sm:grid-cols-2')
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('`column`'))
      warn.mockRestore()
    })

    it('a dialog does not choose tabs by itself, nor three fields per row inside a column', () => {
      const many = (n: number, column?: 1 | 2) => ({
        column,
        fields: Array.from({ length: n }, () => ({})),
      })
      expect(resolveUseTabs(undefined, [many(15, 1), many(15, 2)])).toBe(false)
      expect(resolveUseTabs(true, [many(15, 1), many(15, 2)])).toBe(true)
      const wide = withWideFormGrid([sec('A', 1), sec('B', 2), sec('C')], { useTabs: false, size: 'xl' })
      expect(wide.map(s => s.grid)).toEqual([undefined, undefined, '3'])
      // both columns count: 6 + 6 fields
      expect(computeAutoDialogSize([many(6, 1), many(6, 2)])).toBe('xl')
    })
  })

  describe('Accessibility', () => {
    it('has no violation', async () => {
      const { container } = show([sec('A', 1), sec('B', 2)])
      expect((await axe(container)).violations).toEqual([])
    })
  })
})
