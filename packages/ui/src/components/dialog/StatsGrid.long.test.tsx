import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatsRow } from './StatsGrid'

describe('StatsRow with a long value', () => {
  it('only the long text may shrink, with an ellipsis and its full text in the title', () => {
    const long = 'Maple and a rather long company name'
    render(
      <StatsRow
        item={{}}
        stats={{
          items: [
            { label: 'Client', value: long, icon: 'User' },
            { label: 'Due', value: '2026-03-04', icon: 'User' },
            { label: 'Total', value: 1234, icon: 'User' },
          ],
        }}
      />
    )
    const value = screen.getByText(long)
    expect(value).toHaveClass('truncate')
    expect(value).toHaveAttribute('title', long)
    expect(value.closest('.border-l-\\[3px\\]')).not.toHaveClass('shrink-0')
    for (const short of ['2026-03-04', '1234']) {
      const el = screen.getByText(short)
      expect(el).not.toHaveClass('truncate')
      expect(el).not.toHaveAttribute('title')
      expect(el.closest('.border-l-\\[3px\\]')).toHaveClass('shrink-0')
    }
  })
})
