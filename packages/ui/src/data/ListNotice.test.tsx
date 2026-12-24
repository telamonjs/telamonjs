import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { ListNotice } from './ListNotice'

expect.extend(axeMatchers)

describe('ListNotice', () => {
  it('shows its text, icon and action', () => {
    const { container } = render(
      <ListNotice tone='warning' icon='AlertTriangle' action={<a href='/admin/invoices'>Review</a>}>
        3 invoices are overdue
      </ListNotice>
    )
    expect(screen.getByRole('status')).toHaveTextContent('3 invoices are overdue')
    expect(screen.getByRole('link', { name: 'Review' })).toBeInTheDocument()
    expect(container.querySelector('svg, [data-icon]')).toBeInTheDocument()
  })

  it.each([
    ['neutral', 'status', 'bg-muted'],
    ['info', 'status', 'bg-blue-100'],
    ['success', 'status', 'bg-green-100'],
    ['warning', 'status', 'bg-amber-100'],
    ['danger', 'alert', 'bg-red-100'],
  ] as const)('%s: role %s and the colours of the status tone', (tone, role, bg) => {
    render(<ListNotice tone={tone}>Text</ListNotice>)
    expect(screen.getByRole(role)).toHaveClass(bg)
  })

  it('has no accessibility violations', async () => {
    const { container } = render(
      <ListNotice tone='danger' icon='AlertCircle' action={<button type='button'>Retry</button>}>
        The import stopped
      </ListNotice>
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
