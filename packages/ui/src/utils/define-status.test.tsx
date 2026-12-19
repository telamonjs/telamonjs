import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { defineStatus } from './define-status'
import { HeaderBadge } from '../components/dialog/header-parts'
import { STATUS_TONE_DOT } from './color-presets'

vi.unmock('../ui/badge')

const status = defineStatus({
  field: 'status',
  labels: { OPEN: 'Open', CLOSED: 'Closed', DRAFT: 'Draft' },
  tones: { OPEN: 'info', CLOSED: 'success' },
})

describe('defineStatus', () => {
  describe('filter', () => {
    it('one button per value with its dot, "All" last, as status buttons', () => {
      expect(status.filter).toMatchObject({ key: 'status', displayMode: 'buttons', allValue: 'all', showAll: true })
      expect(status.filter.options.map(o => [o.value, o.dot])).toEqual([
        ['OPEN', STATUS_TONE_DOT.info],
        ['CLOSED', STATUS_TONE_DOT.success],
        ['DRAFT', STATUS_TONE_DOT.neutral],
        ['all', undefined],
      ])
      expect(status.filter.defaultValue).toBeUndefined()
    })

    it('passes defaultValue, counts, allValue and the labels on', () => {
      const counts = async () => ({ true: 1 })
      const active = defineStatus({
        field: 'active',
        labels: { true: 'Active', false: 'Inactive' },
        allValue: 'any',
        allLabel: 'Everything',
        label: 'Active?',
        defaultValue: 'true',
        counts,
      })
      expect(active.filter).toMatchObject({ key: 'active', label: 'Active?', allValue: 'any', defaultValue: 'true', counts })
      expect(active.filter.options.at(-1)).toEqual({ value: 'any', label: 'Everything' })
    })
  })

  describe('cell', () => {
    it("renders the row's value as a StatusBadge of its tone", () => {
      render(<>{status.cell({ row: { original: { status: 'CLOSED' } } })}</>)
      expect(screen.getByText('Closed')).toHaveClass('bg-green-100')
    })

    it('reads a dot path and a boolean value', () => {
      const active = defineStatus({ field: 'flags.active', labels: { true: 'Active', false: 'Inactive' }, tones: { true: 'success' } })
      render(<>{active.cell({ row: { original: { flags: { active: false } } } })}</>)
      expect(screen.getByText('Inactive')).toHaveClass('bg-muted')
    })

    it('renders nothing for an empty value', () => {
      const { container } = render(<>{status.cell({ row: { original: { status: null } } })}</>)
      expect(container).toBeEmptyDOMElement()
    })
  })

  describe('badge', () => {
    it("is the header badge in the column's tone and label", () => {
      render(<HeaderBadge item={{ status: 'OPEN' }} badge={status.badge} text={v => (typeof v === 'string' ? v : undefined)} />)
      expect(screen.getByText('Open')).toHaveClass('bg-blue-100')
    })

    it('toneOf / labelOf fall back to neutral and the raw value', () => {
      expect(status.toneOf('UNKNOWN')).toBe('neutral')
      expect(status.labelOf('UNKNOWN')).toBe('UNKNOWN')
    })
  })
})
