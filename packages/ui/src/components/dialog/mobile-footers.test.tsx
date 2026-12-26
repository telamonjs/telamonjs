/**
 * Dialog footers on a phone (< 768px): one row that always fits.
 * - View: [trash] [ Edit .......... ] — Delete icon-only (aria-label keeps
 *   the full text), no Close (the header close button and Esc do it).
 * - Create/Edit forms: no Cancel, the submit button takes the width.
 * Desktop keeps every button with its label.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

import { CreateDialog } from './create-dialog'
import { ViewDialog } from './view-dialog'

let mockIsMobile = true
vi.mock('../../hooks/use-mobile', () => ({
  useIsMobile: () => mockIsMobile,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/x',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('../../field-system/field-registry', () => ({
  getFieldRenderer: vi.fn(() => ({ render: () => <input /> })),
  FieldType: {} as Record<string, never>,
}))
vi.mock('../forms/validators/config-validator', () => ({
  logValidationResult: vi.fn(),
  validateFormSections: vi.fn(() => true),
}))

interface E extends Record<string, unknown> {
  id: string
  name: string
}
const sections = [
  { label: 'Data', fields: [{ name: 'name', label: 'Name', type: 'text' as const }] },
]
const sectionsTabs = [
  ...sections,
  { label: 'More', fields: [{ name: 'note', label: 'Note', type: 'text' as const }] },
]

function renderView() {
  render(
    <ViewDialog<E>
      id='1'
      open
      onOpenChange={vi.fn()}
      fetchAction={vi.fn().mockResolvedValue({ id: '1', name: 'Truck 7' })}
      renderContent={d => <p>{d.name}</p>}
      title='Vehicle'
      onEdit={vi.fn()}
      onDelete={vi.fn().mockResolvedValue(undefined)}
      deleteLabel='Delete vehicle'
    />
  )
  return screen.findByText('Truck 7')
}

beforeEach(() => {
  mockIsMobile = true
})

describe('ViewDialog footer', () => {
  it('mobile: icon-only Delete with the full aria-label, no Close, Edit takes the rest', async () => {
    await renderView()
    const del = screen.getByTestId('view-dialog-delete-button')
    expect(del).toHaveAttribute('aria-label', 'Delete vehicle')
    expect(del).not.toHaveTextContent('Delete vehicle')
    expect(del).toHaveClass('h-11', 'w-11')
    expect(screen.queryByTestId('view-dialog-close-button')).not.toBeInTheDocument()
    const edit = screen.getByTestId('view-dialog-edit-button')
    expect(edit).toHaveClass('flex-1', 'h-11')
    expect(edit).toHaveTextContent(/edit|editar/i)
  })

  it('desktop: Delete with its label, Close and Edit', async () => {
    mockIsMobile = false
    await renderView()
    expect(screen.getByTestId('view-dialog-delete-button')).toHaveTextContent('Delete vehicle')
    expect(screen.getByTestId('view-dialog-close-button')).toBeInTheDocument()
    expect(screen.getByTestId('view-dialog-edit-button')).not.toHaveClass('flex-1')
  })
})

describe('Create/Edit form footer', () => {
  it.each([
    ['single page', sections],
    ['tabs', sectionsTabs],
  ])('mobile (%s): no Cancel, the submit button takes the full width', (_, s) => {
    render(
      <CreateDialog<E>
        open
        onOpenChange={vi.fn()}
        createAction={vi.fn()}
        sections={s}
        useTabs={s.length > 1}
        title='New vehicle'
      />
    )
    expect(screen.queryByTestId('form-cancel-button')).not.toBeInTheDocument()
    expect(screen.getByTestId('form-submit-button')).toHaveClass('flex-1')
  })

  it('desktop: Cancel and submit, as before', () => {
    mockIsMobile = false
    render(
      <CreateDialog<E>
        open
        onOpenChange={vi.fn()}
        createAction={vi.fn()}
        sections={sections}
        title='New vehicle'
      />
    )
    expect(screen.getByTestId('form-cancel-button')).toBeInTheDocument()
    expect(screen.getByTestId('form-submit-button')).not.toHaveClass('flex-1')
  })
})
