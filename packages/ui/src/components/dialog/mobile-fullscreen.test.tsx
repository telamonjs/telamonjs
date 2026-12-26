/**
 * Dialogs on a phone (< 768px): the whole screen instead of a 90vh bottom
 * sheet. The header (title + close) and the footer never scroll; the body
 * does. iOS safe areas pad the header top and the last element at the bottom.
 * Desktop stays the centered Dialog (pinned by dialog-sizing / crud-dialogs).
 *
 * Sheet is the real Radix one (not globally mocked); Dialog is the global mock.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { axe } from 'vitest-axe'

import { CreateDialog } from './create-dialog'
import { EditDialog } from './edit-dialog'
import { ViewDialog } from './view-dialog'
import { ViewPortalDialog } from './view-portal-dialog'
import { DialogFrame } from './DialogFrame'
import { SplitDialogFrame } from './SplitDialogFrame'
import { CrudViewDialog } from './crud-view-dialog'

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
const fetchOne = () => vi.fn().mockResolvedValue({ id: '1', name: 'Truck 7' })

const FULLSCREEN = ['inset-0', 'h-dvh', 'w-full', 'max-w-none', 'rounded-none']

function expectFullScreen() {
  const sheet = screen.getByRole('dialog')
  for (const c of FULLSCREEN) expect(sheet).toHaveClass(c)
  expect(sheet).not.toHaveClass('h-[90vh]')
  expect(sheet).not.toHaveClass('h-[95vh]')
  return sheet
}

function parts(sheet: HTMLElement) {
  const header = sheet.querySelector<HTMLElement>('[data-slot="mobile-dialog-header"]')!
  const body = sheet.querySelector<HTMLElement>('[data-slot="mobile-dialog-body"]')!
  expect(header).toBeInTheDocument()
  expect(body).toBeInTheDocument()
  expect(header).toHaveClass('shrink-0', 'pt-[env(safe-area-inset-top)]')
  expect(body).toHaveClass('flex-1', 'min-h-0', 'overflow-y-auto')
  return { header, body }
}

beforeEach(() => {
  mockIsMobile = true
})

describe('CRUD dialogs on mobile: full screen', () => {
  it('CreateDialog: full screen, title in a header outside the scrolling body', () => {
    render(
      <CreateDialog<E>
        open
        onOpenChange={vi.fn()}
        createAction={vi.fn()}
        sections={sections}
        title='New vehicle'
      />
    )
    const sheet = expectFullScreen()
    const { header, body } = parts(sheet)
    expect(within(header).getByText('New vehicle')).toBeInTheDocument()
    expect(body).not.toContainElement(within(header).getByText('New vehicle'))
    // No shell footer: the body (holding the form footer) clears the home indicator
    expect(body).toHaveClass('pb-[env(safe-area-inset-bottom)]')
  })

  it('EditDialog: full screen, the close button is a 40px target', async () => {
    render(
      <EditDialog<E>
        id='1'
        open
        onOpenChange={vi.fn()}
        fetchAction={fetchOne()}
        updateAction={vi.fn()}
        sections={sections}
        title='Edit vehicle'
      />
    )
    await screen.findByRole('textbox')
    const sheet = expectFullScreen()
    parts(sheet)
    expect(sheet.className).toContain('[&>[data-slot=sheet-close]]:h-11')
    expect(sheet.className).toContain('[&>[data-slot=sheet-close]]:w-11')
    expect(screen.getByRole('button', { name: /close|fechar/i })).toHaveAttribute(
      'data-slot',
      'sheet-close'
    )
  })

  it('ViewDialog: footer outside the body, padded for the home indicator', async () => {
    render(
      <ViewDialog<E>
        id='1'
        open
        onOpenChange={vi.fn()}
        fetchAction={fetchOne()}
        renderContent={d => <p>{d.name}</p>}
        title='Vehicle'
        onEdit={vi.fn()}
      />
    )
    await screen.findByText('Truck 7')
    const sheet = expectFullScreen()
    const { body } = parts(sheet)
    const footer = sheet.querySelector('[data-slot="mobile-dialog-footer"]')!
    expect(footer).toHaveClass('shrink-0', 'pb-[env(safe-area-inset-bottom)]')
    expect(body).not.toContainElement(footer as HTMLElement)
    expect(body).not.toHaveClass('pb-[env(safe-area-inset-bottom)]')
  })

  it('ViewDialog: an explicit forceDesktopMode still wins', async () => {
    render(
      <ViewDialog<E>
        id='1'
        open
        onOpenChange={vi.fn()}
        fetchAction={fetchOne()}
        renderContent={d => <p>{d.name}</p>}
        title='Vehicle'
        forceDesktopMode
      />
    )
    await screen.findByText('Truck 7')
    expect(screen.getByTestId('dialog')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('CrudViewDialog (the ListPage view dialog) goes full screen on mobile too', async () => {
    render(
      <CrudViewDialog<E>
        config={
          {
            dialogs: { view: { title: 'Vehicle', renderContent: (d: E) => <p>{d.name}</p> } },
            mutations: { getForView: fetchOne() },
            form: {},
          } as never
        }
        id='1'
        open
        onOpenChange={vi.fn()}
      />
    )
    await screen.findByText('Truck 7')
    expectFullScreen()
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument()
  })

  it('desktop is unchanged: centered Dialog, no full-screen frame', async () => {
    mockIsMobile = false
    render(
      <ViewDialog<E>
        id='1'
        open
        onOpenChange={vi.fn()}
        fetchAction={fetchOne()}
        renderContent={d => <p>{d.name}</p>}
        title='Vehicle'
      />
    )
    await screen.findByText('Truck 7')
    expect(screen.getByTestId('dialog')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="mobile-dialog-header"]')).toBeNull()
  })
})

describe('CRUD dialogs on mobile: accessible name', () => {
  const base = { open: true, onOpenChange: vi.fn(), title: 'Vehicle' }
  const headerConfig = { icon: 'Truck', title: 'Truck 7', subtitle: 'Fleet' }
  const custom = { renderHeader: () => <p>Custom header</p> }
  const make = {
    CreateDialog: (header: object) => (
      <CreateDialog<E> {...base} createAction={vi.fn()} sections={sections} {...header} />
    ),
    EditDialog: (header: object) => (
      <EditDialog<E>
        {...base}
        id='1'
        fetchAction={fetchOne()}
        updateAction={vi.fn()}
        sections={sections}
        {...header}
      />
    ),
    ViewDialog: (header: object) => (
      <ViewDialog<E>
        {...base}
        id='1'
        fetchAction={fetchOne()}
        renderContent={() => <p>Body</p>}
        {...header}
      />
    ),
    ViewPortalDialog: (header: object) => (
      <ViewPortalDialog<E>
        {...base}
        id='1'
        fetchAction={fetchOne()}
        sections={() => [{ value: 'data', label: 'Data', icon: 'User', content: <p>Body</p> }]}
        {...header}
      />
    ),
  }
  const names = Object.keys(make) as (keyof typeof make)[]

  it.each(names)('%s with headerConfig is named by its title', async name => {
    const { baseElement } = render(make[name]({ headerConfig }))
    await screen.findByText('Fleet')
    expect(screen.getByRole('dialog', { name: 'Vehicle' })).toBeInTheDocument()
    const { violations } = await axe(baseElement, { runOnly: ['aria-dialog-name'] })
    expect(violations).toEqual([])
  })

  it.each(names)('%s with renderHeader is named by its title', async name => {
    render(make[name](custom))
    await screen.findByText('Custom header')
    expect(screen.getByRole('dialog', { name: 'Vehicle' })).toBeInTheDocument()
  })

  it.each(names)('%s with the default header has only the visible title', async name => {
    render(make[name]({}))
    const dialog = await screen.findByRole('dialog', { name: 'Vehicle' })
    expect(within(dialog).getAllByText('Vehicle')).toHaveLength(1)
  })
})

describe('DialogFrame / SplitDialogFrame on mobile: full screen', () => {
  it('DialogFrame: header, scrolling body and fixed footer', () => {
    render(
      <DialogFrame open onOpenChange={vi.fn()} title='Route' footer={<button>Save</button>}>
        <p>Body</p>
      </DialogFrame>
    )
    const sheet = expectFullScreen()
    const { header, body } = parts(sheet)
    expect(within(header).getByText('Route')).toBeInTheDocument()
    expect(within(body).getByText('Body')).toBeInTheDocument()
    const footer = sheet.querySelector('[data-slot="mobile-dialog-footer"]')!
    expect(footer).toHaveClass('shrink-0', 'pb-[env(safe-area-inset-bottom)]')
    expect(within(footer as HTMLElement).getByText('Save')).toBeInTheDocument()
  })

  it('SplitDialogFrame: stacked panels in the full-screen frame', () => {
    render(
      <SplitDialogFrame open onOpenChange={vi.fn()} title='Area' sidePanel={<p>Form</p>}>
        <p>Map</p>
      </SplitDialogFrame>
    )
    const sheet = expectFullScreen()
    const { header, body } = parts(sheet)
    expect(within(header).getByText('Area')).toBeInTheDocument()
    expect(within(body).getByText('Form')).toBeInTheDocument()
    expect(within(body).getByText('Map')).toBeInTheDocument()
  })
})

describe('A long title on mobile', () => {
  const long = 'Annual maintenance contract of the northern region warehouses'
  const help = <button type='button'>Help</button>
  it.each([
    [
      'CreateDialog',
      () => (
        <CreateDialog<E> open onOpenChange={vi.fn()} createAction={vi.fn()} sections={sections} title={long} />
      ),
    ],
    ['DialogFrame', () => <DialogFrame open onOpenChange={vi.fn()} title={long} actions={help}>Body</DialogFrame>],
    [
      'SplitDialogFrame',
      () => <SplitDialogFrame open onOpenChange={vi.fn()} title={long} actions={help} sidePanel='Side'>Main</SplitDialogFrame>,
    ],
  ])('%s: wraps to two lines instead of being cut on the first', (_, dialog) => {
    render(dialog())
    const title = screen.getByText(long)
    expect(title).toHaveClass('line-clamp-2', 'break-words')
    expect(title).not.toHaveClass('truncate')
  })

  it('DialogFrame: the header actions keep their place beside it', () => {
    render(<DialogFrame open onOpenChange={vi.fn()} title={long} actions={help}>Body</DialogFrame>)
    const actions = screen.getByRole('button', { name: 'Help' }).closest('[data-slot="dialog-header-actions"]')
    expect(actions).toHaveClass('flex-shrink-0', 'self-start')
  })
})
